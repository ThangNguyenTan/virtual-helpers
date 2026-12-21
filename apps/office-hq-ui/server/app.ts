import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import {
  dispatchApprovalWebhook,
  type VirtualOfficeDb,
} from '@virtual-office/shared-db';
import {
  ApprovalDecisionRequestBodySchema,
  CreateKnowledgeDocSchema,
  KnowledgeCategorySchema,
  PendingActionStatusSchema,
  SourceTypeSchema,
  UpdateKnowledgeDocSchema,
  VillageAgentStatusSchema,
  VillageSeasonSchema,
} from '@virtual-office/shared-types';
import { z } from 'zod';
import { parseUploadedDocument } from './doc-parser.js';
import {
  summarizeEmail,
  summarizeInboxDigest,
} from './email-summarizer.js';
import {
  findWorkspaceRoot,
  readEnvState,
  saveEnvValues,
  verifyTelegramToken,
} from './env-store.js';
import {
  autoDetectLocalEnv,
  openPortalsInChrome,
  SETUP_PORTAL_IDS,
  verifyAtlassianCredentials,
  verifyBitbucketCredentials,
} from './env-wizard.js';
import {
  chatWithOmniRoute,
  normalizeOmniRouteBaseUrl,
  resolveOmniRouteConfig,
  testOmniRouteConnection,
} from './omniroute.js';
import { syncOutlookNotificationsToDb } from './outlook-sync.js';
import {
  askAcrossSources,
  gatherAllSources,
  summarizeSourceItem,
} from './source-gatherer.js';
import {
  askKnowledgeHubWorkGraph,
  fetchKnowledgeHubBrief,
  fetchKnowledgeHubHealth,
  generateKnowledgeHubRequirementMd,
  resolveKnowledgeHubUrl,
  saveKnowledgeHubClusterNote,
  syncKnowledgeHubSingleTicket,
  syncKnowledgeHubToLocalDb,
  updateKnowledgeHubClusterState,
} from './knowledge-hub-bridge.js';
import {
  LOL_CHAMPION_IDS,
  buildRealAgentRoster,
  cancelAgyConversationTurn,
  getActiveAgyTurn,
  inspectAgyLiveStatus,
  readAgyTranscript,
  runRealAgyPrompt,
  startAgyConversationTurn,
  subscribeAgyTurnEvents,
  watchAgyTranscript,
} from './agy-bridge.js';
import {
  cancelOpencodeSandboxTurn,
  getActiveOpencodeTurn,
  isOpencodeConversationId,
  readOpencodeSandboxTranscript,
  startOpencodeSandboxTurn,
  subscribeOpencodeTurnEvents,
  watchOpencodeSandboxTranscript,
} from './opencode-sandbox-bridge.js';

export interface HqApiServerOptions {
  approvalWebhookUrl?: string;
  staticDir?: string;
  envFilePath?: string;
  dataDir?: string;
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

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: unknown,
): void {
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
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {};
  }
  return JSON.parse(raw) as unknown;
}

async function parseBody<T>(
  req: IncomingMessage,
  res: ServerResponse,
  schema: z.ZodType<T>,
  errorMsg: string,
): Promise<T | null> {
  const rawBody = await readJsonBody(req);
  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    sendJson(res, 400, { ok: false, error: errorMsg, issues: parsed.error.issues });
    return null;
  }
  return parsed.data;
}

async function proxyKnowledgeHub(
  res: ServerResponse,
  envFilePath: string,
  fn: (baseUrl: string) => Promise<unknown>,
): Promise<void> {
  const baseUrl = resolveKnowledgeHubUrl(envFilePath);
  try {
    const body = await fn(baseUrl);
    sendJson(res, 200, body);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      baseUrl,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

function tryServeStatic(
  staticDir: string | undefined,
  pathname: string,
  res: ServerResponse,
): boolean {
  if (!staticDir || !fs.existsSync(staticDir)) {
    return false;
  }

  const normalized = pathname === '/' ? '/index.html' : pathname;
  const candidate = path.resolve(staticDir, `.${normalized}`);
  if (!candidate.startsWith(path.resolve(staticDir))) {
    return false;
  }

  const targetFile = fs.existsSync(candidate) && fs.statSync(candidate).isFile()
    ? candidate
    : path.join(staticDir, 'index.html');

  if (!fs.existsSync(targetFile)) {
    return false;
  }

  const ext = path.extname(targetFile).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  });
  fs.createReadStream(targetFile).pipe(res);
  return true;
}

export function createHqApiServer(
  db: VirtualOfficeDb,
  options: HqApiServerOptions = {},
): http.Server {
  const workspaceRoot = findWorkspaceRoot();
  const envFilePath = options.envFilePath ?? path.join(workspaceRoot, '.env');
  const dataDir =
    options.dataDir ??
    process.env.VIRTUAL_OFFICE_DATA_DIR?.trim() ??
    path.join(workspaceRoot, 'data');

  return http.createServer(async (req, res) => {
    try {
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

      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          ok: true,
          dbPath: db.dbPath,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/dashboard') {
        sendJson(res, 200, db.getDashboardSnapshot());
        return;
      }

      if (method === 'GET' && pathname === '/api/knowledge') {
        db.knowledge.seedDefaultsIfEmpty();
        const rawCategory = url.searchParams.get('category') ?? 'all';
        const query = url.searchParams.get('q') ?? undefined;
        const serviceName = url.searchParams.get('service') ?? undefined;
        const category =
          rawCategory === 'all'
            ? 'all'
            : KnowledgeCategorySchema.parse(rawCategory);
        const docs = db.knowledge.list({ category, query, serviceName });
        sendJson(res, 200, { docs });
        return;
      }

      if (method === 'POST' && pathname === '/api/knowledge') {
        const rawBody = await readJsonBody(req);
        const parsed = CreateKnowledgeDocSchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid knowledge document',
            issues: parsed.error.issues,
          });
          return;
        }
        const doc = db.knowledge.create(parsed.data);
        sendJson(res, 201, { doc });
        return;
      }

      if (method === 'POST' && pathname === '/api/knowledge/upload') {
        const rawBody = await readJsonBody(req);
        const uploadSchema = z.object({
          fileName: z.string().min(1),
          mimeType: z.string().optional(),
          contentBase64: z.string().min(1),
          title: z.string().min(1).optional(),
          category: KnowledgeCategorySchema.default('playbooks'),
          summary: z.string().min(1).optional(),
          tags: z.array(z.string()).default([]),
          linkedServices: z.array(z.string()).default([]),
          pinned: z.boolean().default(false),
        });
        const parsed = uploadSchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid upload payload',
            issues: parsed.error.issues,
          });
          return;
        }

        const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
        if (buffer.byteLength > 15 * 1024 * 1024) {
          sendJson(res, 413, {
            error: 'File exceeds 15 MB limit for local RAG ingestion.',
          });
          return;
        }

        const safeName = path
          .basename(parsed.data.fileName)
          .replace(/[^a-zA-Z0-9._-]+/g, '_');
        const filesDir = path.join(dataDir, 'knowledge-files');
        fs.mkdirSync(filesDir, { recursive: true });
        const storagePath = path.join(filesDir, `${Date.now()}_${safeName}`);
        fs.writeFileSync(storagePath, buffer);

        const extracted = await parseUploadedDocument({
          fileName: parsed.data.fileName,
          mimeType: parsed.data.mimeType,
          buffer,
        });

        const mergedTags = Array.from(
          new Set([...extracted.tags, ...parsed.data.tags]),
        );

        const doc = db.knowledge.create({
          title: parsed.data.title ?? extracted.title,
          category: parsed.data.category,
          sourceType: extracted.sourceType,
          fileName: parsed.data.fileName,
          mimeType: parsed.data.mimeType ?? null,
          fileSizeBytes: buffer.byteLength,
          storagePath,
          summary: parsed.data.summary ?? extracted.summary,
          contentMd: extracted.contentMd,
          tags: mergedTags,
          linkedServices: parsed.data.linkedServices,
          author: 'Uploaded File',
          pinned: parsed.data.pinned,
        });

        sendJson(res, 201, { doc });
        return;
      }

      if (
        (method === 'POST' || method === 'GET') &&
        pathname === '/api/knowledge/rag-search'
      ) {
        db.knowledge.seedDefaultsIfEmpty();
        if (method === 'GET') {
          const query = url.searchParams.get('q') ?? '';
          const topK = Number(url.searchParams.get('topK') ?? '6');
          const rawCat = url.searchParams.get('category') ?? 'all';
          const serviceName = url.searchParams.get('service') ?? undefined;
          const category =
            rawCat === 'all' ? 'all' : KnowledgeCategorySchema.parse(rawCat);
          const result = db.knowledge.ragSearch({
            query,
            topK: Number.isFinite(topK) ? topK : 6,
            category,
            serviceName,
          });
          sendJson(res, 200, result);
          return;
        }

        const rawBody = await readJsonBody(req);
        const searchSchema = z.object({
          query: z.string().min(1),
          topK: z.number().int().min(1).max(20).default(6),
          category: z.union([KnowledgeCategorySchema, z.literal('all')]).default('all'),
          serviceName: z.string().optional(),
        });
        const parsed = searchSchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid RAG search query',
            issues: parsed.error.issues,
          });
          return;
        }

        const result = db.knowledge.ragSearch(parsed.data);
        sendJson(res, 200, result);
        return;
      }

      const consultDocMatch = pathname.match(/^\/api\/knowledge\/([^/]+)\/consult$/);
      if (method === 'POST' && consultDocMatch) {
        const docId = decodeURIComponent(consultDocMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const parsed = z
          .object({ agentName: z.string().min(1).default('human') })
          .safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid consultation payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const doc = db.knowledge.recordConsultation(docId, parsed.data.agentName);
        if (!doc) {
          sendJson(res, 404, { error: `Knowledge doc ${docId} not found` });
          return;
        }
        sendJson(res, 200, { doc });
        return;
      }

      const knowledgeDocMatch = pathname.match(/^\/api\/knowledge\/([^/]+)$/);
      if (knowledgeDocMatch && method === 'PUT') {
        const docId = decodeURIComponent(knowledgeDocMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const parsed = UpdateKnowledgeDocSchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid knowledge update payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const doc = db.knowledge.update(docId, parsed.data);
        if (!doc) {
          sendJson(res, 404, { error: `Knowledge doc ${docId} not found` });
          return;
        }
        sendJson(res, 200, { doc });
        return;
      }

      if (knowledgeDocMatch && method === 'DELETE') {
        const docId = decodeURIComponent(knowledgeDocMatch[1] ?? '');
        const deleted = db.knowledge.delete(docId);
        if (!deleted) {
          sendJson(res, 404, { error: `Knowledge doc ${docId} not found` });
          return;
        }
        sendJson(res, 200, { deleted: true });
        return;
      }

      if (method === 'GET' && pathname === '/api/env') {
        sendJson(res, 200, readEnvState(envFilePath));
        return;
      }

      if (method === 'POST' && pathname === '/api/env') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          values: z.record(z.string(), z.string()),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid env payload',
            issues: parsed.error.issues,
          });
          return;
        }

        try {
          const result = saveEnvValues(envFilePath, parsed.data.values);
          db.telemetry.record({
            serviceName: 'office-hq-api',
            eventType: 'config.env_updated',
            payload: {
              updatedKeys: result.updatedKeys,
              count: result.updatedKeys.length,
            },
          });
          sendJson(res, 200, {
            ok: true,
            ...result,
            restartRequired: true,
          });
        } catch (err) {
          sendJson(res, 400, {
            error: err instanceof Error ? err.message : String(err),
          });
        }
        return;
      }

      if (method === 'POST' && pathname === '/api/env/test-telegram') {
        const rawBody = await readJsonBody(req);
        const parsed = z
          .object({
            botToken: z.string().optional(),
            waitSeconds: z.number().int().min(0).max(20).optional(),
          })
          .safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid request body',
            issues: parsed.error.issues,
          });
          return;
        }

        const token =
          parsed.data.botToken?.trim() ||
          readEnvState(envFilePath).values['TELEGRAM_BOT_TOKEN']?.trim() ||
          '';

        if (!token) {
          sendJson(res, 400, {
            ok: false,
            error: 'Enter a TELEGRAM_BOT_TOKEN first before testing.',
          });
          return;
        }

        const result = await verifyTelegramToken(token, undefined, {
          waitSeconds: parsed.data.waitSeconds,
        });
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && pathname === '/api/env/auto-detect') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          applyAndSave: z.boolean().default(false),
        });
        const parsed = bodySchema.safeParse(rawBody);
        const applyAndSave = parsed.success ? parsed.data.applyAndSave : false;
        const current = readEnvState(envFilePath).values;
        const detected = await autoDetectLocalEnv(workspaceRoot, current);

        if (applyAndSave && Object.keys(detected.suggestedValues).length > 0) {
          const saved = saveEnvValues(envFilePath, detected.suggestedValues);
          sendJson(res, 200, {
            ...detected,
            saved: true,
            state: saved.state,
          });
          return;
        }

        sendJson(res, 200, {
          ...detected,
          saved: false,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/env/open-portal') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.union([
          z.object({ portalId: z.enum(SETUP_PORTAL_IDS) }),
          z.object({ portalIds: z.array(z.enum(SETUP_PORTAL_IDS)).min(1) }),
        ]);
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Unknown setup portalId.',
            issues: parsed.error.issues,
          });
          return;
        }
        const cfg = resolveOmniRouteConfig(envFilePath);
        const savedEnv = readEnvState(envFilePath).values;
        const uiPort = savedEnv['HQ_UI_PORT'];
        const jiraUrl = savedEnv['JIRA_URL'];
        const bitbucketUrl = savedEnv['BITBUCKET_URL'];
        const webmailUrl = savedEnv['OUTLOOK_WEBMAIL_URL'];
        const ids =
          'portalIds' in parsed.data
            ? parsed.data.portalIds
            : [parsed.data.portalId];
        const launch = openPortalsInChrome(
          ids,
          cfg.dashboardUrl,
          uiPort,
          jiraUrl,
          bitbucketUrl,
          webmailUrl,
        );
        sendJson(res, launch.ok ? 200 : 500, launch);
        return;
      }

      if (method === 'POST' && pathname === '/api/env/test-bitbucket') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          url: z.string().optional(),
          accessToken: z.string().optional(),
          username: z.string().optional(),
          appPassword: z.string().optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid Bitbucket test payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const saved = readEnvState(envFilePath).values;
        const result = await verifyBitbucketCredentials({
          url: parsed.data.url ?? saved['BITBUCKET_URL'] ?? '',
          accessToken:
            parsed.data.accessToken ?? saved['BITBUCKET_ACCESS_TOKEN'] ?? '',
          username: parsed.data.username ?? saved['BITBUCKET_USERNAME'] ?? '',
          appPassword:
            parsed.data.appPassword ?? saved['BITBUCKET_APP_PASSWORD'] ?? '',
        });
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && pathname === '/api/env/test-atlassian') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          url: z.string().optional(),
          username: z.string().optional(),
          apiToken: z.string().optional(),
          personalToken: z.string().optional(),
          product: z.enum(['jira', 'confluence']).default('jira'),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid Atlassian test payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const saved = readEnvState(envFilePath).values;
        const isConfluence = parsed.data.product === 'confluence';
        const result = await verifyAtlassianCredentials({
          url:
            parsed.data.url ??
            saved[isConfluence ? 'CONFLUENCE_URL' : 'JIRA_URL'] ??
            '',
          username:
            parsed.data.username ??
            saved[isConfluence ? 'CONFLUENCE_USERNAME' : 'JIRA_USERNAME'] ??
            '',
          apiToken:
            parsed.data.apiToken ??
            saved[isConfluence ? 'CONFLUENCE_API_TOKEN' : 'JIRA_API_TOKEN'] ??
            '',
          personalToken:
            parsed.data.personalToken ??
            saved[
              isConfluence
                ? 'CONFLUENCE_PERSONAL_TOKEN'
                : 'JIRA_PERSONAL_TOKEN'
            ] ??
            '',
          product: parsed.data.product,
        });
        sendJson(res, 200, result);
        return;
      }

      if (method === 'GET' && pathname === '/api/omniroute/status') {
        const cfg = resolveOmniRouteConfig(envFilePath);
        const status = await testOmniRouteConnection(cfg);
        sendJson(res, 200, status);
        return;
      }

      if (method === 'POST' && pathname === '/api/omniroute/test') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          baseUrl: z.string().optional(),
          apiKey: z.string().optional(),
          timeoutMs: z.number().int().min(1000).max(120000).optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid OmniRoute test payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const cfg = resolveOmniRouteConfig(envFilePath);
        const status = await testOmniRouteConnection({
          baseUrl: normalizeOmniRouteBaseUrl(
            parsed.data.baseUrl ?? cfg.baseUrl,
          ),
          apiKey: parsed.data.apiKey ?? cfg.apiKey,
          timeoutMs: parsed.data.timeoutMs ?? cfg.timeoutMs,
          dashboardUrl: cfg.dashboardUrl,
          defaultModel: cfg.defaultModel,
        });
        sendJson(res, 200, status);
        return;
      }

      if (method === 'POST' && pathname === '/api/omniroute/chat') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          agentName: z.string().min(1).default('claude-code-worker'),
          serviceName: z.string().min(1).default('code-runner-worker'),
          prompt: z.string().min(1),
          model: z.string().optional(),
          useRag: z.boolean().default(true),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Invalid OmniRoute chat payload',
            issues: parsed.error.issues,
          });
          return;
        }

        const cfg = resolveOmniRouteConfig(envFilePath);
        const targetModel =
          parsed.data.model?.trim() || cfg.defaultModel || 'auto';
        const run = db.agentRuns.create({
          agentName: parsed.data.agentName,
          serviceName: parsed.data.serviceName,
          taskTitle: parsed.data.prompt.slice(0, 96),
          status: 'running',
          model: targetModel,
        });

        let ragHits: Array<{
          docId: string;
          docTitle: string;
          heading: string | null;
          score: number;
        }> = [];
        let systemPrompt = `You are ${parsed.data.agentName} (${parsed.data.serviceName}) working inside the AI Virtual Office. Answer concisely and actionably.`;

        if (parsed.data.useRag) {
          db.knowledge.seedDefaultsIfEmpty();
          const ragResult = db.knowledge.ragSearch({
            query: parsed.data.prompt,
            topK: 4,
            serviceName: parsed.data.serviceName,
          });
          ragHits = ragResult.hits.map((h) => ({
            docId: h.docId,
            docTitle: h.docTitle,
            heading: h.heading,
            score: h.score,
          }));
          if (ragResult.hits.length > 0 && ragResult.assembledContext.trim()) {
            systemPrompt += `\n\nRelevant Knowledge Hub context:\n${ragResult.assembledContext}`;
          }
        }

        let sourceHitsCount = 0;
        try {
          let sourceHits = db.sourceItems.list({
            query: parsed.data.prompt,
            limit: 6,
          });
          if (sourceHits.length === 0) {
            const domainSource =
              parsed.data.serviceName === 'comms-bridge'
                ? 'outlook'
                : parsed.data.serviceName === 'vcs-bitbucket-mcp'
                  ? 'bitbucket'
                  : parsed.data.serviceName === 'code-runner-worker'
                    ? 'jira'
                    : 'all';
            sourceHits = db.sourceItems.list({
              sourceType: domainSource,
              limit: 5,
            });
          }
          sourceHitsCount = sourceHits.length;
          if (sourceHits.length > 0) {
            const sourceContext = sourceHits
              .map(
                (s) =>
                  `- [${s.sourceType.toUpperCase()} ${s.externalId}] (${s.status}) ${s.title}${s.sourceUrl ? ` | URL: ${s.sourceUrl}` : ''}\n  ${s.summary.slice(0, 220)}`,
              )
              .join('\n');
            systemPrompt += `\n\nRelevant Gathered Sources (Jira / Bitbucket / Outlook / Workspace):\n${sourceContext}`;
          }
        } catch {
          // ignore source lookup errors
        }

        try {
          const result = await chatWithOmniRoute(cfg, {
            model: targetModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: parsed.data.prompt },
            ],
          });

          db.agentRuns.update(run.id, {
            status: 'completed',
            model: result.model,
          });
          db.agentRuns.recordUsage(run.id, {
            inputTokens: result.usage.promptTokens,
            outputTokens: result.usage.completionTokens,
            costUsd: 0,
          });
          db.telemetry.record({
            serviceName: parsed.data.serviceName,
            eventType: 'omniroute.completion',
            payload: {
              runId: run.id,
              agentName: parsed.data.agentName,
              model: result.model,
              totalTokens: result.usage.totalTokens,
              latencyMs: result.latencyMs,
              ragHits: ragHits.length,
              sourceHits: sourceHitsCount,
            },
          });

          sendJson(res, 200, {
            ok: true,
            runId: run.id,
            reply: result.reply,
            model: result.model,
            usage: result.usage,
            latencyMs: result.latencyMs,
            ragHits,
            sourceHits: sourceHitsCount,
          });
        } catch (err) {
          const errMessage = err instanceof Error ? err.message : String(err);
          db.agentRuns.update(run.id, { status: 'failed' });
          db.telemetry.record({
            serviceName: parsed.data.serviceName,
            eventType: 'omniroute.error',
            payload: {
              runId: run.id,
              agentName: parsed.data.agentName,
              error: errMessage,
            },
          });
          sendJson(res, 502, {
            ok: false,
            runId: run.id,
            error: errMessage,
          });
        }
        return;
      }

      if (method === 'POST' && pathname === '/api/comms/sync-outlook') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          maxScan: z.number().int().min(10).max(300).optional(),
          includeAllEmails: z.boolean().default(true),
        });
        const parsed = bodySchema.safeParse(rawBody);
        const saved = readEnvState(envFilePath).values;
        const filterTerms = (
          saved['OUTLOOK_FILTER_DOMAINS'] ||
          'jira.schwarz,bitbucket.mgm-tp.com,jira,bitbucket'
        )
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const result = await syncOutlookNotificationsToDb(db, {
          maxScan: parsed.success ? parsed.data.maxScan : undefined,
          filterTerms,
          includeAllEmails: parsed.success ? parsed.data.includeAllEmails : true,
        });
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && pathname === '/api/comms/digest') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          filter: z
            .enum(['all', 'unread', 'jira', 'bitbucket', 'outlook'])
            .optional(),
          limit: z.number().int().min(1).max(30).optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        const result = await summarizeInboxDigest(
          db,
          envFilePath,
          parsed.success ? parsed.data : undefined,
        );
        sendJson(res, 200, result);
        return;
      }

      const summarizeMatch = pathname.match(/^\/api\/comms\/([^/]+)\/summarize$/);
      if (method === 'POST' && summarizeMatch) {
        const msgId = decodeURIComponent(summarizeMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          mode: z.enum(['summary', 'draft_reply']).optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        const result = await summarizeEmail(
          db,
          envFilePath,
          msgId,
          parsed.success ? parsed.data : undefined,
        );
        sendJson(res, result.ok ? 200 : 404, result);
        return;
      }

      const triageMatch = pathname.match(/^\/api\/comms\/([^/]+)\/triage$/);
      if (method === 'POST' && triageMatch) {
        const msgId = decodeURIComponent(triageMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          triageStatus: z.enum(['unread', 'triaged', 'drafted', 'archived']),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid triage status payload',
            issues: parsed.error.issues,
          });
          return;
        }
        const info = db.sqlite
          .prepare('UPDATE inbox_messages SET triage_status = ? WHERE id = ?')
          .run(parsed.data.triageStatus, msgId);
        if (info.changes === 0) {
          sendJson(res, 404, { error: `Inbox message ${msgId} not found` });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          id: msgId,
          triageStatus: parsed.data.triageStatus,
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/sources') {
        const rawSource = url.searchParams.get('source') ?? 'all';
        const q = url.searchParams.get('q') ?? undefined;
        const limitRaw = Number(url.searchParams.get('limit') ?? '150');
        const limit =
          Number.isFinite(limitRaw) && limitRaw > 0
            ? Math.min(limitRaw, 500)
            : 150;
        const sourceType =
          rawSource === 'all' ? 'all' : SourceTypeSchema.parse(rawSource);

        const items = db.sourceItems.list({ sourceType, query: q, limit });
        const syncRuns = db.sourceItems.listSyncRuns();
        const countsBySource = db.sourceItems.countsBySource();
        const totalCount = Object.values(countsBySource).reduce(
          (a, b) => a + b,
          0,
        );
        sendJson(res, 200, {
          items,
          syncRuns,
          countsBySource,
          totalCount,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/sources/gather') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          sources: z.array(SourceTypeSchema).optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        const result = await gatherAllSources(
          db,
          envFilePath,
          workspaceRoot,
          parsed.success ? parsed.data : undefined,
        );
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && pathname === '/api/sources/ask') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          question: z.string().min(1),
          sourceType: z.union([z.literal('all'), SourceTypeSchema]).optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Provide a non-empty question.',
            issues: parsed.error.issues,
          });
          return;
        }
        const result = await askAcrossSources(
          db,
          envFilePath,
          parsed.data.question,
          parsed.data.sourceType,
        );
        sendJson(res, 200, result);
        return;
      }

      const sourceSummarizeMatch = pathname.match(
        /^\/api\/sources\/([^/]+)\/summarize$/,
      );
      if (method === 'POST' && sourceSummarizeMatch) {
        const itemId = decodeURIComponent(sourceSummarizeMatch[1] ?? '');
        const result = await summarizeSourceItem(db, envFilePath, itemId);
        sendJson(res, result.ok ? 200 : 404, result);
        return;
      }

      const sourcePromoteMatch = pathname.match(
        /^\/api\/sources\/([^/]+)\/promote-knowledge$/,
      );
      if (method === 'POST' && sourcePromoteMatch) {
        const itemId = decodeURIComponent(sourcePromoteMatch[1] ?? '');
        const item = db.sourceItems.getById(itemId);
        if (!item) {
          sendJson(res, 404, { error: `Source item ${itemId} not found` });
          return;
        }
        const doc = db.knowledge.create({
          title: `[${item.sourceType.toUpperCase()}] ${item.externalId}: ${item.title}`.slice(
            0,
            140,
          ),
          category: 'meeting_notes',
          sourceType: item.sourceUrl ? 'url' : 'markdown',
          summary:
            item.summary ||
            `${item.sourceType} item ${item.externalId} (${item.status})`,
          contentMd: [
            item.sourceUrl ? `**Original Source:** ${item.sourceUrl}` : '',
            `**Source Type:** ${item.sourceType} · **ID:** \`${item.externalId}\` · **Status:** ${item.status}`,
            item.author ? `**Author:** ${item.author}` : '',
            item.assignee ? `**Assignee:** ${item.assignee}` : '',
            '',
            item.contentText || item.summary,
          ]
            .filter(Boolean)
            .join('\n\n'),
          tags: Array.from(
            new Set([item.sourceType, item.externalId, ...item.tags]),
          ).slice(0, 12),
          linkedServices: ['knowledge-hub'],
          author: item.author || 'Sources Hub',
          pinned: false,
        });
        sendJson(res, 201, { ok: true, doc });
        return;
      }

      if (method === 'GET' && pathname === '/api/approvals') {
        const rawStatus = url.searchParams.get('status') ?? 'all';
        const limitRaw = Number(url.searchParams.get('limit') ?? '50');
        const limit =
          Number.isFinite(limitRaw) && limitRaw > 0
            ? Math.min(limitRaw, 200)
            : 50;

        const status =
          rawStatus === 'all'
            ? 'all'
            : PendingActionStatusSchema.parse(rawStatus);

        sendJson(res, 200, {
          approvals: db.pendingActions.list({ status, limit }),
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/approvals/simulate') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          agentName: z.string().min(1).optional(),
          serviceName: z.string().min(1).optional(),
          title: z.string().min(1).optional(),
          summary: z.string().min(1).optional(),
          actionType: z.string().min(1).optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        const targetService = parsed.success && parsed.data.serviceName
          ? parsed.data.serviceName
          : 'hq-simulator';
        const targetTitle = parsed.success && parsed.data.title
          ? parsed.data.title
          : 'PR #208: Guard Bitbucket webhook retries with exponential backoff';
        const targetSummary = parsed.success && parsed.data.summary
          ? parsed.data.summary
          : 'Simulated HITL action from HQ Control Room. Approving will mark this action approved and fire the configured approval webhook.';
        const targetActionType = parsed.success && parsed.data.actionType
          ? parsed.data.actionType
          : 'bitbucket.post_comment';

        const action = db.pendingActions.create({
          actionType: targetActionType,
          sourceService: targetService,
          title: targetTitle,
          summary: targetSummary,
          payload: {
            workspace: process.env.BITBUCKET_WORKSPACE || 'virtual-office',
            repoSlug: 'hq-core',
            prId: 208,
            agentName: parsed.success ? parsed.data.agentName ?? null : null,
            content:
              'Looks solid! Recommend capping retry delay at 5s before merging.',
            simulated: true,
          },
          previewType: 'diff',
          previewContent: [
            'diff --git a/src/webhook.ts b/src/webhook.ts',
            '--- a/src/webhook.ts',
            '+++ b/src/webhook.ts',
            '@@ -12,6 +12,9 @@ export async function deliverWebhook(url: string, body: unknown) {',
            '+  const maxDelayMs = 5000;',
            '+  const delayMs = Math.min(500 * 2 ** attempt, maxDelayMs);',
            '+  await sleep(delayMs);',
            '   return fetch(url, { method: "POST", body: JSON.stringify(body) });',
            ' }',
          ].join('\n'),
          riskLevel: 'medium',
          callbackUrl: options.approvalWebhookUrl ?? null,
        });

        if (db.agentRuns.list({ limit: 1 }).length === 0) {
          const run = db.agentRuns.create({
            agentName:
              (parsed.success && parsed.data.agentName) || 'claude-pr-reviewer',
            serviceName: targetService,
            taskTitle: targetTitle,
            status: 'waiting_approval',
            model: 'claude-sonnet-4',
            worktreePath: './.worktrees/pr-208-review',
          });
          db.agentRuns.recordUsage(run.id, {
            inputTokens: 1840,
            outputTokens: 420,
            costUsd: 0.0118,
          });
        }

        sendJson(res, 201, { action });
        return;
      }

      if (method === 'POST' && pathname === '/api/agents/simulate') {
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
          agentName: z.string().min(1).default('claude-code-worker'),
          serviceName: z.string().min(1).default('code-runner-worker'),
          taskTitle: z
            .string()
            .min(1)
            .default('Implement OAuth token refresh in isolated worktree'),
          status: z
            .enum(['running', 'waiting_approval', 'completed', 'idle'])
            .default('running'),
          model: z.string().default('claude-sonnet-4'),
          worktreePath: z.string().optional(),
        });
        const parsed = bodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid agent simulation payload',
            issues: parsed.error.issues,
          });
          return;
        }

        const data = parsed.data;
        if (data.status === 'completed' || data.status === 'idle') {
          const nowIsoStr = new Date().toISOString();
          db.sqlite
            .prepare(
              `UPDATE agent_runs
               SET status = 'completed',
                   finished_at = COALESCE(finished_at, ?),
                   updated_at = ?
               WHERE (agent_name = ? OR service_name = ?)
                 AND status IN ('queued', 'running', 'waiting_approval', 'failed')`,
            )
            .run(nowIsoStr, nowIsoStr, data.agentName, data.serviceName);
          const latest = db.agentRuns
            .list({ limit: 20 })
            .find((r) => r.agentName === data.agentName);
          sendJson(res, 200, { run: latest ?? null });
          return;
        }

        const run = db.agentRuns.create({
          agentName: data.agentName,
          serviceName: data.serviceName,
          taskTitle: data.taskTitle,
          status: data.status,
          model: data.model,
          worktreePath:
            data.worktreePath ??
            (data.serviceName === 'code-runner-worker'
              ? `./.worktrees/${data.agentName}`
              : null),
        });

        const updatedRun = db.agentRuns.recordUsage(run.id, {
          inputTokens: 920,
          outputTokens: 280,
          costUsd: 0.0064,
        });

        sendJson(res, 201, { run: updatedRun ?? run });
        return;
      }

      const decisionMatch = pathname.match(/^\/api\/approvals\/([^/]+)\/decision$/);
      if (method === 'POST' && decisionMatch) {
        const actionId = decodeURIComponent(decisionMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const parsed = ApprovalDecisionRequestBodySchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            error: 'Invalid decision payload',
            issues: parsed.error.issues,
          });
          return;
        }

        const result = db.pendingActions.decide(actionId, parsed.data);
        if (!result.action) {
          sendJson(res, 404, { error: `Pending action ${actionId} not found` });
          return;
        }

        const webhookResult =
          result.updated && result.action
            ? await dispatchApprovalWebhook(
                result.action,
                options.approvalWebhookUrl,
              )
            : null;

        sendJson(res, result.updated ? 200 : 409, {
          updated: result.updated,
          action: result.action,
          webhookResult,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/webhooks/approval') {
        const body = await readJsonBody(req);
        db.telemetry.record({
          serviceName: 'office-hq-api',
          eventType: 'webhook.approval_received',
          payload:
            body && typeof body === 'object' && !Array.isArray(body)
              ? (body as Record<string, unknown>)
              : { body },
        });
        sendJson(res, 200, {
          ok: true,
          receivedAt: new Date().toISOString(),
        });
        return;
      }

      const agyStreamMatch = pathname.match(
        /^\/api\/agy\/transcript\/([^/]+)\/stream$/,
      );
      if (method === 'GET' && agyStreamMatch) {
        const conversationId = decodeURIComponent(agyStreamMatch[1] ?? '');
        const limitParam = Number(url.searchParams.get('limit') ?? '80');
        const limit = Number.isFinite(limitParam) ? limitParam : 80;

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        });
        res.flushHeaders?.();

        const isOpencode = isOpencodeConversationId(conversationId);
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
              const transcript = await readOpencodeSandboxTranscript(
                conversationId,
                { limit },
              );
              const payload = {
                ...transcript,
                activeTurn: getActiveOpencodeTurn(conversationId),
              };
              if (!res.writableEnded) {
                res.write(
                  `event: transcript\ndata: ${JSON.stringify(payload)}\n\n`,
                );
              }
            } else {
              const transcript = readAgyTranscript(conversationId, { limit });
              const agentRow = db.village.getAgent(`agy:${conversationId}`);
              const mod =
                typeof agentRow?.metadata?.modified === 'string'
                  ? agentRow.metadata.modified
                  : '';
              const sz =
                typeof agentRow?.metadata?.size === 'string'
                  ? agentRow.metadata.size
                  : '';
              const liveStatus = inspectAgyLiveStatus(conversationId, mod, sz);
              const payload = {
                ...transcript,
                liveStatus,
                activeTurn: getActiveAgyTurn(conversationId),
              };
              if (!res.writableEnded) {
                res.write(
                  `event: transcript\ndata: ${JSON.stringify(payload)}\n\n`,
                );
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

        const unsubTurn = (
          isOpencode ? subscribeOpencodeTurnEvents : subscribeAgyTurnEvents
        )(conversationId, (turn) => {
          if (res.writableEnded) return;
          res.write(`event: turn\ndata: ${JSON.stringify(turn)}\n\n`);
          if (!turn.running) {
            void pushTranscript();
          }
        });

        const pingTimer = setInterval(() => {
          if (!res.writableEnded) {
            res.write(': ping\n\n');
          }
        }, 15000);

        req.on('close', () => {
          clearInterval(pingTimer);
          stopWatch();
          unsubTurn();
          if (!res.writableEnded) {
            res.end();
          }
        });
        return;
      }

      const agySendMatch = pathname.match(
        /^\/api\/agy\/transcript\/([^/]+)\/send$/,
      );
      if (method === 'POST' && agySendMatch) {
        const conversationId = decodeURIComponent(agySendMatch[1] ?? '');
        const rawBody = await readJsonBody(req);
        const parsed = z
          .object({ content: z.string().min(1) })
          .safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, {
            ok: false,
            error: 'Provide a non-empty prompt',
            issues: parsed.error.issues,
          });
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
            error:
              result.error ??
              (isOpencode
                ? 'Failed to start OpenCode turn'
                : 'Failed to start AGY turn'),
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
        sendJson(res, 202, {
          ok: true,
          turn: result.turn,
        });
        return;
      }

      const agyCancelMatch = pathname.match(
        /^\/api\/agy\/transcript\/([^/]+)\/cancel$/,
      );
      if (method === 'POST' && agyCancelMatch) {
        const conversationId = decodeURIComponent(agyCancelMatch[1] ?? '');
        const cancelled = isOpencodeConversationId(conversationId)
          ? cancelOpencodeSandboxTurn(conversationId)
          : cancelAgyConversationTurn(conversationId);
        sendJson(res, 200, {
          ok: true,
          cancelled,
        });
        return;
      }

      const agyTranscriptMatch = pathname.match(
        /^\/api\/agy\/transcript\/([^/]+)$/,
      );
      if (method === 'GET' && agyTranscriptMatch) {
        const conversationId = decodeURIComponent(agyTranscriptMatch[1] ?? '');
        const limitParam = Number(url.searchParams.get('limit') ?? '80');
        const limit = Number.isFinite(limitParam) ? limitParam : 80;
        const transcript = isOpencodeConversationId(conversationId)
          ? await readOpencodeSandboxTranscript(conversationId, { limit })
          : readAgyTranscript(conversationId, { limit });
        sendJson(res, 200, {
          ok: true,
          ...transcript,
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/agy/agents') {
        const roster = await buildRealAgentRoster(db, envFilePath);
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
        const parsed = z.object({ prompt: z.string().min(1) }).safeParse(rawBody);
        if (!parsed.success) {
          sendJson(res, 400, { ok: false, error: 'Provide a non-empty prompt' });
          return;
        }
        const agyRes = await runRealAgyPrompt({
          prompt: parsed.data.prompt.trim(),
          cwd: workspaceRoot,
        });
        sendJson(res, agyRes.ok ? 200 : 502, agyRes);
        return;
      }

      if (method === 'GET' && pathname === '/api/village/state') {
        const seeded = db.village.seedDefaultsIfEmpty();
        const messageCounts = db.village.countMessagesByAgent();
        sendJson(res, 200, {
          ok: true,
          state: seeded.state,
          agents: seeded.agents,
          messageCounts,
        });
        return;
      }

      if (method === 'PATCH' && pathname === '/api/village/state') {
        db.village.seedDefaultsIfEmpty();
        const rawBody = await readJsonBody(req);
        const bodySchema = z.object({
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
        });
        const parsed = bodySchema.safeParse(rawBody);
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

      if (method === 'GET' && pathname === '/api/village/export') {
        sendJson(res, 200, db.village.exportSupabaseSnapshot());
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
          .refine(
            (v) => v.name !== undefined || v.spriteId !== undefined,
            { message: 'Provide name and/or spriteId' },
          )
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
          if (trimmed.length > 0) {
            nextName = trimmed;
            metadataPatch.customName = trimmed;
          } else {
            nextName = originalTitle;
            metadataPatch.customName = null;
          }
        }
        if (parsed.data.spriteId !== undefined) {
          metadataPatch.customSpriteId = parsed.data.spriteId;
          metadataPatch.spriteId = parsed.data.spriteId;
        }

        const updated = db.village.updateAgent(agentId, {
          ...(nextName !== undefined ? { name: nextName } : {}),
          metadata: metadataPatch,
        });
        sendJson(res, 200, { ok: true, agent: updated });
        return;
      }

      const agentMessagesMatch = pathname.match(
        /^\/api\/agents\/([^/]+)\/messages$/,
      );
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
          const bodySchema = z.object({
            content: z.string().min(1),
            model: z.string().optional(),
          });
          const parsed = bodySchema.safeParse(rawBody);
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
          const targetModel =
            parsed.data.model?.trim() || cfg.defaultModel || 'auto';

          let replyText = '';
          let replyModel = 'agy-cli';
          let liveModelUsed = false;
          let agyError = '';

          // Build real KnowledgeHub + local source context for AGY / OmniRoute
          let khContext = '';
          try {
            const khUrl = resolveKnowledgeHubUrl(envFilePath);
            const { brief } = await fetchKnowledgeHubBrief(khUrl);
            const topClusters = brief.clusters.slice(0, 5);
            if (topClusters.length > 0) {
              khContext = `Live KnowledgeHub Work Graph (${khUrl}):\n${topClusters
                .map(
                  (c) =>
                    `- [${c.bucket}] ${c.display_id}: ${c.title} (score ${c.score}, status ${c.status})`,
                )
                .join('\n')}`;
            }
          } catch {
            // KnowledgeHub offline
          }

          const convId =
            typeof agent.metadata?.conversationId === 'string'
              ? agent.metadata.conversationId
              : undefined;
          const agyPrompt = convId
            ? parsed.data.content.trim()
            : [
                `Context: You are replying inside Virtual Helpers Control Room as "${agent.name}" (${agent.aiRole} · ${agent.serviceName}).`,
                khContext,
                `User request: ${parsed.data.content.trim()}`,
              ]
                .filter(Boolean)
                .join('\n\n');

          const agyRes = await runRealAgyPrompt({
            prompt: agyPrompt,
            conversationId: convId,
            cwd: workspaceRoot,
          });
          if (agyRes.ok && agyRes.reply) {
            replyText = agyRes.reply;
            replyModel = 'agy-cli';
            liveModelUsed = true;
          } else {
            agyError = agyRes.error ?? 'AGY did not return a response';
          }

          if (!replyText && cfg.apiKey && cfg.baseUrl) {
            try {
              const rag = db.knowledge.ragSearch({
                query: parsed.data.content,
                topK: 3,
                serviceName: agent.serviceName,
              });
              const sourceHits = db.sourceItems.list({
                query: parsed.data.content,
                limit: 4,
              });
              const systemParts = [
                `You are ${agent.name} (${agent.aiRole} · ${agent.serviceName}) in Virtual Helpers.`,
                `Current status: ${agent.status}. Current item: ${agent.currentTicket}.`,
                'Reply concisely and accurately in Markdown.',
              ];
              if (rag.assembledContext.trim()) {
                systemParts.push(`Knowledge context:\n${rag.assembledContext}`);
              }
              if (sourceHits.length > 0) {
                systemParts.push(
                  `Gathered sources:\n${sourceHits
                    .map(
                      (s) =>
                        `- [${s.sourceType} ${s.externalId}] ${s.title}: ${s.summary.slice(0, 160)}`,
                    )
                    .join('\n')}`,
                );
              }
              if (khContext) {
                systemParts.push(khContext);
              }
              const llmRes = await chatWithOmniRoute(cfg, {
                model: targetModel,
                messages: [
                  { role: 'system', content: systemParts.join('\n\n') },
                  ...history.map((m) => ({
                    role: (m.sender === 'user' ? 'user' : 'assistant') as
                      | 'user'
                      | 'assistant',
                    content: m.content,
                  })),
                ],
              });
              replyText = llmRes.reply;
              replyModel = llmRes.model;
              liveModelUsed = true;
            } catch {
              // Fall through to honest error
            }
          }

          if (!replyText) {
            sendJson(res, 502, {
              ok: false,
              agent,
              userMessage,
              error: `Both AGY (${agyError}) and OmniRoute fallback failed. No fake reply was generated.`,
            });
            return;
          }

          const agentMessage = db.village.appendMessage({
            agentId,
            sender: 'agent',
            content: replyText,
            model: replyModel,
          });

          sendJson(res, 200, {
            ok: true,
            agent: db.village.getAgent(agentId),
            userMessage,
            agentMessage,
            liveModelUsed,
            resumed: agyRes.resumed,
            transcript: convId
              ? readAgyTranscript(convId, { limit: 80 })
              : undefined,
          });
          return;
        }
      }

      if (method === 'GET' && pathname === '/api/knowledge-hub/status') {
        const baseUrl = resolveKnowledgeHubUrl(envFilePath);
        const health = await fetchKnowledgeHubHealth(baseUrl);
        if (!health.ok) {
          sendJson(res, 200, {
            ok: false,
            baseUrl,
            error: health.error ?? 'KnowledgeHub unreachable',
            clusterCount: 0,
            mustActCount: 0,
          });
          return;
        }
        try {
          const { brief } = await fetchKnowledgeHubBrief(baseUrl);
          sendJson(res, 200, {
            ok: true,
            baseUrl,
            service: health.service ?? 'todaybrief',
            clusterCount: brief.clusters.length,
            mustActCount: brief.buckets.must_act_today.length,
            prsCount: brief.buckets.prs_and_reviews.length,
            waitingCount: brief.buckets.waiting_blocked.length,
            fyiCount: brief.buckets.fyi_signals.length,
            generatedAt: brief.generated_at,
          });
        } catch (err) {
          sendJson(res, 200, {
            ok: false,
            baseUrl,
            error: err instanceof Error ? err.message : String(err),
            clusterCount: 0,
            mustActCount: 0,
          });
        }
        return;
      }

      if (method === 'GET' && pathname === '/api/knowledge-hub/brief') {
        await proxyKnowledgeHub(res, envFilePath, async (baseUrl) => {
          const { brief, notes } = await fetchKnowledgeHubBrief(baseUrl);
          return { ok: true, baseUrl, brief, notes };
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/knowledge-hub/sync') {
        const rawBody = await readJsonBody(req);
        const parsed = z.object({ triggerUpstreamSync: z.boolean().optional() }).safeParse(rawBody);
        await proxyKnowledgeHub(res, envFilePath, (baseUrl) =>
          syncKnowledgeHubToLocalDb(db, baseUrl, {
            triggerUpstreamSync: parsed.success ? parsed.data.triggerUpstreamSync : false,
          }),
        );
        return;
      }

      if (method === 'POST' && pathname === '/api/knowledge-hub/sync-ticket') {
        const body = await parseBody(
          req,
          res,
          z.object({ ticketId: z.string().min(1) }),
          'Provide a valid ticketId',
        );
        if (!body) return;
        await proxyKnowledgeHub(res, envFilePath, async (baseUrl) => {
          await syncKnowledgeHubSingleTicket(baseUrl, body.ticketId.trim());
          return syncKnowledgeHubToLocalDb(db, baseUrl);
        });
        return;
      }

      const khClusterStateMatch = pathname.match(/^\/api\/knowledge-hub\/clusters\/([^/]+)\/state$/);
      if (method === 'PATCH' && khClusterStateMatch) {
        const body = await parseBody(
          req,
          res,
          z.object({
            user_state: z.enum(['active', 'in_progress', 'snoozed', 'done']),
            snoozed_until: z.string().nullable().optional(),
          }),
          'Invalid cluster state payload',
        );
        if (!body) return;
        const clusterKey = decodeURIComponent(khClusterStateMatch[1] ?? '');
        await proxyKnowledgeHub(res, envFilePath, async (baseUrl) => ({
          ok: true,
          baseUrl,
          brief: await updateKnowledgeHubClusterState(
            baseUrl,
            clusterKey,
            body.user_state,
            body.snoozed_until ?? null,
          ),
        }));
        return;
      }

      const khClusterNoteMatch = pathname.match(/^\/api\/knowledge-hub\/clusters\/([^/]+)\/note$/);
      if (method === 'PUT' && khClusterNoteMatch) {
        const body = await parseBody(
          req,
          res,
          z.object({ content: z.string() }),
          'Invalid note payload',
        );
        if (!body) return;
        const clusterKey = decodeURIComponent(khClusterNoteMatch[1] ?? '');
        await proxyKnowledgeHub(res, envFilePath, async (baseUrl) => ({
          ok: true,
          ...(await saveKnowledgeHubClusterNote(baseUrl, clusterKey, body.content)),
        }));
        return;
      }

      if (method === 'POST' && pathname === '/api/knowledge-hub/ask') {
        const body = await parseBody(
          req,
          res,
          z.object({
            question: z.string().min(1),
            history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })).optional(),
          }),
          'Invalid question payload',
        );
        if (!body) return;
        await proxyKnowledgeHub(res, envFilePath, async (baseUrl) => ({
          ok: true,
          ...(await askKnowledgeHubWorkGraph(baseUrl, body.question, body.history ?? [])),
        }));
        return;
      }

      if (method === 'POST' && pathname === '/api/knowledge-hub/requirement-md') {
        const body = await parseBody(
          req,
          res,
          z.object({ cluster_key: z.string().min(1), use_ai: z.boolean().optional() }),
          'Invalid requirement-md payload',
        );
        if (!body) return;
        await proxyKnowledgeHub(res, envFilePath, async (baseUrl) => ({
          ok: true,
          ...(await generateKnowledgeHubRequirementMd(baseUrl, body.cluster_key, body.use_ai === true)),
        }));
        return;
      }

      if (method === 'GET' && tryServeStatic(options.staticDir, pathname, res)) {
        return;
      }

      sendJson(res, 404, { error: `Not found: ${method} ${pathname}` });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });
}
