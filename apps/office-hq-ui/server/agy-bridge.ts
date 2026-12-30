import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import {
  LOL_CHAMPION_IDS,
  LOL_CHAMPION_NAMES,
  type LolChampionId,
  RUNETERRA_REGION_SLOTS,
  type RuneterraRegionId,
  type RuneterraRegionSlot,
  type VillageAgentStatus,
} from '@virtual-office/shared-types';
import { findWorkspaceRoot, readEnvState } from './env-store.js';
import { listRunningOpencodeSandboxes } from './opencode-sandbox-bridge.js';

export { LOL_CHAMPION_IDS, LOL_CHAMPION_NAMES, type LolChampionId };

const execFileAsync = promisify(execFile);

const REGION_ID_SET = new Set<string>(RUNETERRA_REGION_SLOTS.map((r) => r.id));

export function resolveAgyBin(): string {
  const fromEnv = process.env.AGY_BIN?.trim();
  if (fromEnv) return fromEnv;
  if (process.platform === 'win32') {
    const localBin = path.join(os.homedir(), 'AppData', 'Local', 'agy', 'bin', 'agy.exe');
    if (fs.existsSync(localBin)) return localBin;
  }
  return 'agy';
}

export function parseRegionMapOverride(raw?: string): Partial<Record<RuneterraRegionId, string[]>> {
  const result: Partial<Record<RuneterraRegionId, string[]>> = {};
  if (!raw || !raw.trim()) return result;
  for (const pair of raw.split(',')) {
    const eq = pair.indexOf('=');
    if (eq <= 0) continue;
    const regionKey = pair.slice(0, eq).trim().toLowerCase();
    const repoName = pair
      .slice(eq + 1)
      .trim()
      .toLowerCase();
    if (!REGION_ID_SET.has(regionKey) || !repoName) continue;
    const rid = regionKey as RuneterraRegionId;
    result[rid] = [...(result[rid] ?? []), repoName];
  }
  return result;
}

export interface AgyConversationSummary {
  id: string;
  size: string;
  modified: string;
  status: 'active' | 'idle';
  title: string;
}

const LOL_CHAMPION_SET = new Set<string>(LOL_CHAMPION_IDS);

export interface RealAgentProfileDto {
  id: string;
  kind: 'agy' | 'opencode' | 'service';
  name: string;
  occupation: string;
  aiRole: string;
  zone: string;
  regionId?: string;
  serviceName: string;
  spriteId: LolChampionId;
  status: VillageAgentStatus;
  currentTicket: string;
  homeX: number;
  homeY: number;
  posX: number;
  posY: number;
  conversationId?: string;
  workspaceDir?: string;
  sandboxName?: string;
  modified?: string;
  size?: string;
  customName?: string;
  originalTitle?: string;
}

export function resolveRegionSlot(
  workspaceDir: string | undefined,
  fallbackIdx: number,
  customMap?: Partial<Record<RuneterraRegionId, string[]>>,
): RuneterraRegionSlot {
  const leaf = workspaceDir?.split(/[\\/]/).filter(Boolean).pop()?.toLowerCase();
  if (leaf) {
    if (customMap) {
      for (const slot of RUNETERRA_REGION_SLOTS) {
        const customAliases = customMap[slot.id];
        if (customAliases?.some((alias) => leaf === alias || leaf.includes(alias))) {
          return slot;
        }
      }
    }
    const tokens = leaf.split(/[^a-z0-9]+/).filter(Boolean);
    const matched =
      RUNETERRA_REGION_SLOTS.find(
        (r) => r.repo.toLowerCase() === leaf || r.aliases.some((alias) => leaf === alias),
      ) ??
      RUNETERRA_REGION_SLOTS.find((r) => r.aliases.some((alias) => tokens.includes(alias))) ??
      RUNETERRA_REGION_SLOTS.find((r) =>
        r.aliases.some((alias) => alias.length >= 4 && leaf.includes(alias)),
      );
    if (matched) return matched;
    let hash = 0;
    for (let i = 0; i < leaf.length; i++) {
      hash = (hash * 31 + leaf.charCodeAt(i)) | 0;
    }
    return RUNETERRA_REGION_SLOTS[Math.abs(hash) % RUNETERRA_REGION_SLOTS.length]!;
  }
  return RUNETERRA_REGION_SLOTS[Math.abs(fallbackIdx) % RUNETERRA_REGION_SLOTS.length]!;
}

export async function listRealAgyConversations(limit = 0): Promise<{
  available: boolean;
  totalCount: number;
  conversations: AgyConversationSummary[];
  error?: string;
}> {
  try {
    const { stdout } = await execFileAsync(
      resolveAgyBin(),
      ['conversations', 'list', '--limit', '0'],
      {
        timeout: 12000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      },
    );

    const lines = stdout.split(/\r?\n/);
    const parsed: AgyConversationSummary[] = [];
    const rowRe =
      /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s+([\d.]+\s+[KMG]?B)\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s+(active|idle)\s+(.+)$/i;

    for (const line of lines) {
      const m = line.trim().match(rowRe);
      if (!m) continue;
      parsed.push({
        id: m[1] ?? '',
        size: (m[2] ?? '').trim(),
        modified: (m[3] ?? '').trim(),
        status: (m[4] ?? 'idle').toLowerCase() === 'active' ? 'active' : 'idle',
        title: (m[5] ?? '(untitled)').trim(),
      });
    }

    // Only keep currently active AGY sessions, most recently updated first
    const activeOnly = parsed
      .filter((c) => c.status === 'active')
      .sort((a, b) => b.modified.localeCompare(a.modified));

    return {
      available: true,
      totalCount: activeOnly.length,
      conversations: limit > 0 ? activeOnly.slice(0, limit) : activeOnly,
    };
  } catch (err) {
    return {
      available: false,
      totalCount: 0,
      conversations: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface ChampionAllocationEntry {
  id: string;
  regionChampions: ReadonlyArray<LolChampionId>;
  customSpriteId?: LolChampionId;
  savedSpriteId?: LolChampionId;
}

function hashIdOffset(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Assigns LoL champions across all active sessions without duplicates whenever
 * <= 10 sessions are active, and balances evenly when > 10 sessions are active.
 */
export function assignUniqueChampions(
  entries: ReadonlyArray<ChampionAllocationEntry>,
): Map<string, LolChampionId> {
  const usage = new Map<LolChampionId, number>();
  for (const cid of LOL_CHAMPION_IDS) {
    usage.set(cid, 0);
  }
  const assigned = new Map<string, LolChampionId>();

  const take = (id: string, cid: LolChampionId) => {
    assigned.set(id, cid);
    usage.set(cid, (usage.get(cid) ?? 0) + 1);
  };

  // Pass 1: Respect explicit user-pinned customSpriteId
  for (const e of entries) {
    if (e.customSpriteId && LOL_CHAMPION_SET.has(e.customSpriteId)) {
      take(e.id, e.customSpriteId);
    }
  }

  // Pass 2a: Keep existing unique region-native savedSpriteId for stability
  for (const e of entries) {
    if (assigned.has(e.id) || !e.savedSpriteId) continue;
    if (e.regionChampions.includes(e.savedSpriteId) && (usage.get(e.savedSpriteId) ?? 0) === 0) {
      take(e.id, e.savedSpriteId);
    }
  }

  // Pass 2b: Keep any other existing unique savedSpriteId
  for (const e of entries) {
    if (assigned.has(e.id) || !e.savedSpriteId) continue;
    if ((usage.get(e.savedSpriteId) ?? 0) === 0) {
      take(e.id, e.savedSpriteId);
    }
  }

  // Pass 3: Allocate unused region champions, then unused global, then min-usage balanced
  for (const e of entries) {
    if (assigned.has(e.id)) continue;

    const freeRegional = e.regionChampions.find((cid) => (usage.get(cid) ?? 0) === 0);
    if (freeRegional) {
      take(e.id, freeRegional);
      continue;
    }

    const offset = hashIdOffset(e.id) % LOL_CHAMPION_IDS.length;
    let freeGlobal: LolChampionId | undefined;
    for (let i = 0; i < LOL_CHAMPION_IDS.length; i++) {
      const candidate = LOL_CHAMPION_IDS[(offset + i) % LOL_CHAMPION_IDS.length]!;
      if ((usage.get(candidate) ?? 0) === 0) {
        freeGlobal = candidate;
        break;
      }
    }
    if (freeGlobal) {
      take(e.id, freeGlobal);
      continue;
    }

    // > 10 sessions: pick least-used champion (preferring region-native)
    let minCount = Number.POSITIVE_INFINITY;
    for (const cid of LOL_CHAMPION_IDS) {
      const c = usage.get(cid) ?? 0;
      if (c < minCount) minCount = c;
    }
    const balancedRegional = e.regionChampions.find((cid) => (usage.get(cid) ?? 0) === minCount);
    if (balancedRegional) {
      take(e.id, balancedRegional);
      continue;
    }
    for (let i = 0; i < LOL_CHAMPION_IDS.length; i++) {
      const candidate = LOL_CHAMPION_IDS[(offset + i) % LOL_CHAMPION_IDS.length]!;
      if ((usage.get(candidate) ?? 0) === minCount) {
        take(e.id, candidate);
        break;
      }
    }
  }

  return assigned;
}

export interface RosterResult {
  agyAvailable: boolean;
  totalConversations: number;
  agents: RealAgentProfileDto[];
  regionLabels: Record<RuneterraRegionId, string>;
  error?: string;
}

const ROSTER_CACHE_TTL_MS = 3000;
const rosterCacheByDb = new Map<string, { expiresAt: number; data: RosterResult }>();
const rosterInflightByDb = new Map<string, Promise<RosterResult>>();

export function invalidateRosterCache(dbPath?: string): void {
  if (dbPath) {
    rosterCacheByDb.delete(dbPath);
    rosterInflightByDb.delete(dbPath);
  } else {
    rosterCacheByDb.clear();
    rosterInflightByDb.clear();
  }
}

export async function buildRealAgentRoster(
  db: VirtualOfficeDb,
  envFilePath?: string,
  options?: { force?: boolean },
): Promise<RosterResult> {
  const key = db.dbPath;
  const now = Date.now();
  if (!options?.force) {
    const cached = rosterCacheByDb.get(key);
    if (cached && now < cached.expiresAt) {
      return cached.data;
    }
    const inflight = rosterInflightByDb.get(key);
    if (inflight) {
      return inflight;
    }
  }

  const task = buildRealAgentRosterUncached(db, envFilePath)
    .then((data) => {
      rosterCacheByDb.set(key, { expiresAt: Date.now() + ROSTER_CACHE_TTL_MS, data });
      return data;
    })
    .finally(() => {
      rosterInflightByDb.delete(key);
    });
  rosterInflightByDb.set(key, task);
  return task;
}

async function buildRealAgentRosterUncached(
  db: VirtualOfficeDb,
  envFilePath?: string,
): Promise<RosterResult> {
  db.village.seedDefaultsIfEmpty();
  const rawRegionMap = envFilePath
    ? readEnvState(envFilePath).values['VIRTUAL_OFFICE_REGION_MAP']
    : process.env.VIRTUAL_OFFICE_REGION_MAP;
  const customRegionMap = parseRegionMapOverride(rawRegionMap);
  const [agyRes, opencodeSessions] = await Promise.all([
    listRealAgyConversations(0),
    listRunningOpencodeSandboxes(),
  ]);
  const existing = db.village.listAgents();
  const existingMap = new Map(existing.map((a) => [a.id, a]));

  const regionSlotCounts = new Map<string, number>();

  interface PendingSessionDraft {
    id: string;
    kind: 'agy' | 'opencode';
    aiRole: string;
    serviceName: string;
    region: RuneterraRegionSlot;
    status: VillageAgentStatus;
    currentTicket: string;
    homeX: number;
    homeY: number;
    posX: number;
    posY: number;
    conversationId: string;
    workspaceDir?: string;
    sandboxName?: string;
    modified?: string;
    size?: string;
    displayName: string;
    originalTitle?: string;
    savedCustomName?: string;
    savedCustomSpriteId?: LolChampionId;
    savedSpriteId?: LolChampionId;
  }

  const drafts: PendingSessionDraft[] = [];

  const computePos = (
    region: RuneterraRegionSlot,
    slotIdx: number,
    saved?: ReturnType<VirtualOfficeDb['village']['listAgents']>[number],
  ) => {
    const [dx, dy] = region.spawns[slotIdx % region.spawns.length]!;
    const ring = Math.floor(slotIdx / region.spawns.length);
    const homeX = region.cx + dx + ring * 2;
    const homeY = region.cy + dy + ring;
    const hasSavedPos = typeof saved?.posX === 'number' && typeof saved?.posY === 'number';
    const isInsideRegion =
      hasSavedPos &&
      ((saved!.posX - region.cx) / region.rx) ** 2 + ((saved!.posY - region.cy) / region.ry) ** 2 <=
        0.92;
    return {
      homeX,
      homeY,
      posX: isInsideRegion ? saved!.posX : homeX,
      posY: isInsideRegion ? saved!.posY : homeY,
    };
  };

  const extractSavedMeta = (
    saved?: ReturnType<VirtualOfficeDb['village']['listAgents']>[number],
  ) => {
    const savedCustomName =
      typeof saved?.metadata?.customName === 'string' && saved.metadata.customName.trim().length > 0
        ? saved.metadata.customName.trim()
        : undefined;
    const savedCustomSpriteId =
      typeof saved?.metadata?.customSpriteId === 'string' &&
      LOL_CHAMPION_SET.has(saved.metadata.customSpriteId)
        ? (saved.metadata.customSpriteId as LolChampionId)
        : undefined;
    const savedSpriteId =
      typeof saved?.metadata?.spriteId === 'string' && LOL_CHAMPION_SET.has(saved.metadata.spriteId)
        ? (saved.metadata.spriteId as LolChampionId)
        : undefined;
    return { savedCustomName, savedCustomSpriteId, savedSpriteId };
  };

  agyRes.conversations.forEach((conv, idx) => {
    const id = `agy:${conv.id}`;
    const saved = existingMap.get(id);
    const live = inspectAgyLiveStatus(conv.id, conv.modified, conv.size);
    const workspaceDir = resolveAgyWorkspaceDir(conv.id) ?? undefined;
    const region = resolveRegionSlot(workspaceDir, idx, customRegionMap);
    const slotIdx = regionSlotCounts.get(region.id) ?? 0;
    regionSlotCounts.set(region.id, slotIdx + 1);
    const pos = computePos(region, slotIdx, saved);
    const meta = extractSavedMeta(saved);

    drafts.push({
      id,
      kind: 'agy',
      aiRole: 'AGY Session',
      serviceName: 'agy-cli',
      region,
      status: live.status,
      currentTicket: live.currentTicket,
      ...pos,
      conversationId: conv.id,
      workspaceDir,
      modified: conv.modified,
      size: conv.size,
      displayName: meta.savedCustomName ?? conv.title,
      originalTitle: conv.title,
      ...meta,
    });
  });

  opencodeSessions.forEach((sb, idx) => {
    const id = sb.conversationId;
    const saved = existingMap.get(id);
    const region = resolveRegionSlot(
      sb.workspaceDir,
      agyRes.conversations.length + idx,
      customRegionMap,
    );
    const slotIdx = regionSlotCounts.get(region.id) ?? 0;
    regionSlotCounts.set(region.id, slotIdx + 1);
    const pos = computePos(region, slotIdx, saved);
    const meta = extractSavedMeta(saved);

    drafts.push({
      id,
      kind: 'opencode',
      aiRole: 'OpenCode Sandbox',
      serviceName: 'sbx-opencode',
      region,
      status: sb.liveStatus.status,
      currentTicket: sb.liveStatus.currentTicket,
      ...pos,
      conversationId: sb.conversationId,
      workspaceDir: sb.workspaceDir,
      sandboxName: sb.sandboxName,
      modified: sb.modified,
      displayName: meta.savedCustomName ?? sb.title ?? sb.sandboxName,
      originalTitle: sb.title,
      ...meta,
    });
  });

  const championMap = assignUniqueChampions(
    drafts.map((d) => ({
      id: d.id,
      regionChampions: d.region.champions,
      customSpriteId: d.savedCustomSpriteId,
      savedSpriteId: d.savedSpriteId,
    })),
  );

  const roster: RealAgentProfileDto[] = drafts.map((d) => {
    const activeSpriteId: LolChampionId = championMap.get(d.id) ?? d.region.champions[0] ?? 'garen';
    const championName = LOL_CHAMPION_NAMES[activeSpriteId];

    upsertAgentRow(db, {
      id: d.id,
      name: d.displayName,
      occupation: championName,
      aiRole: d.aiRole,
      zone: d.region.name,
      serviceName: d.serviceName,
      status: d.status,
      currentTicket: d.currentTicket,
      homeX: d.homeX,
      homeY: d.homeY,
      posX: d.posX,
      posY: d.posY,
      metadata: {
        kind: d.kind,
        regionId: d.region.id,
        spriteId: activeSpriteId,
        conversationId: d.conversationId,
        workspaceDir: d.workspaceDir,
        ...(d.sandboxName ? { sandboxName: d.sandboxName } : {}),
        modified: d.modified,
        ...(d.size ? { size: d.size } : {}),
        originalTitle: d.originalTitle,
        ...(d.savedCustomName ? { customName: d.savedCustomName } : {}),
        ...(d.savedCustomSpriteId ? { customSpriteId: d.savedCustomSpriteId } : {}),
      },
    });

    return {
      id: d.id,
      kind: d.kind,
      name: d.displayName,
      occupation: championName,
      aiRole: d.aiRole,
      zone: d.region.name,
      regionId: d.region.id,
      serviceName: d.serviceName,
      spriteId: activeSpriteId,
      status: d.status,
      currentTicket: d.currentTicket,
      homeX: d.homeX,
      homeY: d.homeY,
      posX: d.posX,
      posY: d.posY,
      conversationId: d.conversationId,
      workspaceDir: d.workspaceDir,
      ...(d.sandboxName ? { sandboxName: d.sandboxName } : {}),
      modified: d.modified,
      ...(d.size ? { size: d.size } : {}),
      customName: d.savedCustomName,
      originalTitle: d.originalTitle,
    };
  });

  const statusRank: Record<VillageAgentStatus, number> = {
    working: 0,
    input: 1,
    alert: 2,
    setup: 3,
    idle: 4,
  };
  roster.sort((a, b) => {
    const diff = statusRank[a.status] - statusRank[b.status];
    if (diff !== 0) return diff;
    return (b.modified ?? '').localeCompare(a.modified ?? '');
  });

  const regionLabels = {} as Record<RuneterraRegionId, string>;
  for (const slot of RUNETERRA_REGION_SLOTS) {
    const override = customRegionMap[slot.id]?.[0];
    if (override) {
      regionLabels[slot.id] = override;
      continue;
    }
    const counts = new Map<string, number>();
    for (const a of roster) {
      if (a.regionId !== slot.id || !a.workspaceDir) continue;
      const leaf = a.workspaceDir.split(/[\\/]/).filter(Boolean).pop();
      if (!leaf) continue;
      counts.set(leaf, (counts.get(leaf) ?? 0) + 1);
    }
    let bestLeaf: string | null = null;
    let bestCount = 0;
    for (const [leaf, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestLeaf = leaf;
        bestCount = cnt;
      }
    }
    regionLabels[slot.id] = bestLeaf ?? slot.repo;
  }

  return {
    agyAvailable: agyRes.available,
    totalConversations: agyRes.totalCount + opencodeSessions.length,
    agents: roster,
    regionLabels,
    error: agyRes.error,
  };
}

function upsertAgentRow(
  db: VirtualOfficeDb,
  row: {
    id: string;
    name: string;
    occupation: string;
    aiRole: string;
    zone: string;
    serviceName: string;
    status: VillageAgentStatus;
    currentTicket: string;
    homeX: number;
    homeY: number;
    posX: number;
    posY: number;
    metadata: Record<string, unknown>;
  },
): void {
  const now = new Date().toISOString();
  db.sqlite
    .prepare(
      `INSERT INTO agent_profiles (
        id, name, occupation, ai_role, zone, service_name, status,
        current_ticket, home_x, home_y, pos_x, pos_y, metadata_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        occupation = excluded.occupation,
        ai_role = excluded.ai_role,
        zone = excluded.zone,
        service_name = excluded.service_name,
        status = excluded.status,
        current_ticket = excluded.current_ticket,
        home_x = excluded.home_x,
        home_y = excluded.home_y,
        pos_x = excluded.pos_x,
        pos_y = excluded.pos_y,
        metadata_json = excluded.metadata_json,
        updated_at = excluded.updated_at`,
    )
    .run(
      row.id,
      row.name,
      row.occupation,
      row.aiRole,
      row.zone,
      row.serviceName,
      row.status,
      row.currentTicket,
      row.homeX,
      row.homeY,
      row.posX,
      row.posY,
      JSON.stringify(row.metadata),
      now,
    );
}

export async function runRealAgyPrompt(options: {
  prompt: string;
  conversationId?: string;
  cwd?: string;
  timeoutMs?: number;
}): Promise<{
  ok: boolean;
  reply: string;
  engine: 'agy';
  resumed: boolean;
  durationMs: number;
  error?: string;
}> {
  const started = Date.now();
  const cwd = options.cwd ?? findWorkspaceRoot();
  const timeoutMs = options.timeoutMs ?? 90000;

  const execAgy = async (convId?: string) => {
    const args = ['--output-format', 'text', '--print-timeout', '85s'];
    if (convId) {
      args.push('--resume', convId);
    }
    args.push('--print', options.prompt);

    const { stdout, stderr } = await execFileAsync(resolveAgyBin(), args, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    return {
      reply: stdout.trim(),
      stderr: stderr.trim(),
    };
  };

  try {
    const res = await execAgy(options.conversationId);
    if (res.reply) {
      return {
        ok: true,
        reply: res.reply,
        engine: 'agy',
        resumed: Boolean(options.conversationId),
        durationMs: Date.now() - started,
      };
    }
    throw new Error(res.stderr || 'AGY returned an empty response');
  } catch (err) {
    // If resuming an active/locked AGY session fails, retry as a fresh AGY print turn
    if (options.conversationId) {
      try {
        const fresh = await execAgy(undefined);
        if (fresh.reply) {
          return {
            ok: true,
            reply: fresh.reply,
            engine: 'agy',
            resumed: false,
            durationMs: Date.now() - started,
          };
        }
      } catch {
        // Fall through to error return below
      }
    }
    return {
      ok: false,
      reply: '',
      engine: 'agy',
      resumed: false,
      durationMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface AgyToolCallItem {
  name: string;
  summary: string;
  args: Record<string, string>;
  output?: string;
  status: 'DONE' | 'RUNNING' | 'ERROR';
  outputStepIndex?: number;
}

export interface AgyChecklistStep {
  title: string;
  status: 'pending' | 'in_progress' | 'done' | 'skipped' | 'failed';
}

export interface AgyTranscriptEntry {
  id: string;
  stepIndex: number;
  kind: 'user' | 'assistant' | 'system' | 'checkpoint' | 'error';
  createdAt: string;
  content: string;
  thinking?: string;
  model?: string;
  inputTokens?: number;
  cacheReadTokens?: number;
  outputTokens?: number;
  status?: string;
  toolCalls?: AgyToolCallItem[];
  checklist?: AgyChecklistStep[];
  systemLabel?: string;
}

export interface AgyTranscriptResponse {
  conversationId: string;
  exists: boolean;
  mtimeMs: number;
  totalSteps: number;
  totalEntries: number;
  hasMore: boolean;
  isRunning: boolean;
  latestModel: string | null;
  totalInputTokens: number;
  totalOutputTokens: number;
  latestChecklist: AgyChecklistStep[];
  entries: AgyTranscriptEntry[];
  workspaceDir?: string;
  liveStatus?: {
    status: VillageAgentStatus;
    currentTicket: string;
    isRunning: boolean;
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function unwrapJsonArg(val: unknown): string {
  if (typeof val !== 'string') {
    if (val === null || val === undefined) return '';
    return JSON.stringify(val);
  }
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('{') && trimmed.endsWith('}'))
  ) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === 'string') return parsed;
      return JSON.stringify(parsed, null, 2);
    } catch {
      return val;
    }
  }
  return val;
}

function extractUserPrompt(raw: string): string {
  const reqMatch = raw.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
  if (reqMatch && reqMatch[1]) {
    return reqMatch[1].trim();
  }
  return raw
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, '')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, '')
    .replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, '')
    .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/gi, '')
    .trim();
}

function stripToolResultHeader(raw: string): string {
  const cleaned = raw
    .replace(/^Created At:[^\n]*\n?/i, '')
    .replace(/^Completed At:[^\n]*\n?/i, '')
    .trim();
  if (cleaned.length > 4000) {
    return `${cleaned.slice(0, 4000)}\n\n... [truncated, ${cleaned.length.toLocaleString('en-US')} chars total]`;
  }
  return cleaned;
}

function parseChecklistSteps(rawSteps: string | undefined): AgyChecklistStep[] {
  if (!rawSteps) return [];
  try {
    const parsed = JSON.parse(rawSteps) as unknown;
    if (!Array.isArray(parsed)) return [];
    const validStatuses = new Set(['pending', 'in_progress', 'done', 'skipped', 'failed']);
    return parsed
      .filter(
        (item): item is { title: string; status: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as { title?: unknown }).title === 'string',
      )
      .map((item) => ({
        title: item.title,
        status: (validStatuses.has(item.status)
          ? item.status
          : 'pending') as AgyChecklistStep['status'],
      }));
  } catch {
    return [];
  }
}

function summarizeToolCall(name: string, args: Record<string, string>): string {
  const baseName = (p: string) => {
    const parts = p.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] ?? p;
  };
  if (name === 'read_file') {
    const file = args.Path ? baseName(args.Path) : 'file';
    if (args.StartLine && args.EndLine) {
      return `${file} L${args.StartLine}-${args.EndLine}`;
    }
    return file;
  }
  if (name === 'edit_file' || name === 'write_file') {
    return args.Path ? baseName(args.Path) : name;
  }
  if (name === 'run_command') {
    if (args.toolSummary) return args.toolSummary;
    const cmd = (args.CommandLine ?? '').replace(/\s+/g, ' ').trim();
    return cmd.length > 72 ? `${cmd.slice(0, 72)}...` : cmd || 'Run command';
  }
  if (name === 'search_web') {
    return args.query || 'Search web';
  }
  if (name === 'update_steps') {
    const steps = parseChecklistSteps(args.steps);
    return steps.length > 0 ? `${steps.length} steps` : 'Update checklist';
  }
  if (name === 'exit_plan_mode') {
    return 'Hand off plan';
  }
  if (name === 'enter_plan_mode') {
    return args.reason ? args.reason.slice(0, 72) : 'Return to plan mode';
  }
  if (name === 'manage_task') {
    return `${args.Action ?? 'manage'} ${args.TaskId ?? ''}`.trim();
  }
  const firstVal = Object.values(args)[0] ?? '';
  return firstVal.length > 64 ? `${firstVal.slice(0, 64)}...` : firstVal || name;
}

function classifySystemLabel(content: string): string {
  if (/Task id "[^"]+" finished/i.test(content)) {
    return 'Background task finished';
  }
  if (/Plan mode is off/i.test(content)) {
    return 'Plan mode off (executing)';
  }
  if (/Plan mode is on/i.test(content)) {
    return 'Plan mode on';
  }
  if (/\[plan review due\]/i.test(content)) {
    return 'Plan review checkpoint';
  }
  return 'System notification';
}

interface RawTranscriptStep {
  step_index?: number;
  source?: string;
  type?: string;
  status?: string;
  created_at?: string;
  content?: string;
  thinking?: string;
  model?: string;
  input_tokens?: number;
  cache_read_tokens?: number;
  output_tokens?: number;
  tool_calls?: Array<{
    name?: string;
    args?: Record<string, unknown>;
  }>;
}

export function readAgyTranscript(
  conversationId: string,
  options?: { limit?: number },
): AgyTranscriptResponse {
  const limit = options?.limit ?? 80;
  if (!UUID_RE.test(conversationId)) {
    return {
      conversationId,
      exists: false,
      mtimeMs: 0,
      totalSteps: 0,
      totalEntries: 0,
      hasMore: false,
      isRunning: false,
      latestModel: null,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      latestChecklist: [],
      entries: [],
    };
  }

  const transcriptPath = path.join(
    os.homedir(),
    '.gemini',
    'antigravity-cli',
    'brain',
    conversationId,
    '.system_generated',
    'logs',
    'transcript.jsonl',
  );

  if (!fs.existsSync(transcriptPath)) {
    return {
      conversationId,
      exists: false,
      mtimeMs: 0,
      totalSteps: 0,
      totalEntries: 0,
      hasMore: false,
      isRunning: false,
      latestModel: null,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      latestChecklist: [],
      entries: [],
    };
  }

  const stat = fs.statSync(transcriptPath);
  const rawText = fs.readFileSync(transcriptPath, 'utf8');
  const lines = rawText.split(/\r?\n/);

  const rawSteps: RawTranscriptStep[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      rawSteps.push(JSON.parse(trimmed) as RawTranscriptStep);
    } catch {
      // Skip malformed line
    }
  }

  const allEntries: AgyTranscriptEntry[] = [];
  let latestModel: string | null = null;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let latestChecklist: AgyChecklistStep[] = [];

  for (let i = 0; i < rawSteps.length; i += 1) {
    const step = rawSteps[i]!;
    const stepIndex = typeof step.step_index === 'number' ? step.step_index : i;
    const source = (step.source ?? '').toUpperCase();
    const type = (step.type ?? '').toUpperCase();
    const status = (step.status ?? 'DONE').toUpperCase();
    const createdAt = step.created_at ?? '';

    if (step.model) {
      latestModel = step.model;
    }
    if (typeof step.input_tokens === 'number') {
      totalInputTokens += step.input_tokens;
    }
    if (typeof step.output_tokens === 'number') {
      totalOutputTokens += step.output_tokens;
    }

    if (source === 'USER_EXPLICIT' || type === 'USER_INPUT') {
      const prompt = extractUserPrompt(step.content ?? '');
      if (!prompt) continue;
      allEntries.push({
        id: `step-${stepIndex}`,
        stepIndex,
        kind: 'user',
        createdAt,
        content: prompt,
        status,
      });
      continue;
    }

    if (type === 'CHECKPOINT') {
      allEntries.push({
        id: `step-${stepIndex}`,
        stepIndex,
        kind: 'checkpoint',
        createdAt,
        content: (step.content ?? 'Context compacted').trim(),
        status,
        systemLabel: 'Context checkpoint',
      });
      continue;
    }

    if (source === 'SYSTEM' && type === 'ERROR_MESSAGE') {
      allEntries.push({
        id: `step-${stepIndex}`,
        stepIndex,
        kind: 'error',
        createdAt,
        content: (step.content ?? 'System error').trim(),
        status,
      });
      continue;
    }

    if (source === 'SYSTEM' && type === 'SYSTEM_MESSAGE') {
      const text = (step.content ?? '').trim();
      allEntries.push({
        id: `step-${stepIndex}`,
        stepIndex,
        kind: 'system',
        createdAt,
        content: text,
        status,
        systemLabel: classifySystemLabel(text),
      });
      continue;
    }

    if (source === 'MODEL' && type === 'PLANNER_RESPONSE') {
      const calls = Array.isArray(step.tool_calls) ? step.tool_calls : [];
      const pairedTools: AgyToolCallItem[] = [];
      let entryChecklist: AgyChecklistStep[] | undefined;

      // Pair tool_calls with the immediately following MODEL|GENERIC result steps
      let resultCursor = i + 1;
      for (const tc of calls) {
        const toolName = tc.name ?? 'tool';
        const args: Record<string, string> = {};
        if (tc.args && typeof tc.args === 'object') {
          for (const [k, v] of Object.entries(tc.args)) {
            args[k] = unwrapJsonArg(v);
          }
        }
        if (toolName === 'update_steps' && args.steps) {
          const parsedSteps = parseChecklistSteps(args.steps);
          if (parsedSteps.length > 0) {
            latestChecklist = parsedSteps;
            entryChecklist = parsedSteps;
          }
        }

        let toolOutput: string | undefined;
        let toolStatus: AgyToolCallItem['status'] = status === 'ERROR' ? 'ERROR' : 'DONE';
        let outputStepIndex: number | undefined;

        const candidate = rawSteps[resultCursor];
        if (
          candidate &&
          (candidate.source ?? '').toUpperCase() === 'MODEL' &&
          (candidate.type ?? '').toUpperCase() === 'GENERIC'
        ) {
          toolOutput = stripToolResultHeader(candidate.content ?? '');
          const candStatus = (candidate.status ?? 'DONE').toUpperCase();
          toolStatus =
            candStatus === 'RUNNING' ? 'RUNNING' : candStatus === 'ERROR' ? 'ERROR' : 'DONE';
          outputStepIndex =
            typeof candidate.step_index === 'number' ? candidate.step_index : resultCursor;
          resultCursor += 1;
        }

        pairedTools.push({
          name: toolName,
          summary: summarizeToolCall(toolName, args),
          args,
          output: toolOutput,
          status: toolStatus,
          outputStepIndex,
        });
      }

      // Advance outer loop past the consumed GENERIC result steps
      if (resultCursor > i + 1) {
        i = resultCursor - 1;
      }

      allEntries.push({
        id: `step-${stepIndex}`,
        stepIndex,
        kind: 'assistant',
        createdAt,
        content: (step.content ?? '').trim(),
        thinking: step.thinking?.trim() || undefined,
        model: step.model,
        inputTokens: step.input_tokens,
        cacheReadTokens: step.cache_read_tokens,
        outputTokens: step.output_tokens,
        status,
        toolCalls: pairedTools.length > 0 ? pairedTools : undefined,
        checklist: entryChecklist,
      });
      continue;
    }

    // Standalone MODEL | GENERIC (e.g. an unpaired tool output or late background update)
    if (source === 'MODEL' && type === 'GENERIC') {
      const cleaned = stripToolResultHeader(step.content ?? '');
      if (!cleaned) continue;
      allEntries.push({
        id: `step-${stepIndex}`,
        stepIndex,
        kind: status === 'ERROR' ? 'error' : 'system',
        createdAt,
        content: cleaned,
        status,
        systemLabel: status === 'RUNNING' ? 'Tool running' : 'Tool output',
      });
    }
  }

  const lastStep = rawSteps[rawSteps.length - 1];
  const ageSec = (Date.now() - stat.mtimeMs) / 1000;
  const isRunning = isStepActivelyRunning(lastStep, ageSec);

  const slicedEntries =
    limit > 0 && allEntries.length > limit
      ? allEntries.slice(allEntries.length - limit)
      : allEntries;

  return {
    conversationId,
    exists: true,
    mtimeMs: stat.mtimeMs,
    totalSteps: rawSteps.length,
    totalEntries: allEntries.length,
    hasMore: allEntries.length > slicedEntries.length,
    isRunning,
    latestModel,
    totalInputTokens,
    totalOutputTokens,
    latestChecklist,
    entries: slicedEntries,
    workspaceDir: resolveAgyWorkspaceDir(conversationId) ?? undefined,
  };
}

function isStepActivelyRunning(lastStep: RawTranscriptStep | undefined, ageSec: number): boolean {
  if (!lastStep) return false;
  const status = (lastStep.status ?? '').toUpperCase();
  if (status === 'RUNNING') return true;
  if (ageSec >= 300) return false;
  const source = (lastStep.source ?? '').toUpperCase();
  const type = (lastStep.type ?? '').toUpperCase();
  if (source === 'USER_EXPLICIT' || type === 'USER_INPUT') return true;
  if (source === 'SYSTEM' && type === 'SYSTEM_MESSAGE') return true;
  if (source === 'MODEL' && type === 'GENERIC') return true;
  if (
    source === 'MODEL' &&
    type === 'PLANNER_RESPONSE' &&
    Array.isArray(lastStep.tool_calls) &&
    lastStep.tool_calls.length > 0 &&
    !lastStep.tool_calls.some((tc) => tc.name === 'ask_question')
  ) {
    return true;
  }
  return false;
}

export function inspectAgyLiveStatus(
  conversationId: string,
  fallbackModified = '',
  fallbackSize = '',
): {
  status: VillageAgentStatus;
  currentTicket: string;
  isRunning: boolean;
} {
  const defaultIdle = {
    status: 'idle' as VillageAgentStatus,
    currentTicket: `Active · ${fallbackModified} · ${fallbackSize}`,
    isRunning: false,
  };

  if (!UUID_RE.test(conversationId)) {
    return defaultIdle;
  }

  const transcriptPath = path.join(
    os.homedir(),
    '.gemini',
    'antigravity-cli',
    'brain',
    conversationId,
    '.system_generated',
    'logs',
    'transcript.jsonl',
  );

  if (!fs.existsSync(transcriptPath)) {
    return defaultIdle;
  }

  try {
    const stat = fs.statSync(transcriptPath);
    const tailBytes = Math.min(48 * 1024, stat.size);
    const startOffset = Math.max(0, stat.size - tailBytes);
    const buf = Buffer.alloc(tailBytes);
    const fd = fs.openSync(transcriptPath, 'r');
    try {
      fs.readSync(fd, buf, 0, tailBytes, startOffset);
    } finally {
      fs.closeSync(fd);
    }

    let text = buf.toString('utf8');
    if (startOffset > 0) {
      const firstNl = text.indexOf('\n');
      text = firstNl >= 0 ? text.slice(firstNl + 1) : '';
    }

    const tailSteps: RawTranscriptStep[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        tailSteps.push(JSON.parse(trimmed) as RawTranscriptStep);
      } catch {
        // Ignore partial line
      }
    }

    if (tailSteps.length === 0) {
      return defaultIdle;
    }

    const ageSec = (Date.now() - stat.mtimeMs) / 1000;
    const last = tailSteps[tailSteps.length - 1]!;
    const lastSource = (last.source ?? '').toUpperCase();
    const lastType = (last.type ?? '').toUpperCase();
    const lastStatus = (last.status ?? 'DONE').toUpperCase();

    if (lastStatus === 'ERROR' || lastType === 'ERROR_MESSAGE') {
      return {
        status: 'alert',
        currentTicket: `Error in step #${last.step_index ?? '?'} · ${fallbackModified}`,
        isRunning: false,
      };
    }

    // Track latest checklist in_progress step & latest tool call summary
    let inProgressStepTitle = '';
    let latestToolLabel = '';
    for (const st of tailSteps) {
      if (Array.isArray(st.tool_calls)) {
        for (const tc of st.tool_calls) {
          const name = tc.name ?? '';
          const args: Record<string, string> = {};
          if (tc.args && typeof tc.args === 'object') {
            for (const [k, v] of Object.entries(tc.args)) {
              args[k] = unwrapJsonArg(v);
            }
          }
          if (name === 'update_steps' && args.steps) {
            const parsed = parseChecklistSteps(args.steps);
            const activeItem = parsed.find((s) => s.status === 'in_progress');
            inProgressStepTitle = activeItem?.title ?? '';
          } else if (name) {
            latestToolLabel = `${name}: ${summarizeToolCall(name, args)}`;
          }
        }
      }
    }

    // Ask Question: ask_question tool or completed reply ending in a question/prompt
    const askedViaTool =
      lastSource === 'MODEL' &&
      lastType === 'PLANNER_RESPONSE' &&
      Array.isArray(last.tool_calls) &&
      last.tool_calls.some((tc) => tc.name === 'ask_question');

    const lastContent = (last.content ?? '').trim();
    const lastLine =
      lastContent
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .pop() ?? '';
    const askedInProse =
      lastSource === 'MODEL' &&
      lastType === 'PLANNER_RESPONSE' &&
      (!last.tool_calls || last.tool_calls.length === 0) &&
      (/\?$/.test(lastLine) ||
        /which one|please reply|would you like|do you want|approve|confirm|let me know/i.test(
          lastLine,
        ));

    if (askedViaTool || askedInProse) {
      const cleanQuestion = lastLine.replace(/[*_`>#]/g, '').trim();
      return {
        status: 'input',
        currentTicket: cleanQuestion
          ? `Ask: ${cleanQuestion.slice(0, 72)}`
          : `Waiting for your reply · ${fallbackModified}`,
        isRunning: false,
      };
    }

    const activelyRunning =
      isStepActivelyRunning(last, ageSec) || (Boolean(inProgressStepTitle) && ageSec < 120);

    if (activelyRunning) {
      const ticket = inProgressStepTitle
        ? `Working: ${inProgressStepTitle}`
        : latestToolLabel
          ? `Running ${latestToolLabel}`
          : 'Working on task...';
      return {
        status: 'working',
        currentTicket: ticket,
        isRunning: true,
      };
    }

    return defaultIdle;
  } catch {
    return defaultIdle;
  }
}

export function resolveAgyWorkspaceDir(conversationId: string): string | null {
  if (!UUID_RE.test(conversationId)) return null;
  const cacheDir = path.join(os.homedir(), '.gemini', 'antigravity-cli', 'cache');

  // 1. Check last_conversations.json (dirPath -> conversationId)
  try {
    const lastPath = path.join(cacheDir, 'last_conversations.json');
    if (fs.existsSync(lastPath)) {
      const raw = JSON.parse(fs.readFileSync(lastPath, 'utf8')) as Record<string, unknown>;
      for (const [dirPath, cid] of Object.entries(raw)) {
        if (
          typeof cid === 'string' &&
          cid.toLowerCase() === conversationId.toLowerCase() &&
          fs.existsSync(dirPath)
        ) {
          return dirPath;
        }
      }
    }
  } catch {
    // Fall through to conversation_metadata.json
  }

  // 2. Fallback: conversation_metadata.json summary.WorkspaceURIs[0]
  try {
    const metaPath = path.join(cacheDir, 'conversation_metadata.json');
    if (fs.existsSync(metaPath)) {
      const raw = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as {
        conversations?: Record<string, { summary?: { WorkspaceURIs?: string[] } }>;
      };
      const entry = raw.conversations?.[conversationId];
      const uri = entry?.summary?.WorkspaceURIs?.[0];
      if (typeof uri === 'string' && uri.startsWith('file:///')) {
        let fsPath = decodeURIComponent(uri.slice('file:///'.length));
        if (process.platform === 'win32') {
          fsPath = fsPath.replace(/\//g, '\\');
        } else if (!fsPath.startsWith('/')) {
          fsPath = `/${fsPath}`;
        }
        if (fs.existsSync(fsPath)) {
          return fsPath;
        }
      }
    }
  } catch {
    // Ignore parse errors
  }

  return null;
}

export interface AgyActiveTurnState {
  runId: string;
  conversationId: string;
  prompt: string;
  workspaceDir: string;
  startedAt: string;
  running: boolean;
  error: string | null;
  exitCode: number | null;
}

interface ActiveTurnEntry {
  state: AgyActiveTurnState;
  child: ChildProcess;
}

const activeTurns = new Map<string, ActiveTurnEntry>();
const turnListeners = new Map<string, Set<(turn: AgyActiveTurnState) => void>>();

function emitTurnState(conversationId: string, state: AgyActiveTurnState): void {
  const listeners = turnListeners.get(conversationId);
  if (!listeners) return;
  for (const fn of listeners) {
    try {
      fn(state);
    } catch {
      // Ignore listener errors
    }
  }
}

export function getActiveAgyTurn(conversationId: string): AgyActiveTurnState | null {
  return activeTurns.get(conversationId)?.state ?? null;
}

export function subscribeAgyTurnEvents(
  conversationId: string,
  listener: (turn: AgyActiveTurnState) => void,
): () => void {
  let set = turnListeners.get(conversationId);
  if (!set) {
    set = new Set();
    turnListeners.set(conversationId, set);
  }
  set.add(listener);
  return () => {
    const cur = turnListeners.get(conversationId);
    if (!cur) return;
    cur.delete(listener);
    if (cur.size === 0) {
      turnListeners.delete(conversationId);
    }
  };
}

export function startAgyConversationTurn(options: {
  conversationId: string;
  prompt: string;
  fallbackCwd: string;
}): { ok: boolean; conflict?: boolean; turn?: AgyActiveTurnState; error?: string } {
  const { conversationId, prompt, fallbackCwd } = options;
  if (!UUID_RE.test(conversationId)) {
    return { ok: false, error: 'Invalid conversation ID' };
  }
  const existing = activeTurns.get(conversationId);
  if (existing && existing.state.running) {
    return {
      ok: false,
      conflict: true,
      turn: existing.state,
      error: 'A prompt turn is already running in this session.',
    };
  }

  const workspaceDir = resolveAgyWorkspaceDir(conversationId) ?? fallbackCwd;
  const args = [
    '--conversation',
    conversationId,
    '--output-format',
    'stream-json',
    '--print-timeout',
    '0',
    '--print',
    prompt,
  ];

  const child = spawn(resolveAgyBin(), args, {
    cwd: workspaceDir,
    windowsHide: true,
  });

  const state: AgyActiveTurnState = {
    runId: randomUUID(),
    conversationId,
    prompt,
    workspaceDir,
    startedAt: new Date().toISOString(),
    running: true,
    error: null,
    exitCode: null,
  };

  activeTurns.set(conversationId, { state, child });
  emitTurnState(conversationId, { ...state });

  let stderrBuf = '';
  let stdoutErrBuf = '';

  child.stderr?.on('data', (chunk: Buffer) => {
    stderrBuf = (stderrBuf + chunk.toString('utf8')).slice(-2000);
  });

  child.stdout?.on('data', (chunk: Buffer) => {
    const text = chunk.toString('utf8');
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed) as {
          type?: string;
          is_error?: boolean;
          error?: string;
          message?: string;
        };
        if (obj.is_error || obj.type === 'error') {
          stdoutErrBuf = obj.error || obj.message || trimmed;
        }
      } catch {
        // Ignore non-JSON lines
      }
    }
  });

  child.on('error', (err) => {
    const cur = activeTurns.get(conversationId);
    if (!cur || cur.state.runId !== state.runId) return;
    cur.state.running = false;
    cur.state.error = err.message;
    cur.state.exitCode = -1;
    emitTurnState(conversationId, { ...cur.state });
  });

  child.on('close', (code) => {
    const cur = activeTurns.get(conversationId);
    if (!cur || cur.state.runId !== state.runId) return;
    cur.state.running = false;
    cur.state.exitCode = code;
    if (code !== 0 && code !== null && !cur.state.error) {
      cur.state.error = stdoutErrBuf.trim() || stderrBuf.trim() || `AGY exited with code ${code}`;
    }
    emitTurnState(conversationId, { ...cur.state });
  });

  return { ok: true, turn: { ...state } };
}

export function cancelAgyConversationTurn(conversationId: string): boolean {
  const entry = activeTurns.get(conversationId);
  if (!entry || !entry.state.running) return false;
  entry.state.running = false;
  entry.state.error = 'Cancelled by user';
  try {
    entry.child.kill();
  } catch {
    // Ignore kill errors
  }
  emitTurnState(conversationId, { ...entry.state });
  return true;
}

export function watchAgyTranscript(conversationId: string, onChange: () => void): () => void {
  if (!UUID_RE.test(conversationId)) {
    return () => {};
  }
  const logsDir = path.join(
    os.homedir(),
    '.gemini',
    'antigravity-cli',
    'brain',
    conversationId,
    '.system_generated',
    'logs',
  );
  const transcriptPath = path.join(logsDir, 'transcript.jsonl');

  let disposed = false;
  let debounceTimer: NodeJS.Timeout | null = null;
  let lastSig = '';

  const readSig = () => {
    try {
      const st = fs.statSync(transcriptPath);
      return `${st.mtimeMs}:${st.size}`;
    } catch {
      return 'missing';
    }
  };
  lastSig = readSig();

  const trigger = () => {
    if (disposed) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (disposed) return;
      const sig = readSig();
      if (sig !== lastSig) {
        lastSig = sig;
        onChange();
      }
    }, 60);
  };

  let watcher: fs.FSWatcher | null = null;
  try {
    if (fs.existsSync(logsDir)) {
      watcher = fs.watch(logsDir, (_eventType, filename) => {
        if (!filename || filename === 'transcript.jsonl') {
          trigger();
        }
      });
      watcher.on('error', () => {
        // Fallback to stat poll below
      });
    }
  } catch {
    // Fallback to stat poll below
  }

  const statTimer = setInterval(() => {
    if (disposed) return;
    const sig = readSig();
    if (sig !== lastSig) {
      lastSig = sig;
      onChange();
    }
  }, 700);

  return () => {
    if (disposed) return;
    disposed = true;
    if (debounceTimer) clearTimeout(debounceTimer);
    clearInterval(statTimer);
    try {
      watcher?.close();
    } catch {
      // Ignore close errors
    }
  };
}
