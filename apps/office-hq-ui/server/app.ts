import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import { VillageAgentStatusSchema, VillageSeasonSchema } from '@virtual-office/shared-types';
import { z } from 'zod';
import {
  LOL_CHAMPION_IDS,
  type RosterResult,
  buildRealAgentRoster,
  cancelAgyConversationTurn,
  getActiveAgyTurn,
  inspectAgyLiveStatus,
  invalidateRosterCache,
  readAgyTranscript,
  runRealAgyPrompt,
  startAgyConversationTurn,
  subscribeAgyTurnEvents,
  watchAgyTranscript,
} from './agy-bridge.js';
import { findWorkspaceRoot, readEnvState, saveEnvValues } from './env-store.js';
import { chatWithOmniRoute, resolveOmniRouteConfig, testOmniRouteConnection } from './omniroute.js';
import {
  cancelOpencodeSandboxTurn,
  getActiveOpencodeTurn,
  isOpencodeConversationId,
  readOpencodeSandboxTranscript,
  startOpencodeSandboxTurn,
  subscribeOpencodeTurnEvents,
  watchOpencodeSandboxTranscript,
} from './opencode-sandbox-bridge.js';

const execFileAsync = promisify(execFile);

export interface HqApiServerOptions {
  approvalWebhookUrl?: string;
  staticDir?: string;
  envFilePath?: string;
  dataDir?: string;
  rosterProvider?: (db: VirtualOfficeDb, envFilePath?: string) => Promise<RosterResult>;
}

export interface WorkspaceGitStatus {
  branch: string;
  dirtyCount: number;
  ahead: number;
  behind: number;
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

const GIT_STATUS_TTL_MS = 10_000;
const MAX_JSON_BODY_BYTES = 1024 * 1024;
const MAX_GIT_DIFF_CHARS = 12_000;
const gitStatusCache = new Map<string, { ts: number; status: WorkspaceGitStatus }>();

class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_JSON_BODY_BYTES) {
      throw new HttpError(413, 'Request body exceeds 1 MB limit');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

function tryServeStatic(
  staticDir: string | undefined,
  pathname: string,
  res: ServerResponse,
): boolean {
  if (!staticDir || !fs.existsSync(staticDir)) return false;

  const normalized = pathname === '/' ? '/index.html' : pathname;
  const candidate = path.resolve(staticDir, `.${normalized}`);
  if (!candidate.startsWith(path.resolve(staticDir))) return false;

  const targetFile =
    fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(staticDir, 'index.html');
  if (!fs.existsSync(targetFile)) return false;

  const ext = path.extname(targetFile).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  fs.createReadStream(targetFile).pipe(res);
  return true;
}

function parseGitPorcelainBranch(stdout: string): WorkspaceGitStatus {
  const lines = stdout.split(/\r?\n/).filter(Boolean);
  let branch = 'detached';
  let ahead = 0;
  let behind = 0;
  let dirtyCount = 0;

  for (const line of lines) {
    if (line.startsWith('## ')) {
      const header = line.slice(3).trim();
      const [branchPart] = header.split('...');
      if (branchPart) {
        branch = branchPart.replace(/^No commits yet on\s+/i, '').trim() || 'HEAD';
      }
      const aheadMatch = header.match(/ahead\s+(\d+)/);
      const behindMatch = header.match(/behind\s+(\d+)/);
      if (aheadMatch) ahead = Number(aheadMatch[1]);
      if (behindMatch) behind = Number(behindMatch[1]);
    } else {
      dirtyCount += 1;
    }
  }

  return { branch, dirtyCount, ahead, behind };
}

async function readWorkspaceGitStatus(dir: string): Promise<WorkspaceGitStatus | null> {
  const normalized = path.resolve(dir);
  const now = Date.now();
  const cached = gitStatusCache.get(normalized);
  if (cached && now - cached.ts < GIT_STATUS_TTL_MS) {
    return cached.status;
  }
  if (!fs.existsSync(normalized)) return null;
  try {
    if (!fs.statSync(normalized).isDirectory()) return null;
    const { stdout } = await execFileAsync('git', ['status', '--porcelain=v1', '-b'], {
      cwd: normalized,
      timeout: 2500,
      windowsHide: true,
    });
    const status = parseGitPorcelainBranch(stdout);
    gitStatusCache.set(normalized, { ts: now, status });
    return status;
  } catch {
    return null;
  }
}

function normalizeDirKey(dir: string): string {
  return path.resolve(dir).replace(/\\/g, '/').toLowerCase();
}

export function createHqApiServer(
  db: VirtualOfficeDb,
  options: HqApiServerOptions = {},
): http.Server {
  const workspaceRoot = findWorkspaceRoot();
  const envFilePath = options.envFilePath ?? path.join(workspaceRoot, '.env');
  const getRoster = options.rosterProvider ?? buildRealAgentRoster;

  return http.createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    try {
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          ok: true,
          service: 'office-hq-api',
          dbPath: db.dbPath,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/env') {
        sendJson(res, 200, readEnvState(envFilePath));
        return;
      }

      if (method === 'POST' && pathname === '/api/env') {
        const rawBody = await readJsonBody(req);
        const parsed = z.object({ values: z.record(z.string(), z.string()) }).safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid .env payload',
            issues: parsed.error.issues,
          });
          return;
        }
        let saved: ReturnType<typeof saveEnvValues>;
        try {
          saved = saveEnvValues(envFilePath, parsed.data.values);
        } catch (err) {
          sendJson(res, 400, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          });
          return;
        }
        db.telemetry.record({
          serviceName: 'office-hq-ui',
          eventType: 'config.env_updated',
          payload: {
            envFilePath,
            updatedKeys: saved.updatedKeys,
            count: saved.updatedKeys.length,
          },
        });
        sendJson(res, 200, {
          ok: true,
          updatedKeys: saved.updatedKeys,
          state: saved.state,
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/omniroute/status') {
        const cfg = resolveOmniRouteConfig(envFilePath);
        const status = await testOmniRouteConnection(cfg);
        sendJson(res, 200, {
          ...status,
          baseUrl: cfg.baseUrl,
          dashboardUrl: cfg.dashboardUrl,
          defaultModel: cfg.defaultModel,
          configured: Boolean(cfg.baseUrl),
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/webhooks/approval') {
        const rawBody = await readJsonBody(req);
        db.telemetry.record({
          serviceName: 'office-hq-ui',
          eventType: 'webhook.approval_received',
          payload:
            rawBody && typeof rawBody === 'object'
              ? (rawBody as Record<string, unknown>)
              : { raw: rawBody },
        });
        sendJson(res, 200, { received: true });
        return;
      }

      // === Live Workspace Git Status & Local Tool Launcher ===
      if (method === 'GET' && pathname === '/api/workspaces/git-status') {
        const roster = await getRoster(db, envFilePath);
        const dirs = new Set<string>([workspaceRoot]);
        for (const a of roster.agents) {
          if (a.workspaceDir && a.workspaceDir.trim()) {
            dirs.add(a.workspaceDir.trim());
          }
        }
        const statuses: Record<string, WorkspaceGitStatus> = {};
        await Promise.all(
          [...dirs].map(async (dir) => {
            const st = await readWorkspaceGitStatus(dir);
            if (st) statuses[dir] = st;
          }),
        );
        sendJson(res, 200, { ok: true, statuses });
        return;
      }

      if (method === 'GET' && pathname === '/api/workspaces/git-diff') {
        const rawDir = (url.searchParams.get('workspaceDir') ?? '').trim();
        if (!rawDir) {
          sendJson(res, 400, { ok: false, error: 'Missing workspaceDir query parameter' });
          return;
        }
        const requested = path.resolve(rawDir);
        const roster = await getRoster(db, envFilePath);
        const allowed = new Set<string>([normalizeDirKey(workspaceRoot)]);
        for (const a of roster.agents) {
          if (a.workspaceDir && a.workspaceDir.trim()) {
            allowed.add(normalizeDirKey(a.workspaceDir.trim()));
          }
        }
        if (!allowed.has(normalizeDirKey(requested))) {
          sendJson(res, 403, {
            ok: false,
            error: 'Workspace path is not in the active session allowlist',
          });
          return;
        }
        if (!fs.existsSync(requested) || !fs.statSync(requested).isDirectory()) {
          sendJson(res, 404, {
            ok: false,
            error: 'Workspace directory does not exist on disk',
          });
          return;
        }
        try {
          const [statusRes, statRes, unstagedRes] = await Promise.all([
            execFileAsync('git', ['status', '--porcelain=v1', '-b'], {
              cwd: requested,
              timeout: 10000,
              maxBuffer: 2 * 1024 * 1024,
              windowsHide: true,
            }),
            execFileAsync('git', ['diff', '--stat', '--no-color'], {
              cwd: requested,
              timeout: 10000,
              maxBuffer: 2 * 1024 * 1024,
              windowsHide: true,
            }),
            execFileAsync('git', ['diff', '--no-color'], {
              cwd: requested,
              timeout: 15000,
              maxBuffer: 8 * 1024 * 1024,
              windowsHide: true,
            }),
          ]);

          const lines = statusRes.stdout.split(/\r?\n/).filter(Boolean);
          let branch = 'detached';
          const dirtyFiles: Array<{ status: string; path: string }> = [];
          for (const line of lines) {
            if (line.startsWith('## ')) {
              const header = line.slice(3).trim();
              const [branchPart] = header.split('...');
              if (branchPart) {
                branch = branchPart.replace(/^No commits yet on\s+/i, '').trim() || 'HEAD';
              }
            } else {
              dirtyFiles.push({
                status: line.slice(0, 2).trim() || 'M',
                path: line.slice(3).trim(),
              });
            }
          }

          let rawDiff = unstagedRes.stdout;
          if (!rawDiff.trim()) {
            const stagedRes = await execFileAsync('git', ['diff', '--cached', '--no-color'], {
              cwd: requested,
              timeout: 5000,
              maxBuffer: 4 * 1024 * 1024,
              windowsHide: true,
            });
            rawDiff = stagedRes.stdout;
          }
          const truncated = rawDiff.length > MAX_GIT_DIFF_CHARS;
          const diff = truncated ? rawDiff.slice(0, MAX_GIT_DIFF_CHARS) : rawDiff;

          sendJson(res, 200, {
            ok: true,
            workspaceDir: requested,
            branch,
            dirtyFiles,
            diffStat: statRes.stdout.trim(),
            diff,
            truncated,
          });
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          });
        }
        return;
      }

      if (method === 'POST' && pathname === '/api/workspaces/open') {
        const rawBody = await readJsonBody(req);
        const parsed = z
          .object({
            workspaceDir: z.string().min(1),
            tool: z.enum(['vscode', 'terminal', 'explorer']),
          })
          .safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid workspace open payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const requested = path.resolve(parsed.data.workspaceDir.trim());
        const roster = await getRoster(db, envFilePath);
        const allowed = new Set<string>([normalizeDirKey(workspaceRoot)]);
        for (const a of roster.agents) {
          if (a.workspaceDir && a.workspaceDir.trim()) {
            allowed.add(normalizeDirKey(a.workspaceDir.trim()));
          }
        }
        if (!allowed.has(normalizeDirKey(requested))) {
          sendJson(res, 403, {
            ok: false,
            error: 'Workspace path is not in the active session allowlist',
          });
          return;
        }
        if (!fs.existsSync(requested) || !fs.statSync(requested).isDirectory()) {
          sendJson(res, 404, {
            ok: false,
            error: 'Workspace directory does not exist on disk',
          });
          return;
        }

        let cmd =
          process.platform === 'win32'
            ? 'explorer.exe'
            : process.platform === 'darwin'
              ? 'open'
              : 'xdg-open';
        let args: string[] = [requested];
        if (parsed.data.tool === 'vscode') {
          cmd = process.platform === 'win32' ? 'code.cmd' : 'code';
          args = [requested];
        } else if (parsed.data.tool === 'terminal') {
          if (process.platform === 'win32') {
            cmd = 'wt.exe';
            args = ['-d', requested];
          } else if (process.platform === 'darwin') {
            cmd = 'open';
            args = ['-a', 'Terminal', requested];
          } else {
            cmd = 'x-terminal-emulator';
            args = [];
          }
        }

        const child = spawn(cmd, args, {
          cwd: requested,
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        });
        child.on('error', () => {
          // Ignore detached launcher error after responding
        });
        child.unref();

        sendJson(res, 200, {
          ok: true,
          workspaceDir: requested,
          tool: parsed.data.tool,
        });
        return;
      }

      // === AGY & OpenCode Real-Time Transcript SSE ===
      const agyStreamMatch = pathname.match(/^\/api\/agy\/transcript\/([^/]+)\/stream$/);
      if (method === 'GET' && agyStreamMatch) {
        const conversationId = decodeURIComponent(agyStreamMatch[1] ?? '');
        const limitParam = Number(url.searchParams.get('limit') ?? '40');
        const limit = Number.isFinite(limitParam) ? limitParam : 40;
        const isOpencode = isOpencodeConversationId(conversationId);

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });
        res.flushHeaders?.();

        let pushing = false;
        let pendingPush = false;
        const pushTranscript = async () => {
          if (res.writableEnded) return;
          if (pushing) {
            pendingPush = true;
            return;
          }
          pushing = true;
          try {
            if (isOpencode) {
              const transcript = await readOpencodeSandboxTranscript(conversationId, { limit });
              const payload = {
                ...transcript,
                liveStatus: {
                  status: transcript.isRunning ? 'working' : 'idle',
                  currentTicket: transcript.latestModel
                    ? `OpenCode · ${transcript.latestModel}`
                    : 'OpenCode Sandbox',
                  isRunning: transcript.isRunning,
                },
                activeTurn: getActiveOpencodeTurn(conversationId),
              };
              if (!res.writableEnded) {
                res.write(`event: transcript\ndata: ${JSON.stringify(payload)}\n\n`);
              }
            } else {
              const transcript = readAgyTranscript(conversationId, { limit });
              const liveStatus = inspectAgyLiveStatus(conversationId);
              const payload = {
                ...transcript,
                liveStatus,
                activeTurn: getActiveAgyTurn(conversationId),
              };
              if (!res.writableEnded) {
                res.write(`event: transcript\ndata: ${JSON.stringify(payload)}\n\n`);
              }
            }
          } finally {
            pushing = false;
            if (pendingPush && !res.writableEnded) {
              pendingPush = false;
              void pushTranscript();
            }
          }
        };

        void pushTranscript();

        const stopWatch = isOpencode
          ? watchOpencodeSandboxTranscript(conversationId, () => {
              void pushTranscript();
            })
          : watchAgyTranscript(conversationId, () => {
              void pushTranscript();
            });

        const unsubTurn = (isOpencode ? subscribeOpencodeTurnEvents : subscribeAgyTurnEvents)(
          conversationId,
          (turn) => {
            if (res.writableEnded) return;
            res.write(`event: turn\ndata: ${JSON.stringify(turn)}\n\n`);
            if (!turn.running) void pushTranscript();
          },
        );

        const pingTimer = setInterval(() => {
          if (!res.writableEnded) res.write(': ping\n\n');
        }, 15000);

        req.on('close', () => {
          clearInterval(pingTimer);
          stopWatch();
          unsubTurn();
          if (!res.writableEnded) res.end();
        });
        return;
      }

      const agySendMatch = pathname.match(/^\/api\/agy\/transcript\/([^/]+)\/send$/);
      if (method === 'POST' && agySendMatch) {
        const conversationId = decodeURIComponent(agySendMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const parsed = z.object({ content: z.string().min(1) }).safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, { ok: false, error: 'Provide a non-empty prompt' });
          return;
        }
        const prompt = parsed.data.content.trim();
        const isOpencode = isOpencodeConversationId(conversationId);
        const result = isOpencode
          ? startOpencodeSandboxTurn({ conversationId, prompt })
          : startAgyConversationTurn({
              conversationId,
              prompt,
              fallbackCwd: workspaceRoot,
            });
        if (!result.ok) {
          sendJson(res, result.conflict ? 409 : 400, {
            ok: false,
            error: result.error ?? 'Failed to start turn',
            turn: result.turn ?? null,
          });
          return;
        }
        const agentId = isOpencode ? conversationId : `agy:${conversationId}`;
        if (db.village.getAgent(agentId)) {
          db.village.appendMessage({
            agentId,
            sender: 'user',
            content: prompt,
            model: null,
          });
        }
        sendJson(res, 202, { ok: true, turn: result.turn });
        return;
      }

      const agyCancelMatch = pathname.match(/^\/api\/agy\/transcript\/([^/]+)\/cancel$/);
      if (method === 'POST' && agyCancelMatch) {
        const conversationId = decodeURIComponent(agyCancelMatch[1] ?? '');
        const cancelled = isOpencodeConversationId(conversationId)
          ? cancelOpencodeSandboxTurn(conversationId)
          : cancelAgyConversationTurn(conversationId);
        sendJson(res, 200, { ok: true, cancelled });
        return;
      }

      const agyTranscriptMatch = pathname.match(/^\/api\/agy\/transcript\/([^/]+)$/);
      if (method === 'GET' && agyTranscriptMatch) {
        const conversationId = decodeURIComponent(agyTranscriptMatch[1] ?? '');
        const limitParam = Number(url.searchParams.get('limit') ?? '80');
        const limit = Number.isFinite(limitParam) ? limitParam : 80;
        const transcript = isOpencodeConversationId(conversationId)
          ? await readOpencodeSandboxTranscript(conversationId, { limit })
          : readAgyTranscript(conversationId, { limit });
        sendJson(res, 200, { ok: true, ...transcript });
        return;
      }

      if (method === 'GET' && pathname === '/api/agy/agents') {
        const roster = await getRoster(db, envFilePath);
        sendJson(res, 200, {
          ok: true,
          ...roster,
          state: db.village.getState(),
          messageCounts: db.village.countMessagesByAgent(),
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/agy/agents/new') {
        const rawBody = await readJsonBody(req);
        const parsed = z
          .object({
            prompt: z.string().min(1),
            workspaceDir: z.string().optional(),
          })
          .safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, { ok: false, error: 'Provide a non-empty prompt' });
          return;
        }
        const candidateDir = parsed.data.workspaceDir?.trim();
        const cwd =
          candidateDir && fs.existsSync(candidateDir) && fs.statSync(candidateDir).isDirectory()
            ? path.resolve(candidateDir)
            : workspaceRoot;
        const agyRes = await runRealAgyPrompt({
          prompt: parsed.data.prompt.trim(),
          cwd,
        });
        invalidateRosterCache(db.dbPath);
        sendJson(res, agyRes.ok ? 200 : 502, { ...agyRes, workspaceDir: cwd });
        return;
      }

      // === Village State & Agent Profiles ===
      if (method === 'GET' && pathname === '/api/village/state') {
        const seeded = db.village.seedDefaultsIfEmpty();
        sendJson(res, 200, {
          ok: true,
          state: seeded.state,
          agents: seeded.agents,
          messageCounts: db.village.countMessagesByAgent(),
        });
        return;
      }

      if (method === 'PATCH' && pathname === '/api/village/state') {
        db.village.seedDefaultsIfEmpty();
        const rawBody = await readJsonBody(req);
        const parsed = z
          .object({
            season: VillageSeasonSchema.optional(),
            gold: z.number().int().optional(),
            selectedAgentId: z.string().nullable().optional(),
            agentPatch: z
              .object({
                id: z.string().min(1),
                status: VillageAgentStatusSchema.optional(),
                currentTicket: z.string().optional(),
                posX: z.number().optional(),
                posY: z.number().optional(),
              })
              .optional(),
          })
          .safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid village state patch',
            issues: parsed.error.issues,
          });
          return;
        }
        const nextState = db.village.updateState({
          season: parsed.data.season,
          gold: parsed.data.gold,
          selectedAgentId: parsed.data.selectedAgentId,
        });
        if (parsed.data.agentPatch) {
          db.village.updateAgent(parsed.data.agentPatch.id, {
            status: parsed.data.agentPatch.status,
            currentTicket: parsed.data.agentPatch.currentTicket,
            posX: parsed.data.agentPatch.posX,
            posY: parsed.data.agentPatch.posY,
          });
        }
        sendJson(res, 200, {
          ok: true,
          state: nextState,
          agents: db.village.listAgents(),
          messageCounts: db.village.countMessagesByAgent(),
        });
        return;
      }

      const agentProfileMatch = pathname.match(/^\/api\/agents\/([^/]+)$/);
      if (method === 'PATCH' && agentProfileMatch) {
        const agentId = decodeURIComponent(agentProfileMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const parsed = z
          .object({
            name: z.string().max(80).nullable().optional(),
            spriteId: z.enum(LOL_CHAMPION_IDS).optional(),
          })
          .refine((v) => v.name !== undefined || v.spriteId !== undefined, {
            message: 'Provide name and/or spriteId',
          })
          .safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid agent profile patch payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const existing = db.village.getAgent(agentId);
        if (!existing) {
          sendJson(res, 404, { ok: false, error: 'Agent not found' });
          return;
        }
        const originalTitle =
          typeof existing.metadata?.originalTitle === 'string' &&
          existing.metadata.originalTitle.trim().length > 0
            ? existing.metadata.originalTitle.trim()
            : existing.name;
        const metadataPatch: Record<string, unknown> = { originalTitle };
        let nextName: string | undefined;

        if (parsed.data.name !== undefined) {
          const trimmed = parsed.data.name?.trim() ?? '';
          nextName = trimmed.length > 0 ? trimmed : originalTitle;
          metadataPatch.customName = trimmed.length > 0 ? trimmed : null;
        }
        if (parsed.data.spriteId !== undefined) {
          metadataPatch.customSpriteId = parsed.data.spriteId;
          metadataPatch.spriteId = parsed.data.spriteId;
        }

        const updated = db.village.updateAgent(agentId, {
          ...(nextName !== undefined ? { name: nextName } : {}),
          metadata: metadataPatch,
        });
        invalidateRosterCache(db.dbPath);
        sendJson(res, 200, { ok: true, agent: updated });
        return;
      }

      const agentMessagesMatch = pathname.match(/^\/api\/agents\/([^/]+)\/messages$/);
      if (agentMessagesMatch) {
        const agentId = decodeURIComponent(agentMessagesMatch[1] ?? '');
        db.village.seedDefaultsIfEmpty();
        const agent = db.village.getAgent(agentId);
        if (!agent) {
          sendJson(res, 404, { ok: false, error: `Unknown agent: ${agentId}` });
          return;
        }

        if (method === 'GET') {
          const limitParam = Number(url.searchParams.get('limit') ?? '100');
          const limit = Number.isFinite(limitParam) ? limitParam : 100;
          sendJson(res, 200, {
            ok: true,
            agent,
            messages: db.village.listMessages(agentId, limit),
          });
          return;
        }

        if (method === 'POST') {
          const rawBody = await readJsonBody(req);
          const parsed = z
            .object({
              content: z.string().min(1),
              model: z.string().optional(),
            })
            .safeParse(rawBody);
          if (!parsed.success) {
            sendJson(res, 400, {
              ok: false,
              error: 'Invalid chat message payload',
              issues: parsed.error.issues,
            });
            return;
          }

          const userMessage = db.village.appendMessage({
            agentId,
            sender: 'user',
            content: parsed.data.content.trim(),
            model: null,
          });

          const history = db.village.listMessages(agentId, 12);
          const cfg = resolveOmniRouteConfig(envFilePath);
          const targetModel = parsed.data.model?.trim() || cfg.defaultModel || 'auto';

          let replyText = '';
          let replyModel = 'agy-cli';
          let agyError = '';

          const convId =
            typeof agent.metadata?.conversationId === 'string'
              ? agent.metadata.conversationId
              : undefined;
          const agyRes = await runRealAgyPrompt({
            prompt: convId
              ? parsed.data.content.trim()
              : `Context: You are replying inside Virtual Helpers as "${agent.name}" (${agent.aiRole}).\n\nUser request: ${parsed.data.content.trim()}`,
            conversationId: convId,
            cwd: workspaceRoot,
          });
          if (agyRes.ok && agyRes.reply) {
            replyText = agyRes.reply;
            replyModel = 'agy-cli';
          } else {
            agyError = agyRes.error ?? 'AGY did not return a response';
          }

          if (!replyText && cfg.apiKey && cfg.baseUrl) {
            try {
              const llmRes = await chatWithOmniRoute(cfg, {
                model: targetModel,
                messages: [
                  {
                    role: 'system',
                    content: `You are ${agent.name} (${agent.aiRole}) in Virtual Helpers. Reply concisely in Markdown.`,
                  },
                  ...history.map((m) => ({
                    role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
                    content: m.content,
                  })),
                ],
                temperature: 0.4,
                maxTokens: 600,
              });
              if (llmRes.reply.trim()) {
                replyText = llmRes.reply.trim();
                replyModel = llmRes.model;
              }
            } catch {
              // Fall through to error message below
            }
          }

          if (!replyText) {
            replyText = `Unable to reach AGY CLI or OmniRoute.\n\n- AGY: \`${agyError}\``;
            replyModel = 'offline';
          }

          const agentMessage = db.village.appendMessage({
            agentId,
            sender: 'agent',
            content: replyText,
            model: replyModel,
          });
          sendJson(res, 200, { ok: true, userMessage, agentMessage });
          return;
        }
      }

      if (method === 'GET' && tryServeStatic(options.staticDir, pathname, res)) {
        return;
      }

      sendJson(res, 404, { error: `Not found: ${method} ${pathname}` });
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.statusCode, { ok: false, error: err.message });
        return;
      }
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });
}
