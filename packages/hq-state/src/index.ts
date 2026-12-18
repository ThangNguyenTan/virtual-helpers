import type {
  CreateKnowledgeDoc,
  DashboardSnapshot,
  KnowledgeCategory,
  KnowledgeDoc,
  PendingActionStatus,
  RagSearchResponse,
  SourceItem,
  SourceSyncRun,
  SourceType,
  UpdateKnowledgeDoc,
} from '@virtual-office/shared-types';
import { create } from 'zustand';

export type ApprovalFilter = PendingActionStatus | 'all';
export type SideTab = 'agents' | 'telemetry' | 'inbox' | 'media';
export type HqView =
  | 'office'
  | 'mail'
  | 'sources'
  | 'knowledge'
  | 'architecture'
  | 'operations'
  | 'settings'
  | 'uikit';

export interface StaffSummary {
  id: string;
  displayName: string;
  role: string;
  serviceName: string;
  shirtColor: string;
}

export const STAFF_SUMMARY: StaffSummary[] = [
  {
    id: 'claude-code-worker',
    displayName: 'Claude',
    role: 'Senior Code Runner',
    serviceName: 'code-runner-worker',
    shirtColor: '#2B2D33',
  },
  {
    id: 'claude-pr-reviewer',
    displayName: 'Aria',
    role: 'PR & Bitbucket Reviewer',
    serviceName: 'vcs-bitbucket-mcp',
    shirtColor: '#FF385C',
  },
  {
    id: 'telegram-concierge',
    displayName: 'Kai',
    role: 'Telegram HITL Concierge',
    serviceName: 'telegram-hub',
    shirtColor: '#15803D',
  },
  {
    id: 'comms-triage-lead',
    displayName: 'Mina',
    role: 'Comms Triage Lead',
    serviceName: 'comms-bridge',
    shirtColor: '#D97706',
  },
  {
    id: 'media-producer',
    displayName: 'Leo',
    role: 'Vertical Media Producer',
    serviceName: 'media-worker',
    shirtColor: '#0066CC',
  },
  {
    id: 'knowledge-librarian',
    displayName: 'Sage',
    role: 'Knowledge Librarian',
    serviceName: 'knowledge-hub',
    shirtColor: '#7C3AED',
  },
];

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

export interface OmniRouteModelDto {
  id: string;
  ownedBy: string;
}

export interface OmniRouteStatusDto {
  ok: boolean;
  configured: boolean;
  baseUrl: string;
  dashboardUrl: string;
  defaultModel: string;
  latencyMs: number | null;
  models: OmniRouteModelDto[];
  error: string | null;
}

export interface OmniRouteChatResponseDto {
  ok: boolean;
  runId: string;
  reply?: string;
  model?: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs?: number;
  ragHits?: Array<{
    docId: string;
    docTitle: string;
    heading: string | null;
    score: number;
  }>;
  error?: string;
}

export interface OutlookSyncSummaryDto {
  ok: boolean;
  totalMatched: number;
  jiraCount: number;
  bitbucketCount: number;
  generalCount?: number;
  scannedFolders: string[];
  error: string | null;
  syncedAt: string;
}

export interface EmailSummaryDto {
  ok: boolean;
  messageId: string;
  tldr: string;
  keyPoints: string[];
  actionItems: string[];
  suggestedReply: string | null;
  engine: 'omniroute' | 'local-heuristic';
  model: string | null;
  note: string | null;
  summarizedAt: string;
  error?: string | null;
}

export interface InboxDigestDto {
  ok: boolean;
  emailCount: number;
  headline: string;
  markdown: string;
  urgentItems: Array<{
    id: string;
    subject: string;
    sender: string;
    reason: string;
  }>;
  engine: 'omniroute' | 'local-heuristic';
  model: string | null;
  note: string | null;
  generatedAt: string;
}

export interface SourceAskResultDto {
  ok: boolean;
  answer: string;
  citations: Array<{
    id: string;
    sourceType: SourceType;
    externalId: string;
    title: string;
    sourceUrl: string | null;
  }>;
  engine: 'omniroute' | 'local-heuristic';
  model: string | null;
}

export interface AgentChatReplyEntry {
  ok: boolean;
  reply?: string;
  error?: string;
  model?: string;
  totalTokens?: number;
  latencyMs?: number;
  ragHitCount?: number;
  timestamp: string;
}

export interface KhWorkClusterDto {
  cluster_key: string;
  display_id: string;
  title: string;
  primary_url: string;
  status: string;
  priority_label: string | null;
  issue_type?: string | null;
  user_state: 'active' | 'in_progress' | 'snoozed' | 'done';
  snoozed_until: string | null;
  score: number;
  reasons: string[];
  bucket: 'must_act_today' | 'prs_and_reviews' | 'waiting_blocked' | 'fyi_signals';
  items: Array<{
    id: string;
    canonical_key: string;
    source: 'jira' | 'bitbucket' | 'outlook';
    type: string;
    title: string;
    url: string;
    status: string;
    priority_label: string | null;
    updated_at: string;
  }>;
  events: Array<{
    id: string;
    source: 'jira' | 'bitbucket' | 'outlook';
    actor: string;
    summary: string;
    excerpt: string;
    url: string;
    occurred_at: string;
  }>;
  counts: {
    jira: number;
    bitbucket: number;
    outlook: number;
    events: number;
  };
  updated_at: string;
}

export interface KhClusterNoteDto {
  cluster_key: string;
  content: string;
  updated_at: string;
}

export interface KhTodayBriefDto {
  generated_at: string;
  date: string;
  mode: string;
  sprint?: { name?: string; goal?: string | null } | null;
  ai_summary?: string | null;
  clusters: KhWorkClusterDto[];
  buckets: {
    must_act_today: KhWorkClusterDto[];
    prs_and_reviews: KhWorkClusterDto[];
    waiting_blocked: KhWorkClusterDto[];
    fyi_signals: KhWorkClusterDto[];
  };
}

export type VillageSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export type VillageStatus = 'working' | 'idle' | 'input' | 'setup' | 'alert';

export type RuneterraRegionId =
  | 'demacia'
  | 'icathia'
  | 'noxus'
  | 'shurima'
  | 'ionia'
  | 'shadowisles';

export type LolChampionId =
  | 'garen'
  | 'yasuo'
  | 'fiora'
  | 'jax'
  | 'darius'
  | 'aatrox'
  | 'mordekaiser'
  | 'riven'
  | 'sett'
  | 'yone';

export interface RuneterraRegionDef {
  id: RuneterraRegionId;
  name: string;
  repo: string;
  aliases: ReadonlyArray<string>;
  landmark: string;
  subtitle: string;
  accent: string;
  accent2: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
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
  champions: ReadonlyArray<LolChampionId>;
  spawns: ReadonlyArray<readonly [number, number]>;
  view: HqView | null;
}

export const RUNETERRA_REGIONS: ReadonlyArray<RuneterraRegionDef> = [
  {
    id: 'demacia',
    name: 'Demacia',
    repo: 'VirtualHelpers',
    aliases: ['virtualhelpers', 'virtual-helpers', 'virtualoffice'],
    landmark: 'GRAND CITADEL',
    subtitle: 'Highlands of Petricite & Gold · Garen, Fiora',
    accent: '#2563eb',
    accent2: '#f59e0b',
    cx: 22,
    cy: 20,
    rx: 17,
    ry: 13,
    grassA: '#3b6b45',
    grassB: '#325c3b',
    shore: '#cbb98e',
    road: '#cbd5e1',
    roadDark: '#94a3b8',
    treeDk: '#1f4d2c',
    treeMid: '#2e6f3e',
    treeHi: '#56a360',
    particle: '#fde68a',
    monsterKind: 0,
    champions: ['garen', 'fiora'],
    spawns: [[-3, 4], [4, 5], [0, 6], [-5, 2], [5, 2]],
    view: 'operations',
  },
  {
    id: 'icathia',
    name: 'Icathia',
    repo: 'QRVN',
    aliases: ['qrvn', 'theprinter', 'printer'],
    landmark: 'FALLEN OBELISK',
    subtitle: 'Void-Touched Sandstone & Brass Braziers · Jax',
    accent: '#a855f7',
    accent2: '#f59e0b',
    cx: 62,
    cy: 16,
    rx: 16,
    ry: 11,
    grassA: '#3d2e47',
    grassB: '#31243a',
    shore: '#6d5678',
    road: '#786285',
    roadDark: '#4a3954',
    treeDk: '#3b0764',
    treeMid: '#6b21a8',
    treeHi: '#c084fc',
    particle: '#d8b4fe',
    monsterKind: 2,
    champions: ['jax'],
    spawns: [[0, 2], [-3, 3], [3, 1], [-5, 4]],
    view: 'settings',
  },
  {
    id: 'noxus',
    name: 'Noxus',
    repo: 'PriceTracker',
    aliases: ['pricetracker', 'price-tracker', 'shopee'],
    landmark: 'IMMORTAL BASTION',
    subtitle: 'Volcanic Basalt & Iron Foundry · Darius, Riven',
    accent: '#dc2626',
    accent2: '#fb923c',
    cx: 103,
    cy: 20,
    rx: 18,
    ry: 13,
    grassA: '#3b2423',
    grassB: '#2f1c1c',
    shore: '#5c3c34',
    road: '#52525b',
    roadDark: '#27272a',
    treeDk: '#451a1a',
    treeMid: '#7f1d1d',
    treeHi: '#ea580c',
    particle: '#fb923c',
    monsterKind: 1,
    champions: ['darius', 'riven'],
    spawns: [[-5, 2], [5, -3], [-2, 4], [3, -1]],
    view: 'sources',
  },
  {
    id: 'shurima',
    name: 'Shurima',
    repo: 'KnowledgeHub',
    aliases: ['knowledgehub', 'knowledge-hub'],
    landmark: 'SUN DISC SANCTUM',
    subtitle: 'Golden Sands & Sunken Archives · Aatrox',
    accent: '#f59e0b',
    accent2: '#fde047',
    cx: 34,
    cy: 55,
    rx: 18,
    ry: 13,
    grassA: '#9a783d',
    grassB: '#856530',
    shore: '#d9b973',
    road: '#d4b475',
    roadDark: '#9e8048',
    treeDk: '#14532d',
    treeMid: '#15803d',
    treeHi: '#4ade80',
    particle: '#fde047',
    monsterKind: 1,
    champions: ['aatrox'],
    spawns: [[2, 2], [-2, 2], [5, 2], [0, 4]],
    view: 'knowledge',
  },
  {
    id: 'ionia',
    name: 'Ionia',
    repo: 'ChiaTien',
    aliases: ['chiatien', 'chia-tien'],
    landmark: 'SPIRIT PAGODA',
    subtitle: 'Blossom Isles & Jade Shrines · Yasuo, Sett, Yone',
    accent: '#ec4899',
    accent2: '#10b981',
    cx: 70,
    cy: 52,
    rx: 17,
    ry: 13,
    grassA: '#395e43',
    grassB: '#2f5038',
    shore: '#b89f78',
    road: '#a8a29e',
    roadDark: '#78716c',
    treeDk: '#831843',
    treeMid: '#db2777',
    treeHi: '#fbcfe8',
    particle: '#f9a8d4',
    monsterKind: 3,
    champions: ['yasuo', 'sett', 'yone'],
    spawns: [[-6, 4], [0, 2], [6, 4], [-4, 6], [5, 6]],
    view: null,
  },
  {
    id: 'shadowisles',
    name: 'Shadow Isles',
    repo: 'MulaKeepr',
    aliases: ['mulakeepr', 'mula-keepr', 'finance'],
    landmark: 'REVENANT SPIRE',
    subtitle: 'Black Mist & Obsidian Shores · Mordekaiser',
    accent: '#10b981',
    accent2: '#34d399',
    cx: 105,
    cy: 56,
    rx: 17,
    ry: 13,
    grassA: '#1d2b2a',
    grassB: '#162221',
    shore: '#2e4542',
    road: '#334155',
    roadDark: '#1e293b',
    treeDk: '#064e3b',
    treeMid: '#0f766e',
    treeHi: '#34d399',
    particle: '#6ee7b7',
    monsterKind: 2,
    champions: ['mordekaiser'],
    spawns: [[-4, 3], [-6, 4], [-2, 5], [-7, 2]],
    view: 'mail',
  },
];

export function resolveRegionForWorkspace(
  workspaceDir?: string,
  fallbackIdx = 0,
): RuneterraRegionDef {
  const leaf = workspaceDir
    ?.split(/[\\/]/)
    .filter(Boolean)
    .pop()
    ?.toLowerCase();
  if (leaf) {
    const matched = RUNETERRA_REGIONS.find(
      (r) =>
        r.repo.toLowerCase() === leaf ||
        r.aliases.some((alias) => leaf.includes(alias)),
    );
    if (matched) return matched;
    let hash = 0;
    for (let i = 0; i < leaf.length; i++) {
      hash = (hash * 31 + leaf.charCodeAt(i)) | 0;
    }
    return RUNETERRA_REGIONS[Math.abs(hash) % RUNETERRA_REGIONS.length]!;
  }
  return RUNETERRA_REGIONS[Math.abs(fallbackIdx) % RUNETERRA_REGIONS.length]!;
}

export const LOL_CHAMPIONS: ReadonlyArray<{
  id: LolChampionId;
  name: string;
  regionId: RuneterraRegionId;
  region: string;
  weapon: string;
  accent: string;
}> = [
  { id: 'garen', name: 'Garen', regionId: 'demacia', region: 'Demacia', weapon: 'Runesteel Greatsword', accent: '#2563eb' },
  { id: 'yasuo', name: 'Yasuo', regionId: 'ionia', region: 'Ionia', weapon: 'Wind-Forged Katana', accent: '#38bdf8' },
  { id: 'fiora', name: 'Fiora', regionId: 'demacia', region: 'Demacia', weapon: 'Grand Duelist Rapier', accent: '#ec4899' },
  { id: 'jax', name: 'Jax', regionId: 'icathia', region: 'Icathia', weapon: 'Brass Lamppost', accent: '#a855f7' },
  { id: 'darius', name: 'Darius', regionId: 'noxus', region: 'Noxus', weapon: 'Serrated War Axe', accent: '#dc2626' },
  { id: 'aatrox', name: 'Aatrox', regionId: 'shurima', region: 'Shurima', weapon: 'Darkin Greatsword', accent: '#991b1b' },
  { id: 'mordekaiser', name: 'Mordekaiser', regionId: 'shadowisles', region: 'Shadow Isles', weapon: 'Nightfall Iron Mace', accent: '#10b981' },
  { id: 'riven', name: 'Riven', regionId: 'noxus', region: 'Noxus', weapon: 'Runic Greatsword', accent: '#34d399' },
  { id: 'sett', name: 'Sett', regionId: 'ionia', region: 'Ionia', weapon: 'Brass Knuckles', accent: '#f59e0b' },
  { id: 'yone', name: 'Yone', regionId: 'ionia', region: 'Ionia', weapon: 'Azakana Twin Blades', accent: '#ef4444' },
];

export interface RealAgentDto {
  id: string;
  kind: 'agy' | 'service';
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

export interface HqState {
  snapshot: DashboardSnapshot | null;
  selectedActionId: string | null;
  statusFilter: ApprovalFilter;
  activeSideTab: SideTab;
  activeView: HqView;
  envState: EnvStateDto | null;
  envSaving: boolean;
  omniRouteStatus: OmniRouteStatusDto | null;
  omniRouteLoading: boolean;
  outlookSyncBusy: boolean;
  lastOutlookSync: OutlookSyncSummaryDto | null;
  selectedEmailId: string | null;
  emailSummaryBusyId: string | null;
  inboxDigestBusy: boolean;
  inboxDigest: InboxDigestDto | null;
  sourceItems: SourceItem[];
  sourceSyncRuns: SourceSyncRun[];
  sourceCounts: Record<string, number>;
  selectedSourceItemId: string | null;
  sourcesGathering: boolean;
  sourceSummaryBusyId: string | null;
  sourceAskBusy: boolean;
  sourceAskResult: SourceAskResultDto | null;
  agentChatBusyId: string | null;
  agentChatReplies: Record<string, AgentChatReplyEntry>;
  knowledgeDocs: KnowledgeDoc[];
  selectedDocId: string | null;
  ragResult: RagSearchResponse | null;
  ragLoading: boolean;
  uploadingDoc: boolean;
  khConnected: boolean;
  khBaseUrl: string;
  khBrief: KhTodayBriefDto | null;
  khNotes: Record<string, KhClusterNoteDto>;
  khLoading: boolean;
  khSyncing: boolean;
  khError: string | null;
  khAskBusy: boolean;
  khAskAnswer: string | null;
  khReqMdBusy: boolean;
  khReqMdByCluster: Record<string, string>;
  realAgents: RealAgentDto[];
  agyAvailable: boolean;
  agyTotalConversations: number;
  selectedVillageAgentId: string | null;
  agentFocusNonce: number;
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
  loading: boolean;
  error: string | null;
  actionBusyId: string | null;
  autoRefresh: boolean;
  lastSyncedAt: string | null;
  setSelectedActionId: (id: string | null) => void;
  setStatusFilter: (filter: ApprovalFilter) => void;
  setActiveSideTab: (tab: SideTab) => void;
  setActiveView: (view: HqView) => void;
  setSelectedDocId: (id: string | null) => void;
  toggleAutoRefresh: () => void;
  fetchDashboard: () => Promise<void>;
  fetchKnowledge: () => Promise<void>;
  createKnowledgeDoc: (input: CreateKnowledgeDoc) => Promise<KnowledgeDoc | null>;
  uploadKnowledgeFile: (
    file: File,
    meta?: {
      category?: KnowledgeCategory;
      linkedServices?: string[];
      pinned?: boolean;
    },
  ) => Promise<KnowledgeDoc | null>;
  runRagSearch: (
    query: string,
    options?: {
      topK?: number;
      category?: KnowledgeCategory | 'all';
      serviceName?: string;
    },
  ) => Promise<void>;
  clearRagSearch: () => void;
  updateKnowledgeDoc: (
    id: string,
    patch: UpdateKnowledgeDoc,
  ) => Promise<KnowledgeDoc | null>;
  deleteKnowledgeDoc: (id: string) => Promise<boolean>;
  consultKnowledgeDoc: (id: string, agentName: string) => Promise<void>;
  fetchEnv: () => Promise<void>;
  fetchOmniRouteStatus: () => Promise<void>;
  syncOutlookNotifications: () => Promise<OutlookSyncSummaryDto | null>;
  setSelectedEmailId: (id: string | null) => void;
  openMailMessage: (id: string) => void;
  summarizeEmail: (
    id: string,
    mode?: 'summary' | 'draft_reply',
  ) => Promise<EmailSummaryDto | null>;
  generateInboxDigest: (
    filter?: 'all' | 'unread' | 'jira' | 'bitbucket' | 'outlook',
  ) => Promise<InboxDigestDto | null>;
  clearInboxDigest: () => void;
  fetchSources: (params?: {
    sourceType?: SourceType | 'all';
    q?: string;
  }) => Promise<void>;
  gatherSources: (sources?: SourceType[]) => Promise<void>;
  setSelectedSourceItemId: (id: string | null) => void;
  summarizeSourceItem: (id: string) => Promise<void>;
  askSources: (
    question: string,
    sourceType?: SourceType | 'all',
  ) => Promise<void>;
  clearSourceAsk: () => void;
  promoteSourceToKnowledge: (id: string) => Promise<KnowledgeDoc | null>;
  setInboxTriageStatus: (
    id: string,
    triageStatus: 'unread' | 'triaged' | 'drafted' | 'archived',
  ) => Promise<void>;
  sendAgentPrompt: (params: {
    agentName: string;
    serviceName: string;
    prompt: string;
    model?: string;
    useRag?: boolean;
  }) => Promise<OmniRouteChatResponseDto | null>;
  saveEnv: (values: Record<string, string>) => Promise<{
    ok: boolean;
    updatedKeys: string[];
    error?: string;
  }>;
  decideAction: (
    actionId: string,
    decision: 'approved' | 'rejected',
    decisionNote?: string,
  ) => Promise<void>;
  simulateApproval: () => Promise<void>;
  simulateAgentTask: (params: {
    agentName: string;
    serviceName: string;
    taskTitle: string;
    status?: 'running' | 'waiting_approval' | 'completed';
    model?: string;
    worktreePath?: string;
  }) => Promise<void>;
  fetchKnowledgeHubBrief: () => Promise<void>;
  syncKnowledgeHub: (triggerUpstream?: boolean) => Promise<number>;
  syncKnowledgeHubTicket: (ticketId: string) => Promise<void>;
  updateKhClusterState: (
    clusterKey: string,
    userState: 'active' | 'in_progress' | 'snoozed' | 'done',
  ) => Promise<void>;
  saveKhClusterNote: (clusterKey: string, content: string) => Promise<void>;
  askKnowledgeHub: (question: string) => Promise<void>;
  generateKhRequirementMd: (clusterKey: string, useAi?: boolean) => Promise<void>;
  fetchRealAgents: () => Promise<void>;
  fetchAgyTranscript: (
    conversationId: string,
    opts?: { limit?: number; silent?: boolean },
  ) => Promise<void>;
  applyAgyTranscriptStream: (
    conversationId: string,
    payload: AgyTranscriptDto,
  ) => void;
  setAgyTurnState: (
    conversationId: string,
    turn: AgyActiveTurnDto | null,
  ) => void;
  setAgyStreamConnected: (conversationId: string, connected: boolean) => void;
  cancelAgyTurn: (conversationId: string) => Promise<void>;
  openAgentChat: (agentId: string) => Promise<void>;
  closeAgentChat: () => void;
  setDeckSidebarOpen: (open: boolean) => void;
  toggleDeckSidebar: () => void;
  toggleChatDrawer: () => void;
  sendVillageAgentMessage: (agentId: string, content: string) => Promise<void>;
  setVillageSeason: (season: VillageSeason) => Promise<void>;
  updateVillageAgentPos: (agentId: string, posX: number, posY: number) => Promise<void>;
  renameVillageAgent: (agentId: string, name: string) => Promise<boolean>;
  setVillageAgentSprite: (agentId: string, spriteId: LolChampionId) => Promise<boolean>;
  setTourActive: (open: boolean) => void;
}

const readInitialDeckOpen = (): boolean => {
  try {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('vh-deck-open') !== 'false';
  } catch {
    return true;
  }
};

export const useHqStore = create<HqState>((set, get) => ({
  snapshot: null,
  selectedActionId: null,
  statusFilter: 'pending',
  activeSideTab: 'agents',
  activeView: 'office',
  envState: null,
  envSaving: false,
  omniRouteStatus: null,
  omniRouteLoading: false,
  outlookSyncBusy: false,
  lastOutlookSync: null,
  selectedEmailId: null,
  emailSummaryBusyId: null,
  inboxDigestBusy: false,
  inboxDigest: null,
  sourceItems: [],
  sourceSyncRuns: [],
  sourceCounts: {},
  selectedSourceItemId: null,
  khConnected: false,
  khBaseUrl: 'http://localhost:4810',
  khBrief: null,
  khNotes: {},
  khLoading: false,
  khSyncing: false,
  khError: null,
  khAskBusy: false,
  khAskAnswer: null,
  khReqMdBusy: false,
  khReqMdByCluster: {},
  realAgents: [],
  agyAvailable: false,
  agyTotalConversations: 0,
  selectedVillageAgentId: null,
  agentFocusNonce: 0,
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
  sourcesGathering: false,
  sourceSummaryBusyId: null,
  sourceAskBusy: false,
  sourceAskResult: null,
  agentChatBusyId: null,
  agentChatReplies: {},
  knowledgeDocs: [],
  selectedDocId: null,
  ragResult: null,
  ragLoading: false,
  uploadingDoc: false,
  loading: false,
  error: null,
  actionBusyId: null,
  autoRefresh: true,
  lastSyncedAt: null,

  setSelectedActionId: (id) => set({ selectedActionId: id }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setActiveSideTab: (activeSideTab) => set({ activeSideTab }),
  setActiveView: (activeView) => set({ activeView }),
  setSelectedDocId: (selectedDocId) => set({ selectedDocId }),
  toggleAutoRefresh: () =>
    set((state) => ({ autoRefresh: !state.autoRefresh })),

  fetchKnowledge: async () => {
    try {
      const response = await fetch('/api/knowledge');
      if (!response.ok) {
        throw new Error(`Failed to load knowledge (${response.status})`);
      }
      const data = (await response.json()) as { docs: KnowledgeDoc[] };
      const current = get().selectedDocId;
      const exists =
        current !== null && data.docs.some((d) => d.id === current);
      set({
        knowledgeDocs: data.docs,
        selectedDocId: exists ? current : (data.docs[0]?.id ?? null),
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  createKnowledgeDoc: async (input) => {
    try {
      const response = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        throw new Error(`Failed to create doc (${response.status})`);
      }
      const data = (await response.json()) as { doc: KnowledgeDoc };
      await get().fetchKnowledge();
      set({ selectedDocId: data.doc.id });
      return data.doc;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  },

  uploadKnowledgeFile: async (file, meta = {}) => {
    set({ uploadingDoc: true, error: null });
    try {
      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const contentBase64 = btoa(binary);

      const response = await fetch('/api/knowledge/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || undefined,
          contentBase64,
          category: meta.category ?? 'playbooks',
          linkedServices: meta.linkedServices ?? [],
          pinned: meta.pinned ?? false,
        }),
      });
      const data = (await response.json()) as {
        doc?: KnowledgeDoc;
        error?: string;
      };
      if (!response.ok || !data.doc) {
        throw new Error(data.error ?? `Upload failed (${response.status})`);
      }
      await get().fetchKnowledge();
      set({ selectedDocId: data.doc.id, uploadingDoc: false });
      return data.doc;
    } catch (err) {
      set({
        uploadingDoc: false,
        error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  },

  runRagSearch: async (query, options = {}) => {
    const trimmed = query.trim();
    if (!trimmed) {
      set({ ragResult: null });
      return;
    }
    set({ ragLoading: true, error: null });
    try {
      const response = await fetch('/api/knowledge/rag-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          topK: options.topK ?? 6,
          category: options.category ?? 'all',
          ...(options.serviceName ? { serviceName: options.serviceName } : {}),
        }),
      });
      if (!response.ok) {
        throw new Error(`RAG search failed (${response.status})`);
      }
      const ragResult = (await response.json()) as RagSearchResponse;
      set({ ragResult, ragLoading: false });
    } catch (err) {
      set({
        ragLoading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  clearRagSearch: () => set({ ragResult: null }),

  updateKnowledgeDoc: async (id, patch) => {
    try {
      const response = await fetch(
        `/api/knowledge/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        },
      );
      if (!response.ok) {
        throw new Error(`Failed to update doc (${response.status})`);
      }
      const data = (await response.json()) as { doc: KnowledgeDoc };
      await get().fetchKnowledge();
      return data.doc;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
      return null;
    }
  },

  deleteKnowledgeDoc: async (id) => {
    try {
      const response = await fetch(
        `/api/knowledge/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      );
      if (!response.ok) {
        throw new Error(`Failed to delete doc (${response.status})`);
      }
      await get().fetchKnowledge();
      return true;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
      return false;
    }
  },

  consultKnowledgeDoc: async (id, agentName) => {
    try {
      const response = await fetch(
        `/api/knowledge/${encodeURIComponent(id)}/consult`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agentName }),
        },
      );
      if (!response.ok) {
        throw new Error(`Failed to log consultation (${response.status})`);
      }
      await Promise.all([get().fetchKnowledge(), get().fetchDashboard()]);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) });
    }
  },

  fetchEnv: async () => {
    try {
      const response = await fetch('/api/env');
      if (!response.ok) {
        throw new Error(`Failed to load .env (${response.status})`);
      }
      const envState = (await response.json()) as EnvStateDto;
      set({ envState });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  saveEnv: async (values) => {
    set({ envSaving: true, error: null });
    try {
      const response = await fetch('/api/env', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        updatedKeys?: string[];
        state?: EnvStateDto;
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.state) {
        const msg = payload.error ?? `Failed to save .env (${response.status})`;
        set({ envSaving: false });
        return { ok: false, updatedKeys: [], error: msg };
      }
      set({ envState: payload.state, envSaving: false });
      return { ok: true, updatedKeys: payload.updatedKeys ?? [] };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ envSaving: false });
      return { ok: false, updatedKeys: [], error: msg };
    }
  },

  fetchOmniRouteStatus: async () => {
    set({ omniRouteLoading: true });
    try {
      const response = await fetch('/api/omniroute/status');
      if (!response.ok) {
        set({ omniRouteLoading: false });
        return;
      }
      const status = (await response.json()) as OmniRouteStatusDto;
      set({ omniRouteStatus: status, omniRouteLoading: false });
    } catch {
      set({ omniRouteLoading: false });
    }
  },

  syncOutlookNotifications: async () => {
    set({ outlookSyncBusy: true });
    try {
      const response = await fetch('/api/comms/sync-outlook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        totalMatched?: number;
        jiraCount?: number;
        bitbucketCount?: number;
        generalCount?: number;
        scannedFolders?: string[];
        error?: string | null;
      };
      const summary: OutlookSyncSummaryDto = {
        ok: Boolean(data.ok),
        totalMatched: data.totalMatched ?? 0,
        jiraCount: data.jiraCount ?? 0,
        bitbucketCount: data.bitbucketCount ?? 0,
        generalCount: data.generalCount ?? 0,
        scannedFolders: data.scannedFolders ?? [],
        error: data.error ?? null,
        syncedAt: new Date().toISOString(),
      };
      set({ outlookSyncBusy: false, lastOutlookSync: summary });
      await get().fetchDashboard();
      return summary;
    } catch (err) {
      const summary: OutlookSyncSummaryDto = {
        ok: false,
        totalMatched: 0,
        jiraCount: 0,
        bitbucketCount: 0,
        generalCount: 0,
        scannedFolders: [],
        error: err instanceof Error ? err.message : String(err),
        syncedAt: new Date().toISOString(),
      };
      set({ outlookSyncBusy: false, lastOutlookSync: summary });
      return summary;
    }
  },

  setSelectedEmailId: (selectedEmailId) => set({ selectedEmailId }),

  openMailMessage: (id) =>
    set({ selectedEmailId: id, activeView: 'mail' }),

  clearInboxDigest: () => set({ inboxDigest: null }),

  summarizeEmail: async (id, mode = 'summary') => {
    set({ emailSummaryBusyId: id });
    try {
      const res = await fetch(
        `/api/comms/${encodeURIComponent(id)}/summarize`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode }),
        },
      );
      const data = (await res.json()) as EmailSummaryDto;
      set({ emailSummaryBusyId: null });
      if (res.ok && data.ok) {
        await get().fetchDashboard();
      }
      return data;
    } catch (err) {
      set({ emailSummaryBusyId: null });
      return {
        ok: false,
        messageId: id,
        tldr: '',
        keyPoints: [],
        actionItems: [],
        suggestedReply: null,
        engine: 'local-heuristic',
        model: null,
        note: null,
        summarizedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },

  generateInboxDigest: async (filter = 'all') => {
    set({ inboxDigestBusy: true });
    try {
      const res = await fetch('/api/comms/digest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filter, limit: 20 }),
      });
      const data = (await res.json()) as InboxDigestDto;
      set({ inboxDigestBusy: false, inboxDigest: data });
      return data;
    } catch {
      set({ inboxDigestBusy: false });
      return null;
    }
  },

  setSelectedSourceItemId: (selectedSourceItemId) =>
    set({ selectedSourceItemId }),

  clearSourceAsk: () => set({ sourceAskResult: null }),

  fetchSources: async (params) => {
    try {
      const sp = new URLSearchParams();
      if (params?.sourceType && params.sourceType !== 'all') {
        sp.set('source', params.sourceType);
      }
      if (params?.q?.trim()) {
        sp.set('q', params.q.trim());
      }
      sp.set('limit', '200');
      const res = await fetch(`/api/sources?${sp.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: SourceItem[];
        syncRuns?: SourceSyncRun[];
        countsBySource?: Record<string, number>;
      };
      const items = data.items ?? [];
      const cur = get().selectedSourceItemId;
      const nextSelected =
        cur && items.some((i) => i.id === cur) ? cur : (items[0]?.id ?? null);
      set({
        sourceItems: items,
        sourceSyncRuns: data.syncRuns ?? [],
        sourceCounts: data.countsBySource ?? {},
        selectedSourceItemId: nextSelected,
      });
    } catch {
      // ignore transient fetch errors
    }
  },

  gatherSources: async (sources) => {
    set({ sourcesGathering: true });
    try {
      await fetch('/api/sources/gather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sources?.length ? { sources } : {}),
      });
      await get().fetchSources();
      await get().fetchDashboard();
    } finally {
      set({ sourcesGathering: false });
    }
  },

  summarizeSourceItem: async (id) => {
    set({ sourceSummaryBusyId: id });
    try {
      const res = await fetch(
        `/api/sources/${encodeURIComponent(id)}/summarize`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        item?: SourceItem | null;
      };
      if (res.ok && data.ok && data.item) {
        set((state) => ({
          sourceItems: state.sourceItems.map((it) =>
            it.id === id ? data.item! : it,
          ),
        }));
      }
    } finally {
      set({ sourceSummaryBusyId: null });
    }
  },

  askSources: async (question, sourceType = 'all') => {
    if (!question.trim()) return;
    set({ sourceAskBusy: true });
    try {
      const res = await fetch('/api/sources/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), sourceType }),
      });
      const data = (await res.json()) as SourceAskResultDto;
      set({ sourceAskBusy: false, sourceAskResult: data });
    } catch {
      set({ sourceAskBusy: false });
    }
  },

  promoteSourceToKnowledge: async (id) => {
    try {
      const res = await fetch(
        `/api/sources/${encodeURIComponent(id)}/promote-knowledge`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
      );
      if (!res.ok) return null;
      const data = (await res.json()) as { doc?: KnowledgeDoc };
      if (data.doc) {
        await get().fetchKnowledge();
        return data.doc;
      }
      return null;
    } catch {
      return null;
    }
  },

  setInboxTriageStatus: async (id, triageStatus) => {
    try {
      const res = await fetch(
        `/api/comms/${encodeURIComponent(id)}/triage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ triageStatus }),
        },
      );
      if (res.ok) {
        await get().fetchDashboard();
      }
    } catch {
      // ignore transient error
    }
  },

  sendAgentPrompt: async (params) => {
    set({ agentChatBusyId: params.agentName });
    try {
      const response = await fetch('/api/omniroute/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const payload = (await response.json()) as OmniRouteChatResponseDto;
      set((state) => ({
        agentChatBusyId: null,
        agentChatReplies: {
          ...state.agentChatReplies,
          [params.agentName]: {
            ok: Boolean(payload.ok),
            reply: payload.reply,
            error: payload.error,
            model: payload.model,
            totalTokens: payload.usage?.totalTokens,
            latencyMs: payload.latencyMs,
            ragHitCount: payload.ragHits?.length ?? 0,
            timestamp: new Date().toISOString(),
          },
        },
      }));
      await get().fetchDashboard();
      return payload;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set((state) => ({
        agentChatBusyId: null,
        agentChatReplies: {
          ...state.agentChatReplies,
          [params.agentName]: {
            ok: false,
            error: msg,
            timestamp: new Date().toISOString(),
          },
        },
      }));
      return null;
    }
  },

  fetchDashboard: async () => {
    const isInitial = get().snapshot === null;
    if (isInitial) {
      set({ loading: true });
    }

    try {
      const response = await fetch('/api/dashboard');
      if (!response.ok) {
        throw new Error(`Dashboard request failed (${response.status})`);
      }
      const data = (await response.json()) as DashboardSnapshot;
      const currentSelected = get().selectedActionId;
      const stillExists =
        currentSelected !== null &&
        data.pendingActions.some((a) => a.id === currentSelected);

      const fallbackAction =
        data.pendingActions.find((a) => a.status === 'pending') ??
        data.pendingActions[0] ??
        null;

      set({
        snapshot: data,
        selectedActionId: stillExists
          ? currentSelected
          : (fallbackAction?.id ?? null),
        loading: false,
        error: null,
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  decideAction: async (actionId, decision, decisionNote) => {
    set({ actionBusyId: actionId, error: null });
    try {
      const response = await fetch(
        `/api/approvals/${encodeURIComponent(actionId)}/decision`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision,
            decidedBy: 'hq-ui',
            ...(decisionNote?.trim() ? { decisionNote: decisionNote.trim() } : {}),
          }),
        },
      );
      if (!response.ok && response.status !== 409) {
        const errPayload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errPayload.error ?? `Decision failed (${response.status})`,
        );
      }
      await get().fetchDashboard();
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      set({ actionBusyId: null });
    }
  },

  simulateApproval: async () => {
    set({ error: null });
    try {
      const response = await fetch('/api/approvals/simulate', {
        method: 'POST',
      });
      if (!response.ok) {
        throw new Error(`Simulation failed (${response.status})`);
      }
      const payload = (await response.json()) as {
        action: { id: string };
      };
      set({
        statusFilter: 'pending',
        selectedActionId: payload.action.id,
      });
      await get().fetchDashboard();
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  simulateAgentTask: async (params) => {
    set({ error: null });
    try {
      const response = await fetch('/api/agents/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!response.ok) {
        throw new Error(`Agent simulation failed (${response.status})`);
      }
      await get().fetchDashboard();
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  fetchKnowledgeHubBrief: async () => {
    set({ khLoading: true, khError: null });
    try {
      const res = await fetch('/api/knowledge-hub/brief');
      const data = (await res.json()) as {
        ok?: boolean;
        baseUrl?: string;
        brief?: KhTodayBriefDto;
        notes?: Record<string, KhClusterNoteDto>;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.brief) {
        set({
          khConnected: false,
          khBaseUrl: data.baseUrl ?? 'http://localhost:4810',
          khLoading: false,
          khError: data.error ?? `KnowledgeHub unavailable (${res.status})`,
        });
        return;
      }
      set({
        khConnected: true,
        khBaseUrl: data.baseUrl ?? 'http://localhost:4810',
        khBrief: data.brief,
        khNotes: data.notes ?? {},
        khLoading: false,
        khError: null,
      });
    } catch (err) {
      set({
        khConnected: false,
        khLoading: false,
        khError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  syncKnowledgeHub: async (triggerUpstream = false) => {
    set({ khSyncing: true, khError: null });
    try {
      const res = await fetch('/api/knowledge-hub/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ triggerUpstreamSync: triggerUpstream }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        baseUrl?: string;
        syncedCount?: number;
        brief?: KhTodayBriefDto;
        notes?: Record<string, KhClusterNoteDto>;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.brief) {
        throw new Error(data.error ?? `Sync failed (${res.status})`);
      }
      set({
        khConnected: true,
        khBaseUrl: data.baseUrl ?? 'http://localhost:4810',
        khBrief: data.brief,
        khNotes: data.notes ?? {},
        khSyncing: false,
      });
      await get().fetchSources();
      return data.syncedCount ?? 0;
    } catch (err) {
      set({
        khSyncing: false,
        khError: err instanceof Error ? err.message : String(err),
      });
      return 0;
    }
  },

  syncKnowledgeHubTicket: async (ticketId) => {
    const trimmed = ticketId.trim();
    if (!trimmed) return;
    set({ khSyncing: true, khError: null });
    try {
      const res = await fetch('/api/knowledge-hub/sync-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        brief?: KhTodayBriefDto;
        notes?: Record<string, KhClusterNoteDto>;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.brief) {
        throw new Error(data.error ?? `Ticket sync failed (${res.status})`);
      }
      set({
        khConnected: true,
        khBrief: data.brief,
        khNotes: data.notes ?? {},
        khSyncing: false,
      });
      await get().fetchSources();
    } catch (err) {
      set({
        khSyncing: false,
        khError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  updateKhClusterState: async (clusterKey, userState) => {
    try {
      const res = await fetch(
        `/api/knowledge-hub/clusters/${encodeURIComponent(clusterKey)}/state`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_state: userState }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        brief?: KhTodayBriefDto;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.brief) {
        throw new Error(data.error ?? `State update failed (${res.status})`);
      }
      set({ khBrief: data.brief });
    } catch (err) {
      set({ khError: err instanceof Error ? err.message : String(err) });
    }
  },

  saveKhClusterNote: async (clusterKey, content) => {
    try {
      const res = await fetch(
        `/api/knowledge-hub/clusters/${encodeURIComponent(clusterKey)}/note`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        note?: KhClusterNoteDto;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? `Note save failed (${res.status})`);
      }
      if (data.note) {
        set((state) => ({
          khNotes: { ...state.khNotes, [clusterKey]: data.note! },
        }));
      }
    } catch (err) {
      set({ khError: err instanceof Error ? err.message : String(err) });
    }
  },

  askKnowledgeHub: async (question) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    set({ khAskBusy: true, khError: null });
    try {
      const res = await fetch('/api/knowledge-hub/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        response?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? `Work graph query failed (${res.status})`);
      }
      set({ khAskBusy: false, khAskAnswer: data.response ?? '' });
    } catch (err) {
      set({
        khAskBusy: false,
        khError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  generateKhRequirementMd: async (clusterKey, useAi = false) => {
    set({ khReqMdBusy: true, khError: null });
    try {
      const res = await fetch('/api/knowledge-hub/requirement-md', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cluster_key: clusterKey, use_ai: useAi }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        requirement?: { markdown?: string };
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? `Requirement MD failed (${res.status})`);
      }
      const md = data.requirement?.markdown ?? '';
      set((state) => ({
        khReqMdBusy: false,
        khReqMdByCluster: { ...state.khReqMdByCluster, [clusterKey]: md },
      }));
    } catch (err) {
      set({
        khReqMdBusy: false,
        khError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  fetchRealAgents: async () => {
    try {
      const res = await fetch('/api/agy/agents');
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        agyAvailable?: boolean;
        totalConversations?: number;
        agents?: RealAgentDto[];
        state?: { season?: VillageSeason; selectedAgentId?: string | null };
        messageCounts?: Record<string, number>;
      };
      if (!data.ok || !Array.isArray(data.agents)) return;
      set((s) => ({
        realAgents: data.agents!,
        agyAvailable: Boolean(data.agyAvailable),
        agyTotalConversations: data.totalConversations ?? 0,
        villageSeason: data.state?.season ?? s.villageSeason,
        selectedVillageAgentId:
          s.selectedVillageAgentId ??
          data.state?.selectedAgentId ??
          data.agents![0]?.id ??
          null,
        agentChatCounts: data.messageCounts ?? s.agentChatCounts,
      }));
    } catch {
      // ignore transient error
    }
  },

  fetchAgyTranscript: async (conversationId, opts) => {
    if (!conversationId) return;
    const limit =
      opts?.limit ?? get().agyTranscriptLimits[conversationId] ?? 40;
    if (!opts?.silent) {
      set({ agyTranscriptLoading: true });
    }
    try {
      const res = await fetch(
        `/api/agy/transcript/${encodeURIComponent(conversationId)}?limit=${limit}`,
      );
      if (!res.ok) {
        if (!opts?.silent) set({ agyTranscriptLoading: false });
        return;
      }
      const data = (await res.json()) as { ok?: boolean } & AgyTranscriptDto;
      if (!data.ok) {
        if (!opts?.silent) set({ agyTranscriptLoading: false });
        return;
      }
      const prev = get().agyTranscripts[conversationId];
      const unchanged =
        prev &&
        prev.mtimeMs === data.mtimeMs &&
        prev.totalSteps === data.totalSteps &&
        prev.entries.length === data.entries.length;
      if (unchanged) {
        if (!opts?.silent) set({ agyTranscriptLoading: false });
        return;
      }
      set((s) => ({
        agyTranscriptLoading: false,
        agyTranscriptLimits: {
          ...s.agyTranscriptLimits,
          [conversationId]: limit,
        },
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
      if (!opts?.silent) {
        set({ agyTranscriptLoading: false });
      }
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
        if (matched || (payload.activeTurn && !payload.activeTurn.running && payload.activeTurn.error)) {
          nextPending = null;
        }
      }

      const nextAgents = payload.liveStatus
        ? s.realAgents.map((a) =>
            a.id === `agy:${conversationId}`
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
        agyTranscripts: {
          ...s.agyTranscripts,
          [conversationId]: payload,
        },
        agyActiveTurns:
          payload.activeTurn !== undefined
            ? { ...s.agyActiveTurns, [conversationId]: payload.activeTurn }
            : s.agyActiveTurns,
        agyPendingPrompts: {
          ...s.agyPendingPrompts,
          [conversationId]: nextPending,
        },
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
    try {
      await fetch(
        `/api/agy/transcript/${encodeURIComponent(conversationId)}/cancel`,
        { method: 'POST' },
      );
    } catch {
      // ignore
    }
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
      void get().fetchAgyTranscript(convId, {
        limit: get().agyTranscriptLimits[convId] ?? 40,
      });
    }
    try {
      await fetch('/api/village/state', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedAgentId: agentId }),
      });
      const res = await fetch(
        `/api/agents/${encodeURIComponent(agentId)}/messages`,
      );
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          messages?: AgentChatMessageDto[];
        };
        if (data.ok && Array.isArray(data.messages)) {
          set((s) => ({
            agentChatMessages: {
              ...s.agentChatMessages,
              [agentId]: data.messages!,
            },
            agentChatCounts: {
              ...s.agentChatCounts,
              [agentId]: data.messages!.length,
            },
          }));
        }
      }
    } catch {
      // ignore
    }
  },

  closeAgentChat: () => {
    set({ chatDrawerOpen: false });
  },

  setDeckSidebarOpen: (open) => {
    set({ deckSidebarOpen: open });
    try {
      window.localStorage.setItem('vh-deck-open', String(open));
    } catch {
      // Ignore storage errors
    }
  },

  toggleDeckSidebar: () => {
    const next = !get().deckSidebarOpen;
    get().setDeckSidebarOpen(next);
  },

  toggleChatDrawer: () => {
    const s = get();
    if (s.chatDrawerOpen) {
      set({ chatDrawerOpen: false });
      return;
    }
    const targetId = s.selectedVillageAgentId ?? s.realAgents[0]?.id ?? null;
    if (targetId) {
      void s.openAgentChat(targetId);
    } else {
      set({ chatDrawerOpen: true });
    }
  },

  sendVillageAgentMessage: async (agentId, content) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const convId = agentId.startsWith('agy:')
      ? agentId.slice(4)
      : get().realAgents.find((a) => a.id === agentId)?.conversationId;

    if (convId) {
      set((s) => ({
        agentChatError: null,
        agyPendingPrompts: {
          ...s.agyPendingPrompts,
          [convId]: { text: trimmed, sentAtMs: Date.now() },
        },
      }));
      try {
        const res = await fetch(
          `/api/agy/transcript/${encodeURIComponent(convId)}/send`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: trimmed }),
          },
        );
        const data = (await res.json()) as {
          ok?: boolean;
          turn?: AgyActiveTurnDto;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          set((s) => ({
            agentChatError: data.error ?? `Send failed (${res.status})`,
            agyPendingPrompts: { ...s.agyPendingPrompts, [convId]: null },
          }));
          return;
        }
        if (data.turn) {
          set((s) => ({
            agyActiveTurns: { ...s.agyActiveTurns, [convId]: data.turn! },
          }));
        }
      } catch (err) {
        set((s) => ({
          agentChatError: err instanceof Error ? err.message : String(err),
          agyPendingPrompts: { ...s.agyPendingPrompts, [convId]: null },
        }));
      }
      return;
    }

    set({ agentChatSending: true, agentChatError: null });
    try {
      const res = await fetch(
        `/api/agents/${encodeURIComponent(agentId)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: trimmed }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        userMessage?: AgentChatMessageDto;
        agentMessage?: AgentChatMessageDto;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        set((s) => ({
          agentChatSending: false,
          agentChatError: data.error ?? `Send failed (${res.status})`,
          agentChatMessages: data.userMessage
            ? {
                ...s.agentChatMessages,
                [agentId]: [
                  ...(s.agentChatMessages[agentId] ?? []),
                  data.userMessage,
                ],
              }
            : s.agentChatMessages,
        }));
        return;
      }
      set((s) => {
        const prev = s.agentChatMessages[agentId] ?? [];
        const next = [
          ...prev,
          ...(data.userMessage ? [data.userMessage] : []),
          ...(data.agentMessage ? [data.agentMessage] : []),
        ];
        return {
          agentChatSending: false,
          agentChatMessages: { ...s.agentChatMessages, [agentId]: next },
          agentChatCounts: { ...s.agentChatCounts, [agentId]: next.length },
        };
      });
    } catch (err) {
      set({
        agentChatSending: false,
        agentChatError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  setVillageSeason: async (season) => {
    set({ villageSeason: season });
    try {
      await fetch('/api/village/state', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ season }),
      });
    } catch {
      // ignore
    }
  },

  updateVillageAgentPos: async (agentId, posX, posY) => {
    set((s) => ({
      realAgents: s.realAgents.map((a) =>
        a.id === agentId ? { ...a, posX, posY } : a,
      ),
    }));
    try {
      await fetch('/api/village/state', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentPatch: { id: agentId, posX, posY } }),
      });
    } catch {
      // ignore
    }
  },

  renameVillageAgent: async (agentId, rawName) => {
    const trimmed = rawName.trim().slice(0, 80);
    set((s) => ({
      realAgents: s.realAgents.map((a) =>
        a.id === agentId
          ? {
              ...a,
              name: trimmed || a.originalTitle || a.name,
              customName: trimmed || undefined,
            }
          : a,
      ),
    }));
    try {
      const res = await fetch(`/api/agents/${encodeURIComponent(agentId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed || null }),
      });
      if (!res.ok) {
        void get().fetchRealAgents();
        return false;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        agent?: { name?: string };
      };
      if (data.ok && data.agent?.name) {
        set((s) => ({
          realAgents: s.realAgents.map((a) =>
            a.id === agentId
              ? {
                  ...a,
                  name: data.agent!.name!,
                  customName: trimmed || undefined,
                }
              : a,
          ),
        }));
      }
      return Boolean(data.ok);
    } catch {
      void get().fetchRealAgents();
      return false;
    }
  },

  setVillageAgentSprite: async (agentId, spriteId) => {
    const champName = LOL_CHAMPIONS.find((c) => c.id === spriteId)?.name;
    set((s) => ({
      realAgents: s.realAgents.map((a) =>
        a.id === agentId
          ? { ...a, spriteId, occupation: champName ?? a.occupation }
          : a,
      ),
    }));
    try {
      const res = await fetch(`/api/agents/${encodeURIComponent(agentId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spriteId }),
      });
      if (!res.ok) {
        void get().fetchRealAgents();
        return false;
      }
      return true;
    } catch {
      void get().fetchRealAgents();
      return false;
    }
  },

  setTourActive: (open) => {
    set({ tourActive: open });
  },
}));
