import {
  type LolChampionId,
  RUNETERRA_REGION_SLOTS,
  type RuneterraRegionId,
  type RuneterraRegionSlot,
} from '@virtual-office/shared-types';
import { create } from 'zustand';

export type { LolChampionId, RuneterraRegionId };

export type HqView = 'office' | 'settings';
export type ToastTone = 'success' | 'info' | 'warning' | 'danger';
export type VillageSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export type VillageStatus = 'working' | 'idle' | 'input' | 'setup' | 'alert';

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

export interface EnvGroupDto {
  id: string;
  title: string;
  phase: 1 | 2 | 3;
  description: string;
}

export interface EnvFieldDto {
  key: string;
  group: string;
  phase: 1 | 2 | 3;
  label: string;
  description: string;
  howToGet: string;
  defaultValue: string;
  placeholder: string;
  secret?: boolean;
  required?: boolean;
  generatable?: boolean;
  options?: string[];
}

export interface EnvStateDto {
  envFilePath: string;
  workspaceRoot: string;
  exists: boolean;
  groups: EnvGroupDto[];
  fields: EnvFieldDto[];
  values: Record<string, string>;
  customKeys: string[];
}

export interface WorkspaceGitStatusDto {
  branch: string;
  dirtyCount: number;
  ahead: number;
  behind: number;
}

export interface WorkspaceGitDiffDto {
  workspaceDir: string;
  branch: string;
  dirtyFiles: Array<{ status: string; path: string }>;
  diffStat: string;
  diff: string;
  truncated: boolean;
}

export interface RuneterraRegionDef extends RuneterraRegionSlot {
  landmark: string;
  subtitle: string;
  accent: string;
  accent2: string;
  grassA: string;
  grassB: string;
  shore: string;
  road: string;
  roadDark: string;
  treeDk: string;
  treeMid: string;
  treeHi: string;
  particle: string;
  monsterKind: 0 | 1 | 2 | 3;
  view: HqView | null;
}

const REGION_VISUALS: Record<
  RuneterraRegionId,
  Omit<RuneterraRegionDef, keyof RuneterraRegionSlot>
> = {
  demacia: {
    landmark: 'BLUE NEXUS',
    subtitle: 'Blue Side Citadel & Fountain · Garen, Fiora',
    accent: '#38bdf8',
    accent2: '#c8aa6e',
    grassA: '#3b7352',
    grassB: '#2f5f42',
    shore: '#c8aa6e',
    road: '#d4d0c5',
    roadDark: '#8b8577',
    treeDk: '#1e4d35',
    treeMid: '#2d6a4f',
    treeHi: '#52b788',
    particle: '#56eaff',
    monsterKind: 0,
    view: null,
  },
  icathia: {
    landmark: 'BLUE SENTINEL',
    subtitle: 'Blue Jungle Arcane Altar · Jax',
    accent: '#a855f7',
    accent2: '#38bdf8',
    grassA: '#3b5e58',
    grassB: '#2d4a45',
    shore: '#a855f7',
    road: '#b29ad1',
    roadDark: '#6b4f8c',
    treeDk: '#4c1d95',
    treeMid: '#7e22ce',
    treeHi: '#d8b4fe',
    particle: '#d8b4fe',
    monsterKind: 2,
    view: 'settings',
  },
  noxus: {
    landmark: 'RED NEXUS',
    subtitle: 'Crimson Bastion & Foundry · Darius, Riven',
    accent: '#ef4444',
    accent2: '#c8aa6e',
    grassA: '#6b443e',
    grassB: '#523430',
    shore: '#a86b5e',
    road: '#9c8c84',
    roadDark: '#594a44',
    treeDk: '#7f1d1d',
    treeMid: '#dc2626',
    treeHi: '#fb923c',
    particle: '#fb923c',
    monsterKind: 1,
    view: null,
  },
  shurima: {
    landmark: 'RED BRAMBLEBACK',
    subtitle: 'Red Jungle Ember Clearing · Aatrox',
    accent: '#f59e0b',
    accent2: '#fde047',
    grassA: '#69663c',
    grassB: '#545130',
    shore: '#f7dfa0',
    road: '#cbb68a',
    roadDark: '#8a764c',
    treeDk: '#3f6212',
    treeMid: '#65a30d',
    treeHi: '#bef264',
    particle: '#fde047',
    monsterKind: 1,
    view: null,
  },
  ionia: {
    landmark: 'MID LANE',
    subtitle: 'Central Clash & River Crossing · Yasuo, Sett, Yone',
    accent: '#ec4899',
    accent2: '#0ac8b9',
    grassA: '#4f854d',
    grassB: '#3e6e3d',
    shore: '#0ac8b9',
    road: '#d6d1c4',
    roadDark: '#8f897a',
    treeDk: '#9d174d',
    treeMid: '#f472b6',
    treeHi: '#fbcfe8',
    particle: '#f9a8d4',
    monsterKind: 3,
    view: null,
  },
  shadowisles: {
    landmark: 'BARON PIT',
    subtitle: 'Upper River Void Alcove · Mordekaiser',
    accent: '#10b981',
    accent2: '#a855f7',
    grassA: '#2f524c',
    grassB: '#223d38',
    shore: '#10b981',
    road: '#5c7285',
    roadDark: '#3b4e5e',
    treeDk: '#065f46',
    treeMid: '#10b981',
    treeHi: '#6ee7b7',
    particle: '#c084fc',
    monsterKind: 2,
    view: null,
  },
};

export const RUNETERRA_REGIONS: ReadonlyArray<RuneterraRegionDef> = RUNETERRA_REGION_SLOTS.map(
  (slot) => ({
    ...slot,
    ...REGION_VISUALS[slot.id],
  }),
);

export const CHAMPION_ASSET_VERSION = 'rift-hd-v5';

export const LOL_CHAMPIONS: ReadonlyArray<{
  id: LolChampionId;
  name: string;
  regionId: RuneterraRegionId;
  region: string;
  weapon: string;
  accent: string;
}> = [
  {
    id: 'garen',
    name: 'Garen',
    regionId: 'demacia',
    region: 'Demacia',
    weapon: 'Runesteel Greatsword',
    accent: '#4156f6',
  },
  {
    id: 'yasuo',
    name: 'Yasuo',
    regionId: 'ionia',
    region: 'Ionia',
    weapon: 'Wind-Forged Katana',
    accent: '#38bdf8',
  },
  {
    id: 'fiora',
    name: 'Fiora',
    regionId: 'demacia',
    region: 'Demacia',
    weapon: 'Grand Duelist Rapier',
    accent: '#ec4899',
  },
  {
    id: 'jax',
    name: 'Jax',
    regionId: 'icathia',
    region: 'Icathia',
    weapon: 'Brass Lamppost',
    accent: '#8327fc',
  },
  {
    id: 'darius',
    name: 'Darius',
    regionId: 'noxus',
    region: 'Noxus',
    weapon: 'Serrated War Axe',
    accent: '#dc2626',
  },
  {
    id: 'aatrox',
    name: 'Aatrox',
    regionId: 'shurima',
    region: 'Shurima',
    weapon: 'Darkin Greatsword',
    accent: '#991b1b',
  },
  {
    id: 'mordekaiser',
    name: 'Mordekaiser',
    regionId: 'shadowisles',
    region: 'Shadow Isles',
    weapon: 'Nightfall Iron Mace',
    accent: '#67e97b',
  },
  {
    id: 'riven',
    name: 'Riven',
    regionId: 'noxus',
    region: 'Noxus',
    weapon: 'Runic Greatsword',
    accent: '#34d399',
  },
  {
    id: 'sett',
    name: 'Sett',
    regionId: 'ionia',
    region: 'Ionia',
    weapon: 'Brass Knuckles',
    accent: '#e9c84e',
  },
  {
    id: 'yone',
    name: 'Yone',
    regionId: 'ionia',
    region: 'Ionia',
    weapon: 'Azakana Twin Blades',
    accent: '#ea6e53',
  },
];

export interface RealAgentDto {
  id: string;
  kind: 'agy' | 'opencode' | 'service';
  name: string;
  occupation: string;
  aiRole: string;
  zone: string;
  regionId?: RuneterraRegionId;
  serviceName: string;
  spriteId: LolChampionId;
  status: VillageStatus;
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

export interface AgentChatMessageDto {
  id: string;
  agentId: string;
  sender: 'user' | 'agent' | 'system';
  content: string;
  model: string | null;
  createdAt: string;
}

export interface AgyToolCallDto {
  name: string;
  summary: string;
  args: Record<string, string>;
  output?: string;
  status: 'DONE' | 'RUNNING' | 'ERROR';
  outputStepIndex?: number;
}

export interface AgyChecklistStepDto {
  title: string;
  status: 'pending' | 'in_progress' | 'done' | 'skipped' | 'failed';
}

export interface AgyTranscriptEntryDto {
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
  toolCalls?: AgyToolCallDto[];
  checklist?: AgyChecklistStepDto[];
  systemLabel?: string;
}

export interface AgyActiveTurnDto {
  runId: string;
  conversationId: string;
  prompt: string;
  workspaceDir: string;
  startedAt: string;
  running: boolean;
  error: string | null;
  exitCode: number | null;
}

export interface AgyTranscriptDto {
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
  latestChecklist: AgyChecklistStepDto[];
  entries: AgyTranscriptEntryDto[];
  workspaceDir?: string;
  liveStatus?: {
    status: VillageStatus;
    currentTicket: string;
    isRunning: boolean;
  };
  activeTurn?: AgyActiveTurnDto | null;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

const readInitialDeckOpen = (): boolean => {
  try {
    return typeof window === 'undefined' || window.localStorage.getItem('vh-deck-open') !== 'false';
  } catch {
    return true;
  }
};

const readInitialSoundAlerts = (): boolean => {
  try {
    return (
      typeof window === 'undefined' || window.localStorage.getItem('vh-sound-alerts') !== 'false'
    );
  } catch {
    return true;
  }
};

let audioCtx: AudioContext | null = null;

function playNotificationChime(kind: 'done' | 'input' | 'alert'): void {
  if (typeof window === 'undefined') return;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const now = audioCtx.currentTime;
    const notes =
      kind === 'alert' ? [280, 220] : kind === 'input' ? [520, 680] : [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = audioCtx!.createOscillator();
      const gain = audioCtx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx!.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  } catch {
    // Ignore autoplay/audio device errors
  }
}

export interface HqState {
  activeView: HqView;
  envState: EnvStateDto | null;
  envSaving: boolean;
  realAgents: RealAgentDto[];
  gitStatuses: Record<string, WorkspaceGitStatusDto>;
  agyAvailable: boolean;
  agyTotalConversations: number;
  regionLabels: Partial<Record<RuneterraRegionId, string>>;
  selectedVillageAgentId: string | null;
  agentFocusNonce: number;
  transcriptSearchNonce: number;
  deckSidebarOpen: boolean;
  chatDrawerOpen: boolean;
  agentChatMessages: Record<string, AgentChatMessageDto[]>;
  agentChatCounts: Record<string, number>;
  agentChatSending: boolean;
  agentChatError: string | null;
  agyTranscripts: Record<string, AgyTranscriptDto>;
  agyTranscriptLoading: boolean;
  agyTranscriptLimits: Record<string, number>;
  agyActiveTurns: Record<string, AgyActiveTurnDto | null>;
  agyPendingPrompts: Record<string, { text: string; sentAtMs: number } | null>;
  agyStreamConnected: Record<string, boolean>;
  villageSeason: VillageSeason;
  tourActive: boolean;
  soundAlertsEnabled: boolean;
  autoRefresh: boolean;
  lastSyncedAt: string | null;
  toasts: ToastItem[];
  error: string | null;
  pushToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
  setActiveView: (view: HqView) => void;
  toggleAutoRefresh: () => void;
  toggleSoundAlerts: () => void;
  fetchEnv: () => Promise<void>;
  saveEnv: (values: Record<string, string>) => Promise<{
    ok: boolean;
    updatedKeys: string[];
    error?: string;
  }>;
  fetchRealAgents: () => Promise<void>;
  fetchGitStatuses: () => Promise<void>;
  fetchWorkspaceGitDiff: (workspaceDir: string) => Promise<WorkspaceGitDiffDto | null>;
  triggerTranscriptSearch: () => void;
  createNewAgySession: (prompt: string, workspaceDir?: string) => Promise<boolean>;
  openWorkspaceTool: (
    workspaceDir: string,
    tool: 'vscode' | 'terminal' | 'explorer',
  ) => Promise<void>;
  focusNextAttentionAgent: () => void;
  fetchAgyTranscript: (
    conversationId: string,
    opts?: { limit?: number; silent?: boolean },
  ) => Promise<void>;
  applyAgyTranscriptStream: (conversationId: string, payload: AgyTranscriptDto) => void;
  setAgyTurnState: (conversationId: string, turn: AgyActiveTurnDto | null) => void;
  setAgyStreamConnected: (conversationId: string, connected: boolean) => void;
  cancelAgyTurn: (conversationId: string) => Promise<void>;
  openAgentChat: (agentId: string) => Promise<void>;
  focusAgentOnMap: (agentId: string) => void;
  closeAgentChat: () => void;
  setDeckSidebarOpen: (open: boolean) => void;
  toggleDeckSidebar: () => void;
  toggleChatDrawer: () => void;
  sendVillageAgentMessage: (agentId: string, content: string) => Promise<void>;
  updateVillageAgentPos: (agentId: string, posX: number, posY: number) => Promise<void>;
  renameVillageAgent: (agentId: string, name: string) => Promise<boolean>;
  setVillageAgentSprite: (agentId: string, spriteId: LolChampionId) => Promise<boolean>;
  setTourActive: (open: boolean) => void;
}

let attentionCursor = 0;

export const useHqStore = create<HqState>((set, get) => ({
  activeView: 'office',
  envState: null,
  envSaving: false,
  realAgents: [],
  gitStatuses: {},
  agyAvailable: false,
  agyTotalConversations: 0,
  regionLabels: {},
  selectedVillageAgentId: null,
  agentFocusNonce: 0,
  transcriptSearchNonce: 0,
  deckSidebarOpen: readInitialDeckOpen(),
  chatDrawerOpen: false,
  agentChatMessages: {},
  agentChatCounts: {},
  agentChatSending: false,
  agentChatError: null,
  agyTranscripts: {},
  agyTranscriptLoading: false,
  agyTranscriptLimits: {},
  agyActiveTurns: {},
  agyPendingPrompts: {},
  agyStreamConnected: {},
  villageSeason: 'spring',
  tourActive: false,
  soundAlertsEnabled: readInitialSoundAlerts(),
  autoRefresh: true,
  lastSyncedAt: null,
  toasts: [],
  error: null,

  pushToast: (message, tone = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => get().dismissToast(id), 3600);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setActiveView: (activeView) => set({ activeView }),
  toggleAutoRefresh: () => set((s) => ({ autoRefresh: !s.autoRefresh })),

  toggleSoundAlerts: () => {
    const next = !get().soundAlertsEnabled;
    set({ soundAlertsEnabled: next });
    try {
      window.localStorage.setItem('vh-sound-alerts', String(next));
      if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => {});
      }
    } catch {
      // ignore
    }
    get().pushToast(next ? 'Alerts enabled' : 'Alerts muted', 'info');
  },

  triggerTranscriptSearch: () =>
    set((s) => ({ transcriptSearchNonce: s.transcriptSearchNonce + 1 })),

  fetchEnv: async () => {
    try {
      const data = await apiJson<EnvStateDto>('/api/env');
      set({ envState: data });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  saveEnv: async (values) => {
    set({ envSaving: true, error: null });
    try {
      const data = await apiJson<{
        ok: boolean;
        updatedKeys: string[];
        state: EnvStateDto;
      }>('/api/env', {
        method: 'POST',
        body: JSON.stringify({ values }),
      });
      set({ envSaving: false, envState: data.state });
      return { ok: true, updatedKeys: data.updatedKeys };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ envSaving: false, error: msg });
      return { ok: false, updatedKeys: [], error: msg };
    }
  },

  fetchRealAgents: async () => {
    try {
      const prevAgents = get().realAgents;
      const prevMap = new Map(prevAgents.map((a) => [a.id, a]));
      const data = await apiJson<{
        ok?: boolean;
        agyAvailable?: boolean;
        totalConversations?: number;
        agents?: RealAgentDto[];
        regionLabels?: Partial<Record<RuneterraRegionId, string>>;
        state?: { season?: VillageSeason; selectedAgentId?: string | null };
        messageCounts?: Record<string, number>;
      }>('/api/agy/agents');
      if (!data.ok || !Array.isArray(data.agents)) return;

      // Alert developer when a working agent finishes, asks for input, or errors
      if (prevAgents.length > 0) {
        const sound = get().soundAlertsEnabled;
        for (const a of data.agents) {
          const prev = prevMap.get(a.id);
          if (!prev || prev.status !== 'working') continue;
          const notifyDesktop = (title: string, body: string) => {
            if (
              sound &&
              typeof document !== 'undefined' &&
              document.hidden &&
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              try {
                const n = new Notification(title, { body });
                n.onclick = () => {
                  window.focus();
                  void get().openAgentChat(a.id);
                  n.close();
                };
              } catch {
                // ignore notification errors
              }
            }
          };
          if (a.status === 'input') {
            get().pushToast(`${a.name} needs your input`, 'warning');
            if (sound) playNotificationChime('input');
            notifyDesktop('Virtual Helpers — Input Needed', `${a.name}: ${a.currentTicket}`);
          } else if (a.status === 'alert') {
            get().pushToast(`${a.name} hit an error`, 'danger');
            if (sound) playNotificationChime('alert');
            notifyDesktop('Virtual Helpers — Error', `${a.name}: ${a.currentTicket}`);
          } else if (a.status === 'idle') {
            get().pushToast(`${a.name} finished working`, 'success');
            if (sound) playNotificationChime('done');
            notifyDesktop('Virtual Helpers — Finished', `${a.name} finished working`);
          }
        }
      }

      set((s) => ({
        realAgents: data.agents!,
        agyAvailable: Boolean(data.agyAvailable),
        agyTotalConversations: data.totalConversations ?? 0,
        regionLabels: data.regionLabels ?? s.regionLabels,
        villageSeason: data.state?.season ?? s.villageSeason,
        selectedVillageAgentId:
          s.selectedVillageAgentId ?? data.state?.selectedAgentId ?? data.agents![0]?.id ?? null,
        agentChatCounts: data.messageCounts ?? s.agentChatCounts,
        lastSyncedAt: new Date().toISOString(),
        error: null,
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  fetchGitStatuses: async () => {
    try {
      const data = await apiJson<{
        ok?: boolean;
        statuses?: Record<string, WorkspaceGitStatusDto>;
      }>('/api/workspaces/git-status');
      if (data.ok && data.statuses) {
        set({ gitStatuses: data.statuses });
      }
    } catch {
      // ignore transient git check failure
    }
  },

  fetchWorkspaceGitDiff: async (workspaceDir) => {
    try {
      const data = await apiJson<{ ok?: boolean } & WorkspaceGitDiffDto>(
        `/api/workspaces/git-diff?workspaceDir=${encodeURIComponent(workspaceDir)}`,
      );
      if (!data.ok) return null;
      return {
        workspaceDir: data.workspaceDir,
        branch: data.branch,
        dirtyFiles: data.dirtyFiles ?? [],
        diffStat: data.diffStat ?? '',
        diff: data.diff ?? '',
        truncated: Boolean(data.truncated),
      };
    } catch {
      return null;
    }
  },

  createNewAgySession: async (prompt, workspaceDir) => {
    const trimmed = prompt.trim();
    if (!trimmed) return false;
    try {
      await apiJson<{ ok?: boolean }>('/api/agy/agents/new', {
        method: 'POST',
        body: JSON.stringify({
          prompt: trimmed,
          ...(workspaceDir ? { workspaceDir } : {}),
        }),
      });
      await get().fetchRealAgents();
      void get().fetchGitStatuses();
      get().pushToast('Started new AGY session', 'success');
      return true;
    } catch (err) {
      get().pushToast(err instanceof Error ? err.message : 'Failed to start AGY session', 'danger');
      return false;
    }
  },

  openWorkspaceTool: async (workspaceDir, tool) => {
    try {
      await apiJson('/api/workspaces/open', {
        method: 'POST',
        body: JSON.stringify({ workspaceDir, tool }),
      });
      const label = tool === 'vscode' ? 'VS Code' : tool === 'terminal' ? 'Terminal' : 'Explorer';
      get().pushToast(`Opened ${label}`, 'success');
    } catch (err) {
      get().pushToast(err instanceof Error ? err.message : 'Failed to open workspace', 'danger');
    }
  },

  focusNextAttentionAgent: () => {
    const agents = get().realAgents;
    const priority = [
      ...agents.filter((a) => a.status === 'input'),
      ...agents.filter((a) => a.status === 'alert'),
      ...agents.filter((a) => a.status === 'working'),
    ];
    const pool = priority.length > 0 ? priority : agents;
    if (pool.length === 0) return;
    const target = pool[attentionCursor % pool.length]!;
    attentionCursor = (attentionCursor + 1) % pool.length;
    set({ activeView: 'office' });
    void get().openAgentChat(target.id);
  },

  fetchAgyTranscript: async (conversationId, opts) => {
    if (!conversationId) return;
    const limit = opts?.limit ?? get().agyTranscriptLimits[conversationId] ?? 40;
    if (!opts?.silent) set({ agyTranscriptLoading: true });
    try {
      const data = await apiJson<{ ok?: boolean } & AgyTranscriptDto>(
        `/api/agy/transcript/${encodeURIComponent(conversationId)}?limit=${limit}`,
      );
      const prev = get().agyTranscripts[conversationId];
      if (
        prev &&
        prev.mtimeMs === data.mtimeMs &&
        prev.totalSteps === data.totalSteps &&
        prev.entries.length === data.entries.length
      ) {
        if (!opts?.silent) set({ agyTranscriptLoading: false });
        return;
      }
      set((s) => ({
        agyTranscriptLoading: false,
        agyTranscriptLimits: { ...s.agyTranscriptLimits, [conversationId]: limit },
        agyTranscripts: {
          ...s.agyTranscripts,
          [conversationId]: {
            conversationId: data.conversationId,
            exists: data.exists,
            mtimeMs: data.mtimeMs,
            totalSteps: data.totalSteps,
            totalEntries: data.totalEntries,
            hasMore: data.hasMore,
            isRunning: data.isRunning,
            latestModel: data.latestModel,
            totalInputTokens: data.totalInputTokens,
            totalOutputTokens: data.totalOutputTokens,
            latestChecklist: data.latestChecklist ?? [],
            entries: data.entries ?? [],
            workspaceDir: data.workspaceDir,
          },
        },
      }));
    } catch {
      if (!opts?.silent) set({ agyTranscriptLoading: false });
    }
  },

  applyAgyTranscriptStream: (conversationId, payload) => {
    set((s) => {
      const pending = s.agyPendingPrompts[conversationId];
      let nextPending = pending ?? null;
      if (pending) {
        const matched = (payload.entries ?? []).some((e) => {
          if (e.kind !== 'user') return false;
          const ts = e.createdAt ? new Date(e.createdAt).getTime() : 0;
          return (
            e.content.trim() === pending.text.trim() &&
            (!Number.isFinite(ts) || ts >= pending.sentAtMs - 5000)
          );
        });
        if (
          matched ||
          (payload.activeTurn && !payload.activeTurn.running && payload.activeTurn.error)
        ) {
          nextPending = null;
        }
      }

      const nextAgents = payload.liveStatus
        ? s.realAgents.map((a) =>
            a.id === `agy:${conversationId}` ||
            a.id === conversationId ||
            a.conversationId === conversationId
              ? {
                  ...a,
                  status: payload.liveStatus!.status,
                  currentTicket: payload.liveStatus!.currentTicket,
                  workspaceDir: payload.workspaceDir ?? a.workspaceDir,
                }
              : a,
          )
        : s.realAgents;

      return {
        agyTranscriptLoading: false,
        agyTranscripts: { ...s.agyTranscripts, [conversationId]: payload },
        agyActiveTurns:
          payload.activeTurn !== undefined
            ? { ...s.agyActiveTurns, [conversationId]: payload.activeTurn }
            : s.agyActiveTurns,
        agyPendingPrompts: { ...s.agyPendingPrompts, [conversationId]: nextPending },
        realAgents: nextAgents,
      };
    });
  },

  setAgyTurnState: (conversationId, turn) => {
    set((s) => ({
      agyActiveTurns: { ...s.agyActiveTurns, [conversationId]: turn },
      agentChatError: turn?.error ? turn.error : s.agentChatError,
      agyPendingPrompts:
        turn && !turn.running && turn.error
          ? { ...s.agyPendingPrompts, [conversationId]: null }
          : s.agyPendingPrompts,
    }));
  },

  setAgyStreamConnected: (conversationId, connected) => {
    set((s) => ({
      agyStreamConnected: { ...s.agyStreamConnected, [conversationId]: connected },
    }));
  },

  cancelAgyTurn: async (conversationId) => {
    if (!conversationId) return;
    await fetch(`/api/agy/transcript/${encodeURIComponent(conversationId)}/cancel`, {
      method: 'POST',
    }).catch(() => undefined);
  },

  openAgentChat: async (agentId) => {
    set((s) => ({
      selectedVillageAgentId: agentId,
      agentFocusNonce: s.agentFocusNonce + 1,
      chatDrawerOpen: true,
      agentChatError: null,
    }));
    const convId = agentId.startsWith('agy:')
      ? agentId.slice(4)
      : get().realAgents.find((a) => a.id === agentId)?.conversationId;
    if (convId) {
      void get().fetchAgyTranscript(convId, { limit: get().agyTranscriptLimits[convId] ?? 40 });
    }
    try {
      await apiJson('/api/village/state', {
        method: 'PATCH',
        body: JSON.stringify({ selectedAgentId: agentId }),
      });
      const data = await apiJson<{ ok?: boolean; messages?: AgentChatMessageDto[] }>(
        `/api/agents/${encodeURIComponent(agentId)}/messages`,
      );
      if (data.ok && Array.isArray(data.messages)) {
        set((s) => ({
          agentChatMessages: { ...s.agentChatMessages, [agentId]: data.messages! },
          agentChatCounts: { ...s.agentChatCounts, [agentId]: data.messages!.length },
        }));
      }
    } catch {
      // ignore
    }
  },

  focusAgentOnMap: (agentId) => {
    set((s) => ({
      activeView: 'office',
      selectedVillageAgentId: agentId,
      agentFocusNonce: s.agentFocusNonce + 1,
    }));
  },

  closeAgentChat: () => set({ chatDrawerOpen: false }),

  setDeckSidebarOpen: (open) => {
    set({ deckSidebarOpen: open });
    try {
      window.localStorage.setItem('vh-deck-open', String(open));
    } catch {
      // ignore
    }
  },

  toggleDeckSidebar: () => get().setDeckSidebarOpen(!get().deckSidebarOpen),
  toggleChatDrawer: () => set((s) => ({ chatDrawerOpen: !s.chatDrawerOpen })),

  sendVillageAgentMessage: async (agentId, content) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const convId = agentId.startsWith('agy:')
      ? agentId.slice(4)
      : get().realAgents.find((a) => a.id === agentId)?.conversationId;
    if (convId) {
      set((s) => ({
        agentChatSending: true,
        agentChatError: null,
        agyPendingPrompts: {
          ...s.agyPendingPrompts,
          [convId]: { text: trimmed, sentAtMs: Date.now() },
        },
      }));
      try {
        const data = await apiJson<{
          ok?: boolean;
          turn?: AgyActiveTurnDto;
          error?: string;
        }>(`/api/agy/transcript/${encodeURIComponent(convId)}/send`, {
          method: 'POST',
          body: JSON.stringify({ content: trimmed }),
        });
        set((s) => ({
          agentChatSending: false,
          agyActiveTurns: { ...s.agyActiveTurns, [convId]: data.turn ?? null },
        }));
      } catch (err) {
        set((s) => ({
          agentChatSending: false,
          agentChatError: err instanceof Error ? err.message : String(err),
          agyPendingPrompts: { ...s.agyPendingPrompts, [convId]: null },
        }));
      }
      return;
    }

    set({ agentChatSending: true, agentChatError: null });
    try {
      const data = await apiJson<{
        ok?: boolean;
        userMessage?: AgentChatMessageDto;
        agentMessage?: AgentChatMessageDto;
      }>(`/api/agents/${encodeURIComponent(agentId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: trimmed }),
      });
      set((s) => {
        const prev = s.agentChatMessages[agentId] ?? [];
        const added = [data.userMessage, data.agentMessage].filter((m): m is AgentChatMessageDto =>
          Boolean(m),
        );
        return {
          agentChatSending: false,
          agentChatMessages: { ...s.agentChatMessages, [agentId]: [...prev, ...added] },
          agentChatCounts: { ...s.agentChatCounts, [agentId]: prev.length + added.length },
        };
      });
    } catch (err) {
      set({
        agentChatSending: false,
        agentChatError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  updateVillageAgentPos: async (agentId, posX, posY) => {
    set((s) => ({
      realAgents: s.realAgents.map((a) => (a.id === agentId ? { ...a, posX, posY } : a)),
    }));
    try {
      await apiJson('/api/village/state', {
        method: 'PATCH',
        body: JSON.stringify({ agentPatch: { id: agentId, posX, posY } }),
      });
    } catch {
      // ignore
    }
  },

  renameVillageAgent: async (agentId, name) => {
    const trimmed = name.trim();
    try {
      const data = await apiJson<{
        ok: boolean;
        agent: { name: string; metadata?: Record<string, unknown> };
      }>(`/api/agents/${encodeURIComponent(agentId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: trimmed || null }),
      });
      set((s) => ({
        realAgents: s.realAgents.map((a) =>
          a.id === agentId
            ? {
                ...a,
                name: data.agent.name,
                customName:
                  typeof data.agent.metadata?.customName === 'string'
                    ? data.agent.metadata.customName
                    : undefined,
                originalTitle:
                  typeof data.agent.metadata?.originalTitle === 'string'
                    ? data.agent.metadata.originalTitle
                    : a.originalTitle,
              }
            : a,
        ),
      }));
      get().pushToast(
        trimmed ? `Renamed to "${data.agent.name}"` : 'Name reset to default',
        'success',
      );
      return true;
    } catch (err) {
      get().pushToast(err instanceof Error ? err.message : 'Rename failed', 'danger');
      return false;
    }
  },

  setVillageAgentSprite: async (agentId, spriteId) => {
    const prevAgents = get().realAgents;
    set((s) => ({
      realAgents: s.realAgents.map((a) => (a.id === agentId ? { ...a, spriteId } : a)),
    }));
    try {
      await apiJson(`/api/agents/${encodeURIComponent(agentId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ spriteId }),
      });
      get().pushToast(`Switched champion to ${spriteId}`, 'success');
      return true;
    } catch (err) {
      set({ realAgents: prevAgents });
      get().pushToast(err instanceof Error ? err.message : 'Champion switch failed', 'danger');
      return false;
    }
  },

  setTourActive: (tourActive) => set({ tourActive }),
}));
