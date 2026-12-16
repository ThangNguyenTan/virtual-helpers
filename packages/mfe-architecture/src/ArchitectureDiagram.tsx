import { Play, Pause, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  ARCHITECTURE_MODULES,
  type ArchModule,
  type EndToEndFlow,
} from './architectureRegistry.js';

const NODE_W = 198;
const NODE_H = 74;

const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  // Layer 1: Interfaces & Clients
  'office-hq-ui': { x: 195, y: 78 },
  'telegram-hub': { x: 520, y: 78 },
  'mcp-clients': { x: 845, y: 78 },
  // Layer 2: Domain Services & MCP
  'code-runner-worker': { x: 145, y: 230 },
  'comms-bridge': { x: 395, y: 230 },
  'media-worker': { x: 645, y: 230 },
  'vcs-bitbucket-mcp': { x: 895, y: 230 },
  // Layer 3: Shared Core & SQLite
  'ui-kit': { x: 195, y: 386 },
  'shared-db': { x: 520, y: 386 },
  'shared-types': { x: 845, y: 386 },
  // Layer 4: External & Local Runtime
  'ext-comms-media': { x: 340, y: 540 },
  'ext-vcs-atlassian': { x: 700, y: 540 },
};

const BASE_EDGES: Array<[string, string]> = [
  ['office-hq-ui', 'shared-db'],
  ['office-hq-ui', 'ui-kit'],
  ['telegram-hub', 'shared-db'],
  ['telegram-hub', 'ext-comms-media'],
  ['mcp-clients', 'vcs-bitbucket-mcp'],
  ['vcs-bitbucket-mcp', 'shared-db'],
  ['vcs-bitbucket-mcp', 'ext-vcs-atlassian'],
  ['code-runner-worker', 'shared-db'],
  ['code-runner-worker', 'ext-comms-media'],
  ['comms-bridge', 'shared-db'],
  ['media-worker', 'shared-db'],
  ['media-worker', 'ext-comms-media'],
  ['shared-db', 'shared-types'],
];

function computeBezierEdge(
  fromId: string,
  toId: string,
): { path: string; midX: number; midY: number } | null {
  const a = NODE_POSITIONS[fromId];
  const b = NODE_POSITIONS[toId];
  if (!a || !b) {
    return null;
  }

  // Self-loop arc on the right edge if consecutive steps are in the same module
  if (fromId === toId) {
    const sx = a.x + NODE_W / 2;
    const sy = a.y - 12;
    const ex = a.x + NODE_W / 2;
    const ey = a.y + 12;
    const cx = sx + 48;
    return {
      path: `M ${sx} ${sy} C ${cx} ${sy - 22}, ${cx} ${ey + 22}, ${ex} ${ey}`,
      midX: sx + 34,
      midY: a.y,
    };
  }

  const dy = b.y - a.y;
  const dx = b.x - a.x;

  let sx = a.x;
  let sy = a.y;
  let ex = b.x;
  let ey = b.y;
  let c1x = sx;
  let c1y = sy;
  let c2x = ex;
  let c2y = ey;

  if (Math.abs(dy) >= 40) {
    // Vertical / diagonal tier connection
    const dir = dy > 0 ? 1 : -1;
    sy = a.y + dir * (NODE_H / 2);
    ey = b.y - dir * (NODE_H / 2);
    const curve = Math.max(Math.abs(ey - sy) * 0.5, 36);
    c1x = sx;
    c1y = sy + dir * curve;
    c2x = ex;
    c2y = ey - dir * curve;
  } else {
    // Same-row horizontal connection
    const dir = dx >= 0 ? 1 : -1;
    sx = a.x + dir * (NODE_W / 2);
    ex = b.x - dir * (NODE_W / 2);
    c1x = (sx + ex) / 2;
    c1y = sy - 34;
    c2x = (sx + ex) / 2;
    c2y = ey - 34;
  }

  // Midpoint on cubic bezier at t = 0.5
  const midX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * ex;
  const midY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ey;

  return {
    path: `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`,
    midX,
    midY,
  };
}

export interface ArchitectureDiagramProps {
  selectedModuleId: string;
  activeFlow: EndToEndFlow;
  selectedStepNumber: number | null;
  onSelectModule: (mod: ArchModule) => void;
  onSelectStep: (stepNumber: number, moduleId: string) => void;
}

export function ArchitectureDiagram({
  selectedModuleId,
  activeFlow,
  selectedStepNumber,
  onSelectModule,
  onSelectStep,
}: ArchitectureDiagramProps) {
  const [zoom, setZoom] = useState(1);
  const [animateFlow, setAnimateFlow] = useState(true);

  const flowSegments = activeFlow.steps.slice(0, -1).map((step, idx) => {
    const nextStep = activeFlow.steps[idx + 1]!;
    return {
      id: `${activeFlow.id}-${step.stepNumber}-${nextStep.stepNumber}`,
      fromStep: step,
      toStep: nextStep,
      geometry: computeBezierEdge(step.moduleId, nextStep.moduleId),
    };
  });

  return (
    <div className="space-y-3">
      {/* Diagram Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EBEBEB] bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6A6A6A]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#222222]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#008A05]" />
            Implemented
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#222222]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
            Partial (Scaffold)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#C81E4A]">
            <span className="h-2.5 w-5 rounded-full bg-[#FF385C]" />
            Active E2E Flow
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAnimateFlow((prev) => !prev)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              animateFlow
                ? 'border-[#FF385C]/40 bg-[#FFF1F3] text-[#C81E4A]'
                : 'border-[#DDDDDD] bg-white text-[#6A6A6A] hover:text-[#222222]'
            }`}
          >
            {animateFlow ? (
              <Pause className="h-3 w-3" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            {animateFlow ? 'Flow Live' : 'Paused'}
          </button>

          <div className="inline-flex items-center rounded-full border border-[#DDDDDD] bg-[#F7F7F7] p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
              title="Zoom out"
              className="cursor-pointer rounded-full p-1 text-[#6A6A6A] hover:bg-white hover:text-[#222222]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Reset zoom"
              className="inline-flex cursor-pointer items-center gap-1 px-2 font-mono text-[11px] font-semibold text-[#222222]"
            >
              {Math.round(zoom * 100)}%
              {zoom !== 1 ? <RotateCcw className="h-3 w-3" /> : null}
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
              title="Zoom in"
              className="cursor-pointer rounded-full p-1 text-[#6A6A6A] hover:bg-white hover:text-[#222222]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive SVG Node-and-Edge Canvas */}
      <div className="overflow-auto rounded-2xl border border-[#EBEBEB] bg-[#FAFAFA] shadow-xs">
        <div
          style={{
            width: `${zoom * 100}%`,
            minWidth: '760px',
          }}
        >
          <svg
            viewBox="0 0 1040 620"
            className="block h-auto w-full select-none"
            role="img"
            aria-label="Interactive System Architecture and End-to-End Flow Diagram"
          >
            <defs>
              <pattern
                id="archDots"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <rect width="24" height="24" fill="#FAFAFA" />
                <circle cx="12" cy="12" r="1.1" fill="#E0E0E0" />
              </pattern>

              <filter id="nodeShadow" x="-10%" y="-10%" width="120%" height="130%">
                <feDropShadow
                  dx="0"
                  dy="3"
                  stdDeviation="4"
                  floodColor="#000000"
                  floodOpacity="0.06"
                />
              </filter>

              <marker
                id="arrowMuted"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#C8C8C8" />
              </marker>

              <marker
                id="arrowCoral"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#FF385C" />
              </marker>
            </defs>

            {/* Dot Grid Background */}
            <rect width="1040" height="620" fill="url(#archDots)" />

            {/* Subtle Layer Bands */}
            {[
              { y: 18, h: 120, label: 'INTERFACES' },
              { y: 170, h: 120, label: 'SERVICES & MCP' },
              { y: 326, h: 120, label: 'SHARED CORE' },
              { y: 480, h: 120, label: 'EXTERNAL & RUNTIME' },
            ].map((band) => (
              <g key={band.label}>
                <rect
                  x={16}
                  y={band.y}
                  width={1008}
                  height={band.h}
                  rx={16}
                  fill="#FFFFFF"
                  fillOpacity={0.55}
                  stroke="#EFEFEF"
                  strokeWidth={1}
                />
                <text
                  x={30}
                  y={band.y + 18}
                  fontSize={9.5}
                  fontWeight={700}
                  letterSpacing="0.14em"
                  fill="#9A9A9A"
                >
                  {band.label}
                </text>
              </g>
            ))}

            {/* Base Structural Edges */}
            {BASE_EDGES.map(([fromId, toId]) => {
              const geom = computeBezierEdge(fromId, toId);
              if (!geom) return null;
              return (
                <path
                  key={`${fromId}->${toId}`}
                  d={geom.path}
                  fill="none"
                  stroke="#D6D6D6"
                  strokeWidth={1.6}
                  markerEnd="url(#arrowMuted)"
                />
              );
            })}

            {/* Active End-to-End Flow Edges + Animated Packet Dots */}
            {flowSegments.map((seg) => {
              if (!seg.geometry) return null;
              const isSelectedEdge =
                selectedStepNumber === seg.fromStep.stepNumber ||
                selectedStepNumber === seg.toStep.stepNumber;
              return (
                <g key={seg.id}>
                  <path
                    d={seg.geometry.path}
                    fill="none"
                    stroke="#FF385C"
                    strokeWidth={isSelectedEdge ? 3.4 : 2.5}
                    strokeDasharray={animateFlow ? '7 5' : undefined}
                    markerEnd="url(#arrowCoral)"
                  />

                  {animateFlow ? (
                    <circle r={4.5} fill="#FF385C">
                      <animateMotion
                        dur="2.1s"
                        repeatCount="indefinite"
                        path={seg.geometry.path}
                      />
                    </circle>
                  ) : null}

                  {/* Clickable Edge Step Pill */}
                  <g
                    transform={`translate(${seg.geometry.midX}, ${seg.geometry.midY})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() =>
                      onSelectStep(seg.toStep.stepNumber, seg.toStep.moduleId)
                    }
                  >
                    <rect
                      x={-20}
                      y={-10}
                      width={40}
                      height={20}
                      rx={10}
                      fill={isSelectedEdge ? '#222222' : '#FF385C'}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={700}
                      fill="#FFFFFF"
                    >
                      {seg.fromStep.stepNumber}→{seg.toStep.stepNumber}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 12 Interactive Module Nodes */}
            {ARCHITECTURE_MODULES.map((mod) => {
              const pos = NODE_POSITIONS[mod.id];
              if (!pos) return null;

              const isSelected = mod.id === selectedModuleId;
              const inFlow = activeFlow.involvedModuleIds.includes(mod.id);
              const stepNums = activeFlow.steps
                .filter((s) => s.moduleId === mod.id)
                .map((s) => s.stepNumber);

              const statusColor =
                mod.status === 'implemented' ? '#008A05' : '#D97706';

              return (
                <g
                  key={mod.id}
                  transform={`translate(${pos.x - NODE_W / 2}, ${pos.y - NODE_H / 2})`}
                  style={{ cursor: 'pointer' }}
                  opacity={isSelected || inFlow ? 1 : 0.42}
                  onClick={() => onSelectModule(mod)}
                >
                  <rect
                    width={NODE_W}
                    height={NODE_H}
                    rx={14}
                    fill={inFlow ? '#FFFDFD' : '#FFFFFF'}
                    stroke={
                      isSelected
                        ? '#222222'
                        : inFlow
                          ? '#FF385C'
                          : '#DDDDDD'
                    }
                    strokeWidth={isSelected ? 2.5 : inFlow ? 1.8 : 1.2}
                    filter="url(#nodeShadow)"
                  />

                  {/* Status Dot + Phase Tag */}
                  <circle cx={16} cy={17} r={4.5} fill={statusColor} />
                  <text
                    x={26}
                    y={20}
                    fontSize={9.5}
                    fontWeight={700}
                    fill={statusColor}
                  >
                    {mod.status === 'implemented' ? 'LIVE' : 'PARTIAL'} · P{mod.phase}
                  </text>

                  {/* Flow Step Badge */}
                  {stepNums.length > 0 ? (
                    <g transform={`translate(${NODE_W - 10}, 16)`}>
                      <rect
                        x={-44}
                        y={-9}
                        width={44}
                        height={18}
                        rx={9}
                        fill="#FF385C"
                      />
                      <text
                        x={-22}
                        y={3.5}
                        textAnchor="middle"
                        fontSize={9}
                        fontWeight={700}
                        fill="#FFFFFF"
                      >
                        S{stepNums.join(',')}
                      </text>
                    </g>
                  ) : null}

                  {/* Module Name */}
                  <text
                    x={12}
                    y={40}
                    fontSize={12}
                    fontWeight={700}
                    fill="#222222"
                  >
                    {mod.name.length > 24
                      ? `${mod.name.slice(0, 23)}…`
                      : mod.name}
                  </text>

                  {/* Path */}
                  <text
                    x={12}
                    y={54}
                    fontSize={9.5}
                    fontFamily="JetBrains Mono, monospace"
                    fill="#717171"
                  >
                    {mod.path}
                  </text>

                  {/* Progress Track */}
                  <rect
                    x={12}
                    y={62}
                    width={NODE_W - 24}
                    height={4}
                    rx={2}
                    fill="#EFEFEF"
                  />
                  <rect
                    x={12}
                    y={62}
                    width={((NODE_W - 24) * mod.progressPct) / 100}
                    height={4}
                    rx={2}
                    fill={statusColor}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
