import type {
  AgentRun,
  DashboardSnapshot,
  PendingAction,
} from '@virtual-office/shared-types';

export type RoomId =
  | 'engineering'
  | 'vcs'
  | 'approval'
  | 'comms'
  | 'lounge'
  | 'media';

export type AgentActivityState =
  | 'working'
  | 'waiting_approval'
  | 'needs_input'
  | 'needs_config'
  | 'blocked_error'
  | 'idle';

export interface AgentStatusMeta {
  label: string;
  shortLabel: string;
  moodlet: string;
  needsUser: boolean;
  hex: string;
  threeHex: number;
  threeEmissive: number;
  bubbleBg: string;
  bubbleBorder: string;
  bubbleText: string;
  badgeTone: 'brand' | 'warning' | 'info' | 'danger' | 'success' | 'neutral';
}

export const AGENT_STATUS_META: Record<AgentActivityState, AgentStatusMeta> = {
  waiting_approval: {
    label: 'Needs Approval',
    shortLabel: 'Approval',
    moodlet: 'Awaiting Sign-off',
    needsUser: true,
    hex: '#FF385C',
    threeHex: 0xff385c,
    threeEmissive: 0xe11d48,
    bubbleBg: '#FFF1F3',
    bubbleBorder: '#FF385C',
    bubbleText: '#BE123C',
    badgeTone: 'brand',
  },
  needs_input: {
    label: 'Needs Input',
    shortLabel: 'Input',
    moodlet: 'Has a Question',
    needsUser: true,
    hex: '#F59E0B',
    threeHex: 0xf59e0b,
    threeEmissive: 0xd97706,
    bubbleBg: '#FFFBEB',
    bubbleBorder: '#F59E0B',
    bubbleText: '#92400E',
    badgeTone: 'warning',
  },
  needs_config: {
    label: 'Needs Setup',
    shortLabel: 'Setup',
    moodlet: 'Missing Token / Key',
    needsUser: true,
    hex: '#8B5CF6',
    threeHex: 0x8b5cf6,
    threeEmissive: 0x7c3aed,
    bubbleBg: '#F5F3FF',
    bubbleBorder: '#8B5CF6',
    bubbleText: '#5B21B6',
    badgeTone: 'info',
  },
  blocked_error: {
    label: 'Blocked / Error',
    shortLabel: 'Blocked',
    moodlet: 'Blocked — Needs Help',
    needsUser: true,
    hex: '#DC2626',
    threeHex: 0xdc2626,
    threeEmissive: 0xb91c1c,
    bubbleBg: '#FEF2F2',
    bubbleBorder: '#DC2626',
    bubbleText: '#991B1B',
    badgeTone: 'danger',
  },
  working: {
    label: 'Working',
    shortLabel: 'Working',
    moodlet: 'Focused · In Flow',
    needsUser: false,
    hex: '#22D43B',
    threeHex: 0x22d43b,
    threeEmissive: 0x16a34a,
    bubbleBg: '#ECFDF5',
    bubbleBorder: '#22D43B',
    bubbleText: '#065F46',
    badgeTone: 'success',
  },
  idle: {
    label: 'Idle',
    shortLabel: 'Idle',
    moodlet: 'Relaxed · Café Break',
    needsUser: false,
    hex: '#38BDF8',
    threeHex: 0x38bdf8,
    threeEmissive: 0x0284c7,
    bubbleBg: '#FFFFFF',
    bubbleBorder: '#DDDDDD',
    bubbleText: '#222222',
    badgeTone: 'neutral',
  },
};

export interface Point {
  x: number;
  y: number;
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  subtitle: string;
  bounds: { x: number; y: number; w: number; h: number };
  doorway: Point;
  corridorPoint: Point;
  roamSpots: Point[];
}

export type CharacterAccessory =
  | 'glasses_laptop'
  | 'earrings_clipboard'
  | 'headset_mug'
  | 'beret_glasses_satchel'
  | 'cap_headphones_camera'
  | 'glasses_book';

export interface StaffPersona {
  id: string;
  displayName: string;
  role: string;
  bio: string;
  serviceName: string;
  homeRoom: RoomId;
  homeSpot: Point;
  defaultTask: string;
  heightScale: number;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  accentColor: string;
  hairColor: string;
  skinColor: string;
  hairStyle: 'short' | 'bob' | 'wave' | 'fade' | 'curl' | 'bun';
  accessory: CharacterAccessory;
}

export interface AgentIntent {
  persona: StaffPersona;
  state: AgentActivityState;
  targetRoom: RoomId;
  targetSpot: Point;
  bubble: string;
  needDetail: string | null;
  activeRun: AgentRun | null;
  pendingAction: PendingAction | null;
}

export interface ManualAgentNeed {
  state: 'needs_input' | 'needs_config' | 'blocked_error';
  reason: string;
}

export interface DeriveIntentContext {
  envValues?: Record<string, string>;
  omniRouteOk?: boolean;
  failedChatAgents?: Record<string, string>;
  manualNeeds?: Record<string, ManualAgentNeed>;
  dismissedConfigAgents?: Record<string, boolean>;
}

export interface AgentSimEntity {
  id: string;
  x: number;
  y: number;
  waypoints: Point[];
  walkPhase: number;
  facing: 1 | -1;
  isMoving: boolean;
  currentRoom: RoomId;
  nextIdleMoveAt: number;
  idleSpotIndex: number;
}

export const CORRIDOR_Y = 274;

export const STUDIO_ROOMS: Record<RoomId, RoomDefinition> = {
  engineering: {
    id: 'engineering',
    name: 'Engineering Bay',
    subtitle: 'Git Worktrees & Claude CLI',
    bounds: { x: 24, y: 24, w: 300, h: 220 },
    doorway: { x: 174, y: 244 },
    corridorPoint: { x: 174, y: CORRIDOR_Y },
    roamSpots: [
      { x: 110, y: 136 },
      { x: 234, y: 136 },
      { x: 174, y: 196 },
    ],
  },
  vcs: {
    id: 'vcs',
    name: 'PR & VCS Studio',
    subtitle: 'Bitbucket Diffs & Reviews',
    bounds: { x: 344, y: 24, w: 280, h: 220 },
    doorway: { x: 484, y: 244 },
    corridorPoint: { x: 484, y: CORRIDOR_Y },
    roamSpots: [
      { x: 484, y: 136 },
      { x: 430, y: 190 },
      { x: 540, y: 190 },
    ],
  },
  approval: {
    id: 'approval',
    name: 'HITL Approval Glassroom',
    subtitle: 'Human Gate & Sign-off',
    bounds: { x: 644, y: 24, w: 292, h: 220 },
    doorway: { x: 774, y: 244 },
    corridorPoint: { x: 774, y: CORRIDOR_Y },
    roamSpots: [
      { x: 735, y: 148 },
      { x: 825, y: 148 },
      { x: 780, y: 194 },
    ],
  },
  comms: {
    id: 'comms',
    name: 'Comms Reception',
    subtitle: 'Telegram, Zalo & Messenger',
    bounds: { x: 24, y: 304, w: 290, h: 212 },
    doorway: { x: 174, y: 304 },
    corridorPoint: { x: 174, y: CORRIDOR_Y },
    roamSpots: [
      { x: 114, y: 416 },
      { x: 224, y: 416 },
      { x: 168, y: 360 },
    ],
  },
  lounge: {
    id: 'lounge',
    name: 'Knowledge Hub & Espresso Atelier',
    subtitle: 'Library, Playbooks & Reading Nook',
    bounds: { x: 334, y: 304, w: 296, h: 212 },
    doorway: { x: 484, y: 304 },
    corridorPoint: { x: 484, y: CORRIDOR_Y },
    roamSpots: [
      { x: 414, y: 392 },
      { x: 534, y: 428 },
      { x: 432, y: 454 },
      { x: 468, y: 466 },
    ],
  },
  media: {
    id: 'media',
    name: 'Media Production Suite',
    subtitle: '9:16 Render & Whisper',
    bounds: { x: 650, y: 304, w: 286, h: 212 },
    doorway: { x: 774, y: 304 },
    corridorPoint: { x: 774, y: CORRIDOR_Y },
    roamSpots: [
      { x: 792, y: 416 },
      { x: 726, y: 382 },
      { x: 846, y: 458 },
    ],
  },
};

export const STAFF_ROSTER: StaffPersona[] = [
  {
    id: 'claude-code-worker',
    displayName: 'Claude',
    role: 'Senior Code Runner',
    bio: 'Lives in isolated Git worktrees, wears studio glasses & a charcoal hoodie.',
    serviceName: 'code-runner-worker',
    homeRoom: 'engineering',
    homeSpot: { x: 110, y: 136 },
    defaultTask: 'Implement OAuth refresh in isolated worktree',
    heightScale: 1.06,
    shirtColor: '#2B2D33',
    pantsColor: '#1E2430',
    shoeColor: '#FFFFFF',
    accentColor: '#60A5FA',
    hairColor: '#3B2F2F',
    skinColor: '#F2C9A0',
    hairStyle: 'short',
    accessory: 'glasses_laptop',
  },
  {
    id: 'claude-pr-reviewer',
    displayName: 'Aria',
    role: 'PR & Bitbucket Reviewer',
    bio: 'Spots edge cases in diffs; carries her signature coral review clipboard.',
    serviceName: 'vcs-bitbucket-mcp',
    homeRoom: 'vcs',
    homeSpot: { x: 484, y: 136 },
    defaultTask: 'Audit Bitbucket PR diff & draft inline review',
    heightScale: 0.97,
    shirtColor: '#FF385C',
    pantsColor: '#26262B',
    shoeColor: '#222222',
    accentColor: '#F59E0B',
    hairColor: '#1F1B24',
    skinColor: '#F6D5B8',
    hairStyle: 'bob',
    accessory: 'earrings_clipboard',
  },
  {
    id: 'telegram-concierge',
    displayName: 'Kai',
    role: 'Telegram HITL Concierge',
    bio: 'Always on headset with a fresh espresso, routing approvals & voice notes.',
    serviceName: 'telegram-hub',
    homeRoom: 'comms',
    homeSpot: { x: 114, y: 416 },
    defaultTask: 'Route Telegram voice notes & approval cards',
    heightScale: 1.01,
    shirtColor: '#15803D',
    pantsColor: '#4B453F',
    shoeColor: '#F5F5F4',
    accentColor: '#22C55E',
    hairColor: '#2C221E',
    skinColor: '#E8BA92',
    hairStyle: 'fade',
    accessory: 'headset_mug',
  },
  {
    id: 'comms-triage-lead',
    displayName: 'Mina',
    role: 'Comms Triage Lead',
    bio: 'Curates Zalo & Messenger threads in her ochre blazer and coral beret.',
    serviceName: 'comms-bridge',
    homeRoom: 'comms',
    homeSpot: { x: 224, y: 416 },
    defaultTask: 'Normalize Zalo & Messenger threads for digest',
    heightScale: 0.95,
    shirtColor: '#D97706',
    pantsColor: '#292524',
    shoeColor: '#78350F',
    accentColor: '#FF385C',
    hairColor: '#3E2723',
    skinColor: '#F5CFA8',
    hairStyle: 'wave',
    accessory: 'beret_glasses_satchel',
  },
  {
    id: 'media-producer',
    displayName: 'Leo',
    role: 'Vertical Media Producer',
    bio: 'Cuts silence & burns 9:16 captions with his cinema camera & backwards cap.',
    serviceName: 'media-worker',
    homeRoom: 'media',
    homeSpot: { x: 792, y: 416 },
    defaultTask: 'Trim silence & burn 9:16 .ass captions',
    heightScale: 1.03,
    shirtColor: '#0066CC',
    pantsColor: '#1F2937',
    shoeColor: '#E5E7EB',
    accentColor: '#38BDF8',
    hairColor: '#4A3728',
    skinColor: '#DFAC82',
    hairStyle: 'curl',
    accessory: 'cap_headphones_camera',
  },
  {
    id: 'knowledge-librarian',
    displayName: 'Sage',
    role: 'Knowledge Librarian',
    bio: 'Curates studio playbooks, architecture decisions & runbooks in the oak library.',
    serviceName: 'knowledge-hub',
    homeRoom: 'lounge',
    homeSpot: { x: 432, y: 454 },
    defaultTask: 'Index architecture decisions & update team playbooks',
    heightScale: 0.99,
    shirtColor: '#7C3AED',
    pantsColor: '#2D2A32',
    shoeColor: '#EFE7DC',
    accentColor: '#F59E0B',
    hairColor: '#4A2C2A',
    skinColor: '#F1C6A4',
    hairStyle: 'bun',
    accessory: 'glasses_book',
  },
];

export function detectRoomAtPoint(pt: Point): RoomId {
  for (const room of Object.values(STUDIO_ROOMS)) {
    const { x, y, w, h } = room.bounds;
    if (pt.x >= x && pt.x <= x + w && pt.y >= y && pt.y <= y + h) {
      return room.id;
    }
  }
  return 'lounge';
}

export function computePath(
  from: Point,
  fromRoom: RoomId,
  to: Point,
  toRoom: RoomId,
): Point[] {
  if (fromRoom === toRoom) {
    return [to];
  }

  const startRoom = STUDIO_ROOMS[fromRoom];
  const endRoom = STUDIO_ROOMS[toRoom];

  const path: Point[] = [];
  if (Math.hypot(from.x - startRoom.doorway.x, from.y - startRoom.doorway.y) > 8) {
    path.push(startRoom.doorway);
  }
  path.push(startRoom.corridorPoint);
  if (
    Math.hypot(
      startRoom.corridorPoint.x - endRoom.corridorPoint.x,
      startRoom.corridorPoint.y - endRoom.corridorPoint.y,
    ) > 4
  ) {
    path.push(endRoom.corridorPoint);
  }
  path.push(endRoom.doorway);
  path.push(to);
  return path;
}

function truncateBubble(text: string, maxLen = 28): string {
  if (text.length <= maxLen) {
    return text;
  }
  return `${text.slice(0, maxLen - 1)}…`;
}

const IDLE_QUIPS = [
  'Sipping espresso',
  'Ready for tasks',
  'Checking queue',
  'Taking a stretch',
];

export function deriveAgentIntents(
  snapshot: DashboardSnapshot | null,
  ctx?: DeriveIntentContext,
): AgentIntent[] {
  const activeRuns = (snapshot?.agentRuns ?? []).filter(
    (r) =>
      r.status === 'running' ||
      r.status === 'queued' ||
      r.status === 'waiting_approval',
  );
  const pendingActions = (snapshot?.pendingActions ?? []).filter(
    (a) => a.status === 'pending',
  );

  const approvalSpots = STUDIO_ROOMS.approval.roamSpots;
  let approvalSpotCursor = 0;

  return STAFF_ROSTER.map((persona, index) => {
    const matchingRun =
      activeRuns.find(
        (r) =>
          r.agentName === persona.id || r.serviceName === persona.serviceName,
      ) ?? null;

    const matchingPending =
      pendingActions.find((a) => {
        if (a.sourceService === persona.serviceName) {
          return true;
        }
        if (
          persona.id === 'claude-pr-reviewer' &&
          (a.sourceService === 'hq-simulator' ||
            a.actionType.startsWith('bitbucket.'))
        ) {
          return true;
        }
        if (
          persona.id === 'telegram-concierge' &&
          a.sourceService === 'telegram-hub-simulator'
        ) {
          return true;
        }
        return false;
      }) ?? null;

    if (matchingPending || matchingRun?.status === 'waiting_approval') {
      const spot =
        approvalSpots[approvalSpotCursor % approvalSpots.length] ??
        STUDIO_ROOMS.approval.roamSpots[0]!;
      approvalSpotCursor += 1;

      return {
        persona,
        state: 'waiting_approval',
        targetRoom: 'approval',
        targetSpot: spot,
        bubble: matchingPending
          ? truncateBubble(`Need OK: ${matchingPending.title}`, 26)
          : 'Waiting for your OK!',
        needDetail:
          matchingPending?.title ??
          'Waiting for your sign-off in the Approval Glassroom.',
        activeRun: matchingRun,
        pendingAction: matchingPending,
      };
    }

    const manualNeed = ctx?.manualNeeds?.[persona.id];
    if (manualNeed) {
      return {
        persona,
        state: manualNeed.state,
        targetRoom: persona.homeRoom,
        targetSpot: persona.homeSpot,
        bubble: truncateBubble(manualNeed.reason, 26),
        needDetail: manualNeed.reason,
        activeRun: matchingRun,
        pendingAction: null,
      };
    }

    const failedChatError = ctx?.failedChatAgents?.[persona.id];
    const latestRun = (snapshot?.agentRuns ?? []).find(
      (r) => r.agentName === persona.id || r.serviceName === persona.serviceName,
    );
    if (failedChatError || (!matchingRun && latestRun?.status === 'failed')) {
      const reason =
        failedChatError ??
        `Task failed: ${latestRun?.taskTitle ?? 'Check OmniRoute or logs'}`;
      return {
        persona,
        state: 'blocked_error',
        targetRoom: persona.homeRoom,
        targetSpot: persona.homeSpot,
        bubble: truncateBubble(`Blocked: ${reason}`, 26),
        needDetail: reason,
        activeRun: null,
        pendingAction: null,
      };
    }

    if (
      persona.id === 'comms-triage-lead' &&
      !matchingRun &&
      (snapshot?.inboxMessages ?? []).some(
        (m) => m.direction === 'inbound' && m.triageStatus === 'unread',
      )
    ) {
      const unreadInbound = (snapshot?.inboxMessages ?? []).filter(
        (m) => m.direction === 'inbound' && m.triageStatus === 'unread',
      );
      const latestInbound = unreadInbound[0];
      const reason = latestInbound
        ? `${unreadInbound.length} unread (${latestInbound.platform.toUpperCase()}): ${latestInbound.body}`
        : 'Unread notification waiting for triage.';
      return {
        persona,
        state: 'needs_input',
        targetRoom: persona.homeRoom,
        targetSpot: persona.homeSpot,
        bubble: truncateBubble(
          `${unreadInbound.length} ${latestInbound?.platform ?? 'inbox'} unread`,
          26,
        ),
        needDetail: reason,
        activeRun: null,
        pendingAction: null,
      };
    }

    if (
      persona.id === 'telegram-concierge' &&
      !matchingRun &&
      ctx?.envValues &&
      !(ctx.envValues['TELEGRAM_BOT_TOKEN'] ?? '').trim() &&
      !ctx.dismissedConfigAgents?.[persona.id]
    ) {
      return {
        persona,
        state: 'needs_config',
        targetRoom: persona.homeRoom,
        targetSpot: persona.homeSpot,
        bubble: 'Need Telegram Bot Token',
        needDetail:
          'Add TELEGRAM_BOT_TOKEN in Environment (.env) so Kai can push HITL cards.',
        activeRun: null,
        pendingAction: null,
      };
    }

    if (matchingRun) {
      return {
        persona,
        state: 'working',
        targetRoom: persona.homeRoom,
        targetSpot: persona.homeSpot,
        bubble: truncateBubble(matchingRun.taskTitle, 28),
        needDetail: null,
        activeRun: matchingRun,
        pendingAction: null,
      };
    }

    return {
      persona,
      state: 'idle',
      targetRoom: persona.homeRoom,
      targetSpot: persona.homeSpot,
      bubble: IDLE_QUIPS[index % IDLE_QUIPS.length] ?? 'Standing by',
      needDetail: null,
      activeRun: null,
      pendingAction: null,
    };
  });
}

export function createInitialEntities(): Record<string, AgentSimEntity> {
  const entities: Record<string, AgentSimEntity> = {};
  const now = performance.now();

  STAFF_ROSTER.forEach((persona, index) => {
    entities[persona.id] = {
      id: persona.id,
      x: persona.homeSpot.x,
      y: persona.homeSpot.y,
      waypoints: [],
      walkPhase: index * 1.1,
      facing: index % 2 === 0 ? 1 : -1,
      isMoving: false,
      currentRoom: persona.homeRoom,
      nextIdleMoveAt: now + 9000 + index * 2500,
      idleSpotIndex: 0,
    };
  });

  return entities;
}
