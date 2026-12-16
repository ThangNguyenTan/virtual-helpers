import {
  Badge,
  Button,
  MarkdownContent,
  SectionHeader,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  BookOpen,
  Box,
  Check,
  CheckCircle2,
  Coffee,
  ExternalLink,
  Map as MapIcon,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useHqStore } from '@virtual-office/hq-state';
import { StardewVillageCanvas } from './StardewVillageCanvas.js';
import { VirtualOffice3D } from './VirtualOffice3D.js';
import {
  AGENT_STATUS_META,
  type AgentActivityState,
  type AgentIntent,
  type AgentSimEntity,
  computePath,
  createInitialEntities,
  deriveAgentIntents,
  detectRoomAtPoint,
  type ManualAgentNeed,
  type Point,
  type RoomId,
  STAFF_ROSTER,
  STUDIO_ROOMS,
} from './floorEngine.js';

const WALK_SPEED_PX_PER_SEC = 96;

interface DeskProps {
  x: number;
  y: number;
  active: boolean;
  label?: string;
}

function OakDesk({ x, y, active, label }: DeskProps) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Chair behind desk */}
      <rect
        x={-14}
        y={10}
        width={28}
        height={16}
        rx={7}
        fill="#E9E4DD"
        stroke="#D4CEC5"
        strokeWidth={1}
      />
      {/* Desk surface */}
      <rect
        x={-34}
        y={-28}
        width={68}
        height={32}
        rx={8}
        fill="#E8D2B8"
        stroke="#D2B696"
        strokeWidth={1.2}
      />
      {/* Dual/Wide Monitor */}
      <rect
        x={-22}
        y={-22}
        width={44}
        height={16}
        rx={4}
        fill={active ? '#1E293B' : '#3A3A3A'}
      />
      {active ? (
        <g>
          <rect x={-18} y={-18} width={22} height={3} rx={1.5} fill="#34D399" />
          <rect x={-18} y={-13} width={30} height={3} rx={1.5} fill="#60A5FA" />
        </g>
      ) : (
        <rect x={-16} y={-15} width={32} height={2} rx={1} fill="#6B7280" />
      )}
      {label ? (
        <text
          x={0}
          y={-33}
          textAnchor="middle"
          fontSize={9}
          fontWeight={600}
          fill="#8C7B6B"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

interface CharacterProps {
  intent: AgentIntent;
  entity: AgentSimEntity;
  isSelected: boolean;
  showBubbles: boolean;
  onSelect: () => void;
}

function AgentCharacter({
  intent,
  entity,
  isSelected,
  showBubbles,
  onSelect,
}: CharacterProps) {
  const { persona, state, bubble } = intent;
  const meta = AGENT_STATUS_META[state];
  const isMoving = entity.isMoving;
  const isWorking = !isMoving && state === 'working';

  const legOffset = isMoving ? Math.sin(entity.walkPhase) * 4.5 : 0;
  const armSwing = isMoving ? Math.cos(entity.walkPhase) * 4 : 0;
  const typingBounce = isWorking
    ? Math.abs(Math.sin(entity.walkPhase * 1.4)) * 1.6
    : 0;
  const headBob = isMoving ? Math.abs(Math.sin(entity.walkPhase)) * 1.8 : 0;
  const isSeated2D =
    !isMoving &&
    !meta.needsUser &&
    Math.hypot(entity.x - persona.homeSpot.x, entity.y - persona.homeSpot.y) <
      14;

  return (
    <g
      transform={`translate(${entity.x}, ${entity.y})`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{ cursor: 'pointer' }}
    >
      {/* Selection or Need-Attention Halo */}
      {meta.needsUser ? (
        <circle
          cx={0}
          cy={-14}
          r={24}
          fill={meta.hex}
          fillOpacity={0.16}
          stroke={meta.hex}
          strokeWidth={2}
        />
      ) : isSelected ? (
        <circle
          cx={0}
          cy={-14}
          r={24}
          fill="none"
          stroke={meta.hex}
          strokeWidth={2.2}
          strokeDasharray="4 3"
        />
      ) : null}

      {/* Faceted Sims Plumbob Crystal */}
      <g transform="translate(0, -45)">
        <polygon
          points="0,-11 6,0 0,11 -6,0"
          fill={meta.hex}
          stroke="#FFFFFF"
          strokeWidth={1}
        />
        <polygon
          points="0,-11 6,0 0,0"
          fill="#FFFFFF"
          fillOpacity={0.28}
        />
      </g>

      {/* Ground Shadow */}
      <ellipse cx={0} cy={8} rx={12} ry={4.5} fill="#000000" fillOpacity={0.12} />

      {/* Animated Legs */}
      <g
        transform={`translate(0, ${
          (isSeated2D ? 3 : 0) - typingBounce * 0.4
        })`}
      >
        <rect
          x={-6}
          y={-2 + legOffset}
          width={4.5}
          height={isSeated2D ? 5 : 9}
          rx={2.2}
          fill="#2B2B2B"
        />
        <rect
          x={1.5}
          y={-2 - legOffset}
          width={4.5}
          height={isSeated2D ? 5 : 9}
          rx={2.2}
          fill="#2B2B2B"
        />

        {/* Torso / Shirt */}
        <rect
          x={-9}
          y={-18}
          width={18}
          height={17}
          rx={7}
          fill={persona.shirtColor}
        />

        {/* Animated Arms */}
        <rect
          x={-12.5}
          y={-16 + armSwing - typingBounce}
          width={4}
          height={11}
          rx={2}
          fill={persona.shirtColor}
        />
        <rect
          x={8.5}
          y={-16 - armSwing - typingBounce}
          width={4}
          height={11}
          rx={2}
          fill={persona.shirtColor}
        />

        {/* Head */}
        <g transform={`translate(0, ${-headBob})`}>
          <circle cx={0} cy={-27} r={9.5} fill={persona.skinColor} />

          {/* Hair Styles */}
          {persona.hairStyle === 'bob' ? (
            <path
              d="M-10,-27 C-10,-39 10,-39 10,-27 L10,-21 L7,-21 L7,-28 L-7,-28 L-7,-21 L-10,-21 Z"
              fill={persona.hairColor}
            />
          ) : persona.hairStyle === 'wave' ? (
            <path
              d="M-10,-26 C-10,-39 10,-39 10,-26 C10,-21 8,-19 6,-20 L6,-29 L-6,-29 L-6,-20 C-8,-19 -10,-21 -10,-26 Z"
              fill={persona.hairColor}
            />
          ) : persona.hairStyle === 'curl' ? (
            <path
              d="M-9,-30 C-10,-38 10,-38 9,-30 C11,-28 8,-25 6,-28 L-6,-28 C-8,-25 -11,-28 -9,-30 Z"
              fill={persona.hairColor}
            />
          ) : (
            <path
              d="M-9.5,-28 C-9.5,-38 9.5,-38 9.5,-28 C6,-31 -6,-31 -9.5,-28 Z"
              fill={persona.hairColor}
            />
          )}

          {/* Eyes */}
          <circle cx={-3 * entity.facing + 0.5} cy={-26} r={1.1} fill="#222222" />
          <circle cx={3 * entity.facing + 0.5} cy={-26} r={1.1} fill="#222222" />
        </g>
      </g>

      {/* Name Tag */}
      <g transform="translate(0, 21)">
        <rect
          x={-24}
          y={-8}
          width={48}
          height={15}
          rx={7.5}
          fill="#FFFFFF"
          stroke={isSelected ? '#222222' : '#EBEBEB'}
          strokeWidth={1}
        />
        <text
          x={0}
          y={2.5}
          textAnchor="middle"
          fontSize={9.5}
          fontWeight={700}
          fill="#222222"
        >
          {persona.displayName}
        </text>
      </g>

      {/* Speech Bubble */}
      {showBubbles ? (
        <g transform="translate(0, -68)">
          <rect
            x={-68}
            y={-18}
            width={136}
            height={22}
            rx={11}
            fill={meta.bubbleBg}
            stroke={meta.bubbleBorder}
            strokeWidth={1.2}
          />
          <text
            x={0}
            y={-4}
            textAnchor="middle"
            fontSize={9}
            fontWeight={600}
            fill={meta.bubbleText}
          >
            {meta.needsUser ? `${meta.shortLabel}: ${bubble}` : bubble}
          </text>
        </g>
      ) : null}
    </g>
  );
}

export function VirtualOfficeStudio({
  fullPage = false,
}: {
  fullPage?: boolean;
}) {
  if (fullPage) {
    return <StardewVillageCanvas />;
  }
  const {
    snapshot,
    knowledgeDocs,
    envState,
    omniRouteStatus,
    agentChatBusyId,
    agentChatReplies,
    sendAgentPrompt,
    simulateAgentTask,
    simulateApproval,
    decideAction,
    actionBusyId,
    setSelectedActionId,
    setSelectedDocId,
    setActiveView,
  } = useHqStore();

  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    STAFF_ROSTER[0]!.id,
  );
  const [viewDimension, setViewDimension] = useState<'3d' | '2d'>('3d');
  const [showBubbles, setShowBubbles] = useState(true);
  const [busyOfficeLoading, setBusyOfficeLoading] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [promptText, setPromptText] = useState('');
  const [useRagForPrompt, setUseRagForPrompt] = useState(true);
  const [manualNeeds, setManualNeeds] = useState<
    Record<string, ManualAgentNeed>
  >({});
  const [dismissedConfigAgents, setDismissedConfigAgents] = useState<
    Record<string, boolean>
  >({});

  const failedChatAgents = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [agentId, entry] of Object.entries(agentChatReplies)) {
      if (!entry.ok && entry.error) {
        map[agentId] = entry.error;
      }
    }
    return map;
  }, [agentChatReplies]);

  const intents = useMemo(
    () =>
      deriveAgentIntents(snapshot, {
        envValues: envState?.values,
        omniRouteOk: Boolean(omniRouteStatus?.ok),
        failedChatAgents,
        manualNeeds,
        dismissedConfigAgents,
      }),
    [
      snapshot,
      envState?.values,
      omniRouteStatus?.ok,
      failedChatAgents,
      manualNeeds,
      dismissedConfigAgents,
    ],
  );
  const intentsRef = useRef<AgentIntent[]>(intents);
  intentsRef.current = intents;

  const entitiesRef = useRef<Record<string, AgentSimEntity>>(
    createInitialEntities(),
  );
  const manualTargetRef = useRef<
    Record<string, { point: Point; room: RoomId; expiresAt: number }>
  >({});

  const [, setRenderTick] = useState(0);

  // Route agents whenever their derived SQLite intent changes
  useEffect(() => {
    const now = performance.now();
    for (const intent of intents) {
      const entity = entitiesRef.current[intent.persona.id];
      if (!entity) {
        continue;
      }

      const manual = manualTargetRef.current[intent.persona.id];
      if (manual && manual.expiresAt > now) {
        continue;
      }

      if (intent.state !== 'idle') {
        const dist = Math.hypot(
          entity.x - intent.targetSpot.x,
          entity.y - intent.targetSpot.y,
        );
        const lastWp = entity.waypoints[entity.waypoints.length - 1];
        const alreadyHeadingThere =
          lastWp &&
          Math.hypot(
            lastWp.x - intent.targetSpot.x,
            lastWp.y - intent.targetSpot.y,
          ) < 6;

        if (dist > 6 && !alreadyHeadingThere) {
          entity.waypoints = computePath(
            { x: entity.x, y: entity.y },
            entity.currentRoom,
            intent.targetSpot,
            intent.targetRoom,
          );
        }
      }
    }
  }, [intents]);

  // 60fps requestAnimationFrame walking & typing animation loop
  const viewDimensionRef = useRef(viewDimension);
  viewDimensionRef.current = viewDimension;

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiSync = 0;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const currentIntents = intentsRef.current;
      for (const intent of currentIntents) {
        const entity = entitiesRef.current[intent.persona.id];
        if (!entity) {
          continue;
        }

        // Idle wandering within home office with occasional espresso break
        if (
          intent.state === 'idle' &&
          entity.waypoints.length === 0 &&
          now >= entity.nextIdleMoveAt
        ) {
          const manual = manualTargetRef.current[intent.persona.id];
          if (!manual || manual.expiresAt <= now) {
            entity.idleSpotIndex = (entity.idleSpotIndex + 1) % 4;
            const takeCoffeeBreak = entity.idleSpotIndex === 3;
            const nextRoom: RoomId = takeCoffeeBreak
              ? 'lounge'
              : intent.persona.homeRoom;
            const roomSpots = STUDIO_ROOMS[nextRoom].roamSpots;
            const nextSpot =
              entity.idleSpotIndex === 0
                ? intent.persona.homeSpot
                : roomSpots[entity.idleSpotIndex % roomSpots.length] ??
                  intent.persona.homeSpot;

            entity.waypoints = computePath(
              { x: entity.x, y: entity.y },
              entity.currentRoom,
              nextSpot,
              nextRoom,
            );
            entity.nextIdleMoveAt = now + 8000 + Math.random() * 6000;
          }
        }

        if (entity.waypoints.length > 0) {
          const nextWp = entity.waypoints[0]!;
          const dx = nextWp.x - entity.x;
          const dy = nextWp.y - entity.y;
          const dist = Math.hypot(dx, dy);
          const stepDist = WALK_SPEED_PX_PER_SEC * dt;

          entity.isMoving = true;
          entity.walkPhase += dt * 11;
          if (Math.abs(dx) > 1) {
            entity.facing = dx >= 0 ? 1 : -1;
          }

          if (dist <= stepDist) {
            entity.x = nextWp.x;
            entity.y = nextWp.y;
            entity.waypoints.shift();
            entity.currentRoom = detectRoomAtPoint({ x: entity.x, y: entity.y });
          } else {
            entity.x += (dx / dist) * stepDist;
            entity.y += (dy / dist) * stepDist;
          }
        } else {
          entity.isMoving = false;
          entity.currentRoom = detectRoomAtPoint({ x: entity.x, y: entity.y });
          if (intent.state === 'working') {
            entity.walkPhase += dt * 8;
          }
        }
      }

      if (viewDimensionRef.current === '2d' || now - lastUiSync > 220) {
        lastUiSync = now;
        setRenderTick((t) => (t + 1) % 100000);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const selectedIntent =
    intents.find((i) => i.persona.id === selectedAgentId) ?? intents[0]!;
  const selectedEntity = entitiesRef.current[selectedIntent.persona.id];

  const walkSelectedTo = (roomId: RoomId, targetPt: Point) => {
    if (!selectedEntity) {
      return;
    }
    const room = STUDIO_ROOMS[roomId];
    const clampedX = Math.max(
      room.bounds.x + 28,
      Math.min(room.bounds.x + room.bounds.w - 28, targetPt.x),
    );
    const clampedY = Math.max(
      room.bounds.y + 48,
      Math.min(room.bounds.y + room.bounds.h - 24, targetPt.y),
    );

    manualTargetRef.current[selectedIntent.persona.id] = {
      point: { x: clampedX, y: clampedY },
      room: roomId,
      expiresAt: performance.now() + 9000,
    };
    selectedEntity.waypoints = computePath(
      { x: selectedEntity.x, y: selectedEntity.y },
      selectedEntity.currentRoom,
      { x: clampedX, y: clampedY },
      roomId,
    );
  };

  const handleRoomClick = (roomId: RoomId, e: React.MouseEvent<SVGRectElement>) => {
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg || !selectedEntity) {
      return;
    }
    const rect = svg.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 960;
    const clickY = ((e.clientY - rect.top) / rect.height) * 540;
    walkSelectedTo(roomId, { x: clickX, y: clickY });
  };

  const handleBusyOffice = async () => {
    setBusyOfficeLoading(true);
    try {
      await simulateAgentTask({
        agentName: 'claude-code-worker',
        serviceName: 'code-runner-worker',
        taskTitle: 'Implement OAuth token refresh in isolated worktree',
        status: 'running',
      });
      await simulateAgentTask({
        agentName: 'media-producer',
        serviceName: 'media-worker',
        taskTitle: 'Render 9:16 vertical clip with .ass captions',
        status: 'running',
      });
      await simulateApproval();
      setManualNeeds((prev) => ({
        ...prev,
        'comms-triage-lead': {
          state: 'needs_input',
          reason: 'Need your call on Zalo refund reply draft',
        },
      }));
    } finally {
      setBusyOfficeLoading(false);
    }
  };

  const pendingCount = snapshot?.summary.pendingApprovalsCount ?? 0;
  const activeCount = intents.filter((i) => i.state !== 'idle').length;
  const linkedDocs = knowledgeDocs.filter((doc) =>
    doc.linkedServices.includes(selectedIntent.persona.serviceName),
  );
  const currentChatReply = agentChatReplies[selectedIntent.persona.id];
  const isPromptBusy = agentChatBusyId === selectedIntent.persona.id;

  const selectedMeta = AGENT_STATUS_META[selectedIntent.state];

  // Sims Need Bars derived from live 6-state agent status
  const simsMoodlet = {
    label: selectedMeta.moodlet,
    tone: selectedMeta.badgeTone,
  };
  const needBars =
    selectedIntent.state === 'waiting_approval'
      ? [
          { label: 'Energy', pct: 74, color: '#22D43B' },
          { label: 'Focus', pct: 42, color: '#F59E0B' },
          { label: 'Flow', pct: 24, color: '#FF385C' },
        ]
      : selectedIntent.state === 'needs_input'
        ? [
            { label: 'Energy', pct: 80, color: '#22D43B' },
            { label: 'Focus', pct: 48, color: '#F59E0B' },
            { label: 'Flow', pct: 36, color: '#F59E0B' },
          ]
        : selectedIntent.state === 'needs_config'
          ? [
              { label: 'Energy', pct: 85, color: '#22D43B' },
              { label: 'Focus', pct: 55, color: '#8B5CF6' },
              { label: 'Flow', pct: 20, color: '#8B5CF6' },
            ]
          : selectedIntent.state === 'blocked_error'
            ? [
                { label: 'Energy', pct: 58, color: '#F59E0B' },
                { label: 'Focus', pct: 25, color: '#DC2626' },
                { label: 'Flow', pct: 12, color: '#DC2626' },
              ]
            : selectedIntent.state === 'working'
              ? [
                  { label: 'Energy', pct: 86, color: '#22D43B' },
                  { label: 'Focus', pct: 94, color: '#22D43B' },
                  { label: 'Flow', pct: 91, color: '#16A34A' },
                ]
              : [
                  { label: 'Energy', pct: 96, color: '#22D43B' },
                  { label: 'Focus', pct: 72, color: '#38BDF8' },
                  { label: 'Flow', pct: 78, color: '#38BDF8' },
                ];

  const handleSendOmniPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptText.trim();
    if (!trimmed || isPromptBusy) {
      return;
    }
    await sendAgentPrompt({
      agentName: selectedIntent.persona.id,
      serviceName: selectedIntent.persona.serviceName,
      prompt: trimmed,
      useRag: useRagForPrompt,
    });
    setPromptText('');
  };

  const agentCard = (
    <SurfaceCard elevation="floating" padding="lg" className="space-y-4">
      <div className="flex items-start justify-between gap-2 border-b border-[#EBEBEB] pb-3.5">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-xs"
            style={{ backgroundColor: selectedIntent.persona.shirtColor }}
          >
            {selectedIntent.persona.displayName[0]}
          </div>
          <div>
            <h3 className="vo-display text-base font-bold text-[#222222]">
              {selectedIntent.persona.displayName}
            </h3>
            <p className="text-xs text-[#6A6A6A]">
              {selectedIntent.persona.role}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            style={{
              backgroundColor: selectedMeta.bubbleBg,
              borderColor: selectedMeta.bubbleBorder,
              color: selectedMeta.bubbleText,
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: selectedMeta.hex }}
            />
            {selectedMeta.label}
          </span>
          {fullPage ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              title="Minimize panel"
              className="cursor-pointer rounded-full p-1 text-[#6A6A6A] hover:bg-[#F7F7F7] hover:text-[#222222]"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-[#6A6A6A]">
        {selectedIntent.persona.bio}
      </p>

      {/* Sims Moodlet & Need Bars */}
      <div className="space-y-2 rounded-xl border border-[#EBEBEB] bg-[#FAF8F5] p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A6A6A]">
            Sim Moodlet
          </span>
          <Badge tone={simsMoodlet.tone}>{simsMoodlet.label}</Badge>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {needBars.map((bar) => (
            <div key={bar.label} className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-semibold text-[#222222]">
                <span>{bar.label}</span>
                <span>{bar.pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#E5E7EB]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${bar.pct}%`, backgroundColor: bar.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#6A6A6A]">Room</span>
          <span className="font-semibold text-[#222222]">
            {
              STUDIO_ROOMS[
                selectedEntity?.currentRoom ?? selectedIntent.persona.homeRoom
              ].name
            }
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#6A6A6A]">Service</span>
          <code className="font-mono text-[#222222]">
            {selectedIntent.persona.serviceName}
          </code>
        </div>
        {selectedIntent.activeRun ? (
          <>
            <div className="flex items-center justify-between">
              <span className="text-[#6A6A6A]">Tokens</span>
              <span className="font-mono font-semibold text-[#222222]">
                {(
                  selectedIntent.activeRun.inputTokens +
                  selectedIntent.activeRun.outputTokens
                ).toLocaleString('en-US')}{' '}
                · ${selectedIntent.activeRun.costUsd.toFixed(4)}
              </span>
            </div>
            <SurfaceCard elevation="tinted" padding="sm" className="mt-2">
              <p className="font-semibold text-[#222222]">Active Task</p>
              <p className="mt-0.5 text-[#6A6A6A]">
                {selectedIntent.activeRun.taskTitle}
              </p>
            </SurfaceCard>
          </>
        ) : (
          <SurfaceCard elevation="tinted" padding="sm" className="mt-2">
            <p className="flex items-center gap-1.5 font-semibold text-[#222222]">
              <Coffee className="h-3.5 w-3.5 text-[#6A6A6A]" />
              Roaming / Espresso Lounge
            </p>
            <p className="mt-0.5 text-[#6A6A6A]">
              Click any floor spot to walk {selectedIntent.persona.displayName}{' '}
              there, or assign a task.
            </p>
          </SurfaceCard>
        )}
      </div>

      {/* Linked Knowledge Playbooks */}
      {linkedDocs.length > 0 ? (
        <div className="space-y-1.5 border-t border-[#EBEBEB] pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6A6A6A]">
            Linked Knowledge ({linkedDocs.length})
          </p>
          <div className="space-y-1">
            {linkedDocs.slice(0, 2).map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setSelectedDocId(doc.id);
                  setActiveView('knowledge');
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#EBEBEB] bg-[#FAFAFA] px-2.5 py-1.5 text-left text-xs font-medium text-[#222222] transition hover:border-[#222222]"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#FF385C]" />
                  <span className="truncate">{doc.title}</span>
                </span>
                <ExternalLink className="h-3 w-3 shrink-0 text-[#717171]" />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Inline HITL Approval Card inside 3D World */}
      {selectedIntent.pendingAction ? (
        <div className="space-y-2.5 rounded-xl border border-[#FFD6DE] bg-[#FFF1F3] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#C81E4A]">
              HITL Approval Needed
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedActionId(selectedIntent.pendingAction!.id);
                setActiveView('operations');
              }}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#222222] underline underline-offset-2"
            >
              Diff <ExternalLink className="h-3 w-3" />
            </button>
          </div>
          <p className="text-xs font-semibold text-[#222222]">
            {selectedIntent.pendingAction.title}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="brand"
              size="sm"
              loading={actionBusyId === selectedIntent.pendingAction.id}
              leftIcon={<Check className="h-3.5 w-3.5" />}
              onClick={() =>
                void decideAction(
                  selectedIntent.pendingAction!.id,
                  'approved',
                  'Approved from 3D Virtual Office',
                )
              }
            >
              Approve
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={actionBusyId === selectedIntent.pendingAction.id}
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={() =>
                void decideAction(
                  selectedIntent.pendingAction!.id,
                  'rejected',
                  'Rejected from 3D Virtual Office',
                )
              }
            >
              Reject
            </Button>
          </div>
        </div>
      ) : null}

      {/* Color-Coded Action Needed Card for Input / Setup / Blocked */}
      {selectedIntent.state === 'needs_input' ||
      selectedIntent.state === 'needs_config' ||
      selectedIntent.state === 'blocked_error' ? (
        <div
          style={{
            backgroundColor: selectedMeta.bubbleBg,
            borderColor: selectedMeta.bubbleBorder,
          }}
          className="space-y-2.5 rounded-xl border p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              style={{ color: selectedMeta.bubbleText }}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: selectedMeta.hex }}
              />
              {selectedMeta.label}
            </span>
          </div>
          <p className="text-xs font-medium text-[#222222]">
            {selectedIntent.needDetail ?? selectedIntent.bubble}
          </p>
          <div className="flex flex-wrap gap-2">
            {selectedIntent.state === 'needs_config' ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveView('settings')}
                >
                  Open .env Setup
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() => {
                    setDismissedConfigAgents((prev) => ({
                      ...prev,
                      [selectedIntent.persona.id]: true,
                    }));
                    setManualNeeds((prev) => {
                      const next = { ...prev };
                      delete next[selectedIntent.persona.id];
                      return next;
                    });
                  }}
                >
                  Dismiss
                </Button>
              </>
            ) : selectedIntent.state === 'needs_input' ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    setPromptText(
                      `Regarding "${selectedIntent.needDetail ?? 'your question'}": `,
                    )
                  }
                >
                  Reply Below
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() =>
                    setManualNeeds((prev) => {
                      const next = { ...prev };
                      delete next[selectedIntent.persona.id];
                      return next;
                    })
                  }
                >
                  Mark Handled
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setManualNeeds((prev) => {
                      const next = { ...prev };
                      delete next[selectedIntent.persona.id];
                      return next;
                    });
                    void simulateAgentTask({
                      agentName: selectedIntent.persona.id,
                      serviceName: selectedIntent.persona.serviceName,
                      taskTitle: selectedIntent.persona.defaultTask,
                      status: 'running',
                    });
                  }}
                >
                  Retry Task
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() =>
                    setManualNeeds((prev) => {
                      const next = { ...prev };
                      delete next[selectedIntent.persona.id];
                      return next;
                    })
                  }
                >
                  Clear Blocker
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* Direct Controls */}
      <div className="space-y-2 border-t border-[#EBEBEB] pt-3">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Play className="h-3.5 w-3.5" />}
            onClick={() =>
              void simulateAgentTask({
                agentName: selectedIntent.persona.id,
                serviceName: selectedIntent.persona.serviceName,
                taskTitle: selectedIntent.persona.defaultTask,
                status: 'running',
              })
            }
          >
            Assign Task
          </Button>

          <Button
            variant="subtle"
            size="sm"
            disabled={!selectedIntent.activeRun}
            leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-[#008A05]" />}
            onClick={() =>
              void simulateAgentTask({
                agentName: selectedIntent.persona.id,
                serviceName: selectedIntent.persona.serviceName,
                taskTitle: selectedIntent.persona.defaultTask,
                status: 'completed',
              })
            }
          >
            Finish Task
          </Button>
        </div>

        {!selectedIntent.pendingAction ? (
          <Button
            variant="brand"
            size="sm"
            fullWidth
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() => void simulateApproval()}
          >
            Queue HITL Approval
          </Button>
        ) : null}

        {/* Preview Need Status Colors */}
        <div className="flex flex-wrap items-center gap-1 pt-1">
          <span className="mr-1 text-[10px] font-semibold text-[#717171]">
            Status test:
          </span>
          {(
            [
              {
                state: 'needs_input',
                label: 'Input',
                reason: `Need your decision on ${selectedIntent.persona.serviceName}`,
              },
              {
                state: 'needs_config',
                label: 'Setup',
                reason: `Missing token or gateway key for ${selectedIntent.persona.serviceName}`,
              },
              {
                state: 'blocked_error',
                label: 'Blocked',
                reason: `${selectedIntent.persona.displayName} hit an error and needs help`,
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.state}
              type="button"
              onClick={() =>
                setManualNeeds((prev) => ({
                  ...prev,
                  [selectedIntent.persona.id]: {
                    state: opt.state,
                    reason: opt.reason,
                  },
                }))
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#222222] transition hover:border-[#222222]"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: AGENT_STATUS_META[opt.state].hex }}
              />
              {opt.label}
            </button>
          ))}
          {manualNeeds[selectedIntent.persona.id] ? (
            <button
              type="button"
              onClick={() =>
                setManualNeeds((prev) => {
                  const next = { ...prev };
                  delete next[selectedIntent.persona.id];
                  return next;
                })
              }
              className="cursor-pointer rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-[#6A6A6A] underline hover:text-[#222222]"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {/* Ask Sim via OmniRoute AI Gateway */}
      <form
        onSubmit={(e) => void handleSendOmniPrompt(e)}
        className="space-y-2 border-t border-[#EBEBEB] pt-3"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#222222]">
            <Zap
              className={`h-3.5 w-3.5 ${
                omniRouteStatus?.ok ? 'text-[#22D43B]' : 'text-[#9CA3AF]'
              }`}
            />
            Ask via OmniRoute
          </span>
          <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-semibold text-[#6A6A6A]">
            <input
              type="checkbox"
              checked={useRagForPrompt}
              onChange={(e) => setUseRagForPrompt(e.target.checked)}
              className="accent-[#22D43B]"
            />
            RAG
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder={`Ask ${selectedIntent.persona.displayName}...`}
            className="min-w-0 flex-1 rounded-full border border-[#DDDDDD] bg-white px-3 py-1.5 text-xs text-[#222222] placeholder-[#717171] focus:border-[#222222] focus:outline-none"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            pill
            loading={isPromptBusy}
            disabled={!promptText.trim()}
            leftIcon={<Send className="h-3 w-3" />}
          >
            Go
          </Button>
        </div>

        {currentChatReply ? (
          <div
            className={`rounded-xl border p-2.5 text-xs ${
              currentChatReply.ok
                ? 'border-[#D1FAE5] bg-[#ECFDF5] text-[#065F46]'
                : 'border-[#FFD6DE] bg-[#FFF1F3] text-[#9F1239]'
            }`}
          >
            {currentChatReply.ok ? (
              <>
                <MarkdownContent
                  content={currentChatReply.reply ?? ''}
                  format="auto"
                  compact
                />
                <p className="mt-1.5 font-mono text-[10px] opacity-80">
                  {currentChatReply.model} · {currentChatReply.totalTokens ?? 0} tok ·{' '}
                  {currentChatReply.ragHitCount ?? 0} RAG ·{' '}
                  {currentChatReply.latencyMs ?? 0}ms
                </p>
              </>
            ) : (
              <div className="space-y-1">
                <p>{currentChatReply.error}</p>
                <button
                  type="button"
                  onClick={() => setActiveView('settings')}
                  className="cursor-pointer font-semibold underline underline-offset-2"
                >
                  Configure OmniRoute in .env
                </button>
              </div>
            )}
          </div>
        ) : null}
      </form>
    </SurfaceCard>
  );

  if (fullPage) {
    return (
      <div className="relative h-[calc(100vh-73px)] w-full overflow-hidden bg-[#FAF8F5]">
        {viewDimension === '3d' ? (
          <VirtualOffice3D
            fullPage
            intents={intents}
            entitiesRef={entitiesRef}
            selectedAgentId={selectedAgentId}
            onSelectAgent={(id) => {
              setSelectedAgentId(id);
              setInspectorOpen(true);
            }}
            onWalkToPoint={walkSelectedTo}
            pendingCount={pendingCount}
            showBubbles={showBubbles}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#74BF58]/20 p-6">
            <div className="w-full max-w-[1100px] overflow-hidden rounded-2xl border-4 border-[#67B24E] bg-[#74BF58] p-3 shadow-lg">
              <svg
                viewBox="0 0 960 540"
                className="block h-auto w-full select-none rounded-xl shadow-inner"
                role="img"
                aria-label="Interactive AI Virtual Office floorplan"
              >
                <defs>
                  <pattern
                    id="oakPlanksFull"
                    width="64"
                    height="24"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="64" height="24" fill="#F3E5D0" />
                    <path
                      d="M0 24 H64 M32 0 V24"
                      stroke="#E2D1BA"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="960" height="540" fill="url(#oakPlanksFull)" />
                <rect
                  x={24}
                  y={248}
                  width={912}
                  height={52}
                  rx={12}
                  fill="#F7EFE4"
                  stroke="#D9CBB8"
                  strokeWidth={1.2}
                />
                {Object.values(STUDIO_ROOMS).map((room) => {
                  const roomFill: Record<RoomId, string> = {
                    engineering: '#F8ECD9',
                    vcs: '#EAD7BD',
                    approval: '#FFF5F7',
                    comms: '#FDF6EC',
                    lounge: '#FAF3E8',
                    media: '#E5E7EB',
                  };
                  return (
                    <g key={room.id}>
                      <rect
                        x={room.bounds.x}
                        y={room.bounds.y}
                        width={room.bounds.w}
                        height={room.bounds.h}
                        rx={16}
                        fill={roomFill[room.id]}
                        fillOpacity={0.94}
                        stroke={
                          room.id === 'approval' && pendingCount > 0
                            ? '#FF4D2E'
                            : '#C7B8A5'
                        }
                        strokeWidth={2}
                        style={{ cursor: 'crosshair' }}
                        onClick={(e) => handleRoomClick(room.id, e)}
                      />
                      <text
                        x={room.bounds.x + 16}
                        y={room.bounds.y + 24}
                        fontSize={12}
                        fontWeight={700}
                        fill="#222222"
                        pointerEvents="none"
                      >
                        {room.name}
                      </text>
                    </g>
                  );
                })}
                {/* Top-down Sims Furniture */}
                <OakDesk x={110} y={136} active={false} label="Worktree 1" />
                <OakDesk x={234} y={136} active={false} label="Worktree 2" />
                <OakDesk x={484} y={136} active={false} label="PR Diffs" />
                <OakDesk x={114} y={416} active={false} label="Telegram" />
                <OakDesk x={224} y={416} active={false} label="Zalo / Msg" />
                <OakDesk x={792} y={416} active={false} label="9:16 Studio" />
                {/* Approval Round Table */}
                <circle
                  cx={788}
                  cy={148}
                  r={36}
                  fill="#FFE4E8"
                  stroke="#FF385C"
                  strokeWidth={1.5}
                  pointerEvents="none"
                />
                <circle
                  cx={788}
                  cy={148}
                  r={18}
                  fill="#E2C4A2"
                  stroke="#C7A680"
                  strokeWidth={1.2}
                  pointerEvents="none"
                />
                {/* Lounge Teal Sofa & Espresso Bar */}
                <rect
                  x={386}
                  y={352}
                  width={68}
                  height={26}
                  rx={6}
                  fill="#D9B896"
                  stroke="#B8946E"
                  pointerEvents="none"
                />
                <rect
                  x={510}
                  y={412}
                  width={76}
                  height={32}
                  rx={10}
                  fill="#0D9488"
                  pointerEvents="none"
                />
                <rect
                  x={348}
                  y={454}
                  width={56}
                  height={16}
                  rx={4}
                  fill="#B48A5A"
                  pointerEvents="none"
                />
                {intents.map((intent) => {
                  const entity = entitiesRef.current[intent.persona.id];
                  if (!entity) return null;
                  return (
                    <AgentCharacter
                      key={intent.persona.id}
                      intent={intent}
                      entity={entity}
                      isSelected={intent.persona.id === selectedAgentId}
                      showBubbles={showBubbles}
                      onSelect={() => {
                        setSelectedAgentId(intent.persona.id);
                        setInspectorOpen(true);
                      }}
                    />
                  );
                })}
              </svg>
            </div>
          </div>
        )}

        {/* Unified Bottom HUD: Left Studio Controls + Right Sims Portrait Dock (never overlaps) */}
        <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-full border border-[#DDDDDD] bg-white/95 p-1.5 shadow-sm backdrop-blur">
            <div className="inline-flex rounded-full bg-[#F7F7F7] p-0.5">
              <button
                type="button"
                onClick={() => setViewDimension('3d')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  viewDimension === '3d'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                3D
              </button>
              <button
                type="button"
                onClick={() => setViewDimension('2d')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  viewDimension === '2d'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                2D
              </button>
            </div>

            <Button
              variant="subtle"
              size="sm"
              pill
              leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
              onClick={() => setShowBubbles((prev) => !prev)}
            >
              {showBubbles ? 'Bubbles' : 'Muted'}
            </Button>

            <Button
              variant="brand"
              size="sm"
              pill
              loading={busyOfficeLoading}
              leftIcon={<Users className="h-3.5 w-3.5" />}
              onClick={() => void handleBusyOffice()}
            >
              Busy Office
            </Button>

            <button
              type="button"
              onClick={() => setActiveView('settings')}
              title={
                omniRouteStatus?.ok
                  ? `OmniRoute online (${omniRouteStatus.baseUrl})`
                  : 'Configure OmniRoute AI Gateway'
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                omniRouteStatus?.ok
                  ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D] hover:bg-[#DCFCE7]'
                  : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#6A6A6A] hover:border-[#222222]'
              }`}
            >
              <Zap className="h-3 w-3" />
              <span>
                OmniRoute: {omniRouteStatus?.ok ? omniRouteStatus.defaultModel : 'Offline'}
              </span>
            </button>
          </div>

          <div className="vo-shadow-pill pointer-events-auto hidden items-center gap-1 rounded-full border border-[#DDDDDD] bg-white/95 p-1.5 backdrop-blur sm:flex">
            {intents.map((item) => {
              const active = item.persona.id === selectedAgentId;
              const meta = AGENT_STATUS_META[item.state];
              return (
                <button
                  key={item.persona.id}
                  type="button"
                  title={`${item.persona.displayName} · ${meta.label}`}
                  onClick={() => {
                    setSelectedAgentId(item.persona.id);
                    setInspectorOpen(true);
                  }}
                  style={
                    !active && meta.needsUser
                      ? {
                          borderColor: meta.hex,
                          backgroundColor: meta.bubbleBg,
                        }
                      : undefined
                  }
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'border-[#222222] bg-[#222222] text-white'
                      : meta.needsUser
                        ? 'text-[#222222]'
                        : 'border-transparent text-[#222222] hover:bg-[#F7F7F7]'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                    style={{ backgroundColor: item.persona.shirtColor }}
                  />
                  <span>{item.persona.displayName}</span>
                  <span
                    className={`inline-block h-2.5 w-2.5 rotate-45 border border-white shadow-2xs ${
                      meta.needsUser ? 'animate-pulse' : ''
                    }`}
                    style={{ backgroundColor: meta.hex }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Floating Collapsible Agent & Approval Card */}
        {inspectorOpen ? (
          <div className="vo-fade-up absolute top-16 right-4 z-10 max-h-[calc(100vh-176px)] w-[330px] overflow-y-auto">
            {agentCard}
          </div>
        ) : (
          <div className="absolute top-16 right-4 z-10">
            <Button
              variant="primary"
              size="sm"
              pill
              leftIcon={<PanelRightOpen className="h-3.5 w-3.5" />}
              onClick={() => setInspectorOpen(true)}
            >
              Inspect {selectedIntent.persona.displayName}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <SurfaceCard elevation="subtle" padding="lg" className="space-y-5">
      <SectionHeader
        title="Virtual Office Studio"
        subtitle="Click any agent to inspect, or click any room floor to walk them there. Active SQLite runs & HITL approvals move staff automatically."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#DDDDDD] bg-[#F7F7F7] p-0.5">
              <button
                type="button"
                onClick={() => setViewDimension('3d')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  viewDimension === '3d'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                3D World
              </button>
              <button
                type="button"
                onClick={() => setViewDimension('2d')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  viewDimension === '2d'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                2D Map
              </button>
            </div>
            <Badge tone={activeCount > 0 ? 'brand' : 'neutral'} dot>
              {activeCount} / {STAFF_ROSTER.length} active
            </Badge>
            <Button
              variant="subtle"
              size="sm"
              pill
              leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
              onClick={() => setShowBubbles((prev) => !prev)}
            >
              Bubbles: {showBubbles ? 'On' : 'Off'}
            </Button>
            <Button
              variant="brand"
              size="sm"
              pill
              loading={busyOfficeLoading}
              leftIcon={<Users className="h-3.5 w-3.5" />}
              onClick={() => void handleBusyOffice()}
            >
              Run Busy Office Demo
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* 3D Game World or 2D Sunlit Loft Floorplan */}
        {viewDimension === '3d' ? (
          <div className="xl:col-span-8">
            <VirtualOffice3D
              intents={intents}
              entitiesRef={entitiesRef}
              selectedAgentId={selectedAgentId}
              onSelectAgent={setSelectedAgentId}
              onWalkToPoint={walkSelectedTo}
              pendingCount={pendingCount}
              showBubbles={showBubbles}
            />
          </div>
        ) : (
        <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-[#FAF6F0] xl:col-span-8">
          <svg
            viewBox="0 0 960 540"
            className="block h-auto w-full select-none"
            role="img"
            aria-label="Interactive AI Virtual Office floorplan"
          >
            <defs>
              <pattern
                id="oakPlanks"
                width="64"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <rect width="64" height="24" fill="#FAF6F0" />
                <path
                  d="M0 24 H64 M32 0 V24"
                  stroke="#EFE8DE"
                  strokeWidth="1"
                />
              </pattern>
              <linearGradient id="sunlight" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Warm Oak Floor */}
            <rect width="960" height="540" fill="url(#oakPlanks)" />

            {/* Morning Window Sunlight Shafts */}
            <polygon points="80,0 260,0 380,290 190,290" fill="url(#sunlight)" />
            <polygon points="400,0 560,0 680,290 510,290" fill="url(#sunlight)" />

            {/* Central Hallway Strip */}
            <rect
              x={24}
              y={248}
              width={912}
              height={52}
              rx={12}
              fill="#F4EFE7"
              stroke="#E6DFD5"
              strokeWidth={1}
            />
            <text
              x={480}
              y={278}
              textAnchor="middle"
              fontSize={10}
              fontWeight={600}
              letterSpacing="0.18em"
              fill="#9C8F80"
            >
              SUNLIT CORRIDOR
            </text>

            {/* Room Containers */}
            {Object.values(STUDIO_ROOMS).map((room) => {
              const isApproval = room.id === 'approval';
              const isLounge = room.id === 'lounge';
              return (
                <g key={room.id}>
                  <rect
                    x={room.bounds.x}
                    y={room.bounds.y}
                    width={room.bounds.w}
                    height={room.bounds.h}
                    rx={16}
                    fill={
                      isApproval
                        ? '#FFF9FA'
                        : isLounge
                          ? '#FBF8F3'
                          : '#FFFFFF'
                    }
                    fillOpacity={0.86}
                    stroke={
                      isApproval && pendingCount > 0 ? '#FF385C' : '#DDD6CC'
                    }
                    strokeWidth={isApproval && pendingCount > 0 ? 2 : 1.5}
                    style={{ cursor: 'crosshair' }}
                    onClick={(e) => handleRoomClick(room.id, e)}
                  />
                  {/* Open Doorway Cutout */}
                  <rect
                    x={room.doorway.x - 24}
                    y={room.bounds.y < 260 ? room.bounds.y + room.bounds.h - 4 : room.bounds.y - 4}
                    width={48}
                    height={8}
                    fill="#F4EFE7"
                  />
                  {/* Room Label */}
                  <text
                    x={room.bounds.x + 16}
                    y={room.bounds.y + 24}
                    fontSize={12}
                    fontWeight={700}
                    fill="#222222"
                    pointerEvents="none"
                  >
                    {room.name}
                  </text>
                  <text
                    x={room.bounds.x + 16}
                    y={room.bounds.y + 38}
                    fontSize={9.5}
                    fontWeight={500}
                    fill="#717171"
                    pointerEvents="none"
                  >
                    {room.subtitle}
                  </text>
                </g>
              );
            })}

            {/* Room Furnishings */}
            {/* 1. Engineering Bay */}
            <OakDesk
              x={110}
              y={136}
              active={intents[0]?.state === 'working'}
              label="Worktree 1"
            />
            <OakDesk x={234} y={136} active={false} label="Worktree 2" />
            <circle cx={292} cy={72} r={14} fill="#D8EAD2" />
            <circle cx={292} cy={72} r={8} fill="#4D8B55" />

            {/* 2. PR & VCS Studio */}
            <rect
              x={404}
              y={104}
              width={160}
              height={96}
              rx={14}
              fill="#F4F0EA"
            />
            <OakDesk
              x={484}
              y={136}
              active={intents[1]?.state === 'working'}
              label="Bitbucket MCP"
            />

            {/* 3. HITL Approval Glassroom */}
            <ellipse
              cx={780}
              cy={158}
              rx={78}
              ry={44}
              fill="#FFF1F3"
              stroke="#FFD6DE"
              strokeWidth={1.2}
            />
            <rect
              x={744}
              y={138}
              width={72}
              height={38}
              rx={12}
              fill="#E8D2B8"
              stroke="#D2B696"
              strokeWidth={1.2}
            />
            <circle
              cx={902}
              cy={56}
              r={7}
              fill={pendingCount > 0 ? '#FF385C' : '#D1D5DB'}
            />

            {/* 4. Comms Reception */}
            <OakDesk
              x={114}
              y={416}
              active={intents[2]?.state === 'working'}
              label="Telegram"
            />
            <OakDesk
              x={224}
              y={416}
              active={intents[3]?.state === 'working'}
              label="Zalo / Meta"
            />

            {/* 5. Espresso Lounge */}
            <rect
              x={364}
              y={356}
              width={236}
              height={138}
              rx={18}
              fill="#F3ECE3"
            />
            {/* Espresso Bar */}
            <rect
              x={382}
              y={366}
              width={74}
              height={26}
              rx={8}
              fill="#D4B89B"
              stroke="#BFA080"
            />
            <circle cx={402} cy={379} r={5} fill="#4A3728" />
            <circle cx={420} cy={379} r={4} fill="#FFFFFF" />
            {/* Boucle Sofa */}
            <rect
              x={502}
              y={412}
              width={78}
              height={32}
              rx={12}
              fill="#FFFFFF"
              stroke="#DDD6CC"
              strokeWidth={1.5}
            />
            <circle cx={472} cy={468} r={14} fill="#F8F4EE" stroke="#DDD6CC" />
            <circle cx={596} cy={482} r={13} fill="#D8EAD2" />
            <circle cx={596} cy={482} r={7.5} fill="#4D8B55" />

            {/* 6. Media Production Suite */}
            <OakDesk
              x={792}
              y={416}
              active={intents[4]?.state === 'working'}
              label="FFmpeg 9:16"
            />
            <rect
              x={870}
              y={366}
              width={24}
              height={42}
              rx={4}
              fill="#222222"
              stroke="#444444"
            />
            <rect x={874} y={371} width={16} height={32} rx={2} fill="#FF385C" fillOpacity={0.35} />

            {/* Render Agents sorted by Y for natural depth overlap */}
            {[...intents]
              .sort((a, b) => {
                const ea = entitiesRef.current[a.persona.id]?.y ?? 0;
                const eb = entitiesRef.current[b.persona.id]?.y ?? 0;
                return ea - eb;
              })
              .map((intent) => {
                const entity = entitiesRef.current[intent.persona.id];
                if (!entity) {
                  return null;
                }
                return (
                  <AgentCharacter
                    key={intent.persona.id}
                    intent={intent}
                    entity={entity}
                    isSelected={intent.persona.id === selectedAgentId}
                    showBubbles={showBubbles}
                    onSelect={() => setSelectedAgentId(intent.persona.id)}
                  />
                );
              })}
          </svg>
        </div>
        )}

        {/* Right Floating Agent Card */}
        <div className="xl:col-span-4">
          <SurfaceCard elevation="floating" padding="lg" className="space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#EBEBEB] pb-4">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold text-white shadow-xs"
                  style={{ backgroundColor: selectedIntent.persona.shirtColor }}
                >
                  {selectedIntent.persona.displayName[0]}
                </div>
                <div>
                  <h3 className="vo-display text-base font-bold text-[#222222]">
                    {selectedIntent.persona.displayName}
                  </h3>
                  <p className="text-xs text-[#6A6A6A]">
                    {selectedIntent.persona.role}
                  </p>
                </div>
              </div>

              <Badge
                tone={
                  selectedIntent.state === 'waiting_approval'
                    ? 'brand'
                    : selectedIntent.state === 'working'
                      ? 'success'
                      : 'neutral'
                }
                dot
              >
                {selectedIntent.state === 'waiting_approval'
                  ? 'Needs Approval'
                  : selectedIntent.state === 'working'
                    ? 'Working'
                    : 'Idle'}
              </Badge>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6A6A6A]">Current Room</span>
                <span className="font-semibold text-[#222222]">
                  {
                    STUDIO_ROOMS[
                      selectedEntity?.currentRoom ??
                        selectedIntent.persona.homeRoom
                    ].name
                  }
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6A6A6A]">Service</span>
                <code className="font-mono text-[#222222]">
                  {selectedIntent.persona.serviceName}
                </code>
              </div>
              {selectedIntent.activeRun ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6A6A6A]">Tokens</span>
                    <span className="font-mono font-semibold text-[#222222]">
                      {(
                        selectedIntent.activeRun.inputTokens +
                        selectedIntent.activeRun.outputTokens
                      ).toLocaleString('en-US')}{' '}
                      · ${selectedIntent.activeRun.costUsd.toFixed(4)}
                    </span>
                  </div>
                  <SurfaceCard elevation="tinted" padding="sm" className="mt-2">
                    <p className="font-semibold text-[#222222]">Active Task</p>
                    <p className="mt-0.5 text-[#6A6A6A]">
                      {selectedIntent.activeRun.taskTitle}
                    </p>
                  </SurfaceCard>
                </>
              ) : (
                <SurfaceCard elevation="tinted" padding="sm" className="mt-2">
                  <p className="flex items-center gap-1.5 font-semibold text-[#222222]">
                    <Coffee className="h-3.5 w-3.5 text-[#6A6A6A]" />
                    In the Espresso Lounge
                  </p>
                  <p className="mt-0.5 text-[#6A6A6A]">
                    Assign a task or click any room on the floorplan to move{' '}
                    {selectedIntent.persona.displayName}.
                  </p>
                </SurfaceCard>
              )}
            </div>

            {/* Staff Roster Quick Picker */}
            <div className="flex flex-wrap gap-1.5 border-t border-[#EBEBEB] pt-3">
              {intents.map((item) => {
                const active = item.persona.id === selectedAgentId;
                return (
                  <button
                    key={item.persona.id}
                    type="button"
                    onClick={() => setSelectedAgentId(item.persona.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-[#222222] bg-[#222222] text-white'
                        : 'border-[#DDDDDD] bg-white text-[#222222] hover:border-[#222222]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: item.persona.shirtColor }}
                    />
                    {item.persona.displayName}
                  </button>
                );
              })}
            </div>

            {/* Direct Controls */}
            <div className="space-y-2 border-t border-[#EBEBEB] pt-3">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Play className="h-3.5 w-3.5" />}
                  onClick={() =>
                    void simulateAgentTask({
                      agentName: selectedIntent.persona.id,
                      serviceName: selectedIntent.persona.serviceName,
                      taskTitle: selectedIntent.persona.defaultTask,
                      status: 'running',
                    })
                  }
                >
                  Assign Task
                </Button>

                <Button
                  variant="subtle"
                  size="sm"
                  disabled={!selectedIntent.activeRun}
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-[#008A05]" />}
                  onClick={() =>
                    void simulateAgentTask({
                      agentName: selectedIntent.persona.id,
                      serviceName: selectedIntent.persona.serviceName,
                      taskTitle: selectedIntent.persona.defaultTask,
                      status: 'completed',
                    })
                  }
                >
                  Finish Task
                </Button>
              </div>

              {selectedIntent.pendingAction ? (
                <Button
                  variant="brand"
                  size="md"
                  fullWidth
                  leftIcon={<ShieldAlert className="h-4 w-4" />}
                  onClick={() =>
                    setSelectedActionId(selectedIntent.pendingAction!.id)
                  }
                >
                  Inspect Pending Approval
                </Button>
              ) : (
                <Button
                  variant="brand"
                  size="md"
                  fullWidth
                  leftIcon={<Sparkles className="h-4 w-4" />}
                  onClick={() => void simulateApproval()}
                >
                  Queue HITL Approval
                </Button>
              )}
            </div>
          </SurfaceCard>
        </div>
      </div>
    </SurfaceCard>
  );
}
