import {
  Badge,
  type BadgeTone,
  Button,
  MetricTile,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  Layers,
  Network,
} from 'lucide-react';
import { useState } from 'react';
import { type HqView, useHqStore } from '../../store/hqStore.js';

type ImplStatus = 'implemented' | 'partial';

interface ArchModule {
  id: string;
  name: string;
  layer: 'Interface' | 'Service' | 'Core';
  path: string;
  status: ImplStatus;
  summary: string;
  view?: HqView;
}

interface EndToEndFlow {
  id: string;
  title: string;
  summary: string;
  modules: string[];
  steps: string[];
}

const MODULES: ArchModule[] = [
  {
    id: 'hq-ui',
    name: 'HQ Shell & Runeterra Atlas',
    layer: 'Interface',
    path: 'apps/office-hq-ui/src',
    status: 'implemented',
    summary: 'React 19 + Vite workspace with Runeterra Atlas, Mail, Sources, Operations & KnowledgeHub.',
    view: 'office',
  },
  {
    id: 'hq-api',
    name: 'HQ Local API & Bridges',
    layer: 'Interface',
    path: 'apps/office-hq-ui/server',
    status: 'implemented',
    summary: 'Native node:http server, AGY/OpenCode SSE transcript streams, Outlook sync & KnowledgeHub proxy.',
    view: 'operations',
  },
  {
    id: 'telegram-hub',
    name: 'Telegram Hub (grammY)',
    layer: 'Service',
    path: 'services/telegram-hub',
    status: 'implemented',
    summary: 'Interactive HITL Approve/Reject bot, voice-note ingest & morning cron briefings.',
    view: 'settings',
  },
  {
    id: 'bitbucket-mcp',
    name: 'Bitbucket & RAG MCP',
    layer: 'Service',
    path: 'services/vcs-bitbucket-mcp',
    status: 'implemented',
    summary: 'MCP stdio server for PRs, diffs, HITL-gated comments & hybrid RAG search.',
    view: 'sources',
  },
  {
    id: 'workers',
    name: 'Phase 2–3 Workers',
    layer: 'Service',
    path: 'services/{code-runner,comms-bridge,media}',
    status: 'partial',
    summary: 'Typed scaffolds for Git worktree runner, MTProto/Zalo bridge & 9:16 FFmpeg pipeline.',
    view: 'operations',
  },
  {
    id: 'shared-db',
    name: 'SQLite WAL & Hybrid RAG',
    layer: 'Core',
    path: 'packages/shared-db',
    status: 'implemented',
    summary: 'better-sqlite3 WAL store, atomic HITL decisions, FTS5 BM25 + 256d vector RRF search.',
    view: 'knowledge',
  },
  {
    id: 'shared-types',
    name: 'Unified Zod v4 Schemas',
    layer: 'Core',
    path: 'packages/shared-types',
    status: 'implemented',
    summary: 'Shared contracts for approvals, agent runs, inbox messages, sources & telemetry.',
  },
  {
    id: 'ui-kit',
    name: 'UI Kit & Design Tokens',
    layer: 'Core',
    path: 'packages/ui-kit',
    status: 'implemented',
    summary: 'Borderless Graphite Daylight & Warm Charcoal Dark tokens + React primitives.',
    view: 'uikit',
  },
];

const FLOWS: EndToEndFlow[] = [
  {
    id: 'hitl-bitbucket',
    title: 'HITL Bitbucket PR Comment',
    summary: 'Every external mutation pauses in SQLite pending_actions until a human approves.',
    modules: ['bitbucket-mcp', 'shared-db', 'telegram-hub', 'hq-api', 'hq-ui'],
    steps: [
      'MCP tool post_comment writes a pending row into SQLite pending_actions.',
      'Telegram Hub & HQ Operations surface the diff/message preview for review.',
      'Human clicks Approve -> atomic pendingActions.decide() + POST /api/webhooks/approval.',
      'execute_approved_comment posts to Bitbucket REST API and marks executed.',
    ],
  },
  {
    id: 'hybrid-rag',
    title: 'Multi-Format Upload & Hybrid RAG',
    summary: 'Drop PDF/DOCX/XLSX/MD files to chunk, embed locally, and index into FTS5.',
    modules: ['hq-ui', 'hq-api', 'shared-db', 'bitbucket-mcp'],
    steps: [
      'User drops a file in KnowledgeHub -> POST /api/knowledge/upload.',
      'doc-parser.ts extracts text; shared-db chunks & computes 256d vectors + FTS5 index.',
      'ragSearch() fuses BM25 + cosine similarity via Reciprocal Rank Fusion (RRF).',
    ],
  },
  {
    id: 'agy-stream',
    title: 'AGY & OpenCode Live Session Stream',
    summary: 'Real-time 2-way SSE transcript streaming and prompt dispatch across repos.',
    modules: ['hq-ui', 'hq-api', 'shared-db'],
    steps: [
      'hq-api scans AGY conversations & OpenCode sandboxes and maps repos to Runeterra regions.',
      'Opening an agent subscribes to /api/agy/transcript/:id/stream via EventSource.',
      'User prompts spawn/resume turns in the target workspace and stream live tool calls & checklists.',
    ],
  },
  {
    id: 'kh-sync',
    title: 'KnowledgeHub Work Graph Sync',
    summary: 'Bridges :4810 Jira/Bitbucket/Outlook clusters into local SQLite & briefings.',
    modules: ['hq-ui', 'hq-api', 'shared-db'],
    steps: [
      'GET /api/knowledge-hub/brief proxies live clusters from KnowledgeHub (:4810).',
      'POST /api/knowledge-hub/sync persists cluster summaries into local source_items.',
      'Generate Requirement MD or ask the work graph directly from KnowledgeHub.',
    ],
  },
];

function statusTone(status: ImplStatus): BadgeTone {
  return status === 'implemented' ? 'success' : 'warning';
}

export function ArchitectureView() {
  const realAgents = useHqStore((s) => s.realAgents);
  const knowledgeDocs = useHqStore((s) => s.knowledgeDocs);
  const snapshot = useHqStore((s) => s.snapshot);
  const setActiveView = useHqStore((s) => s.setActiveView);

  const [selectedFlowId, setSelectedFlowId] = useState<string>(FLOWS[0]!.id);
  const activeFlow = FLOWS.find((f) => f.id === selectedFlowId) ?? FLOWS[0]!;
  const implementedCount = MODULES.filter((m) => m.status === 'implemented').length;

  return (
    <div className="vo-fade-up space-y-6">
      <SurfaceCard elevation="floating" padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="vo-display text-2xl font-bold text-[#222222]">
                System Architecture &amp; End-to-End Flows
              </h1>
              <Badge tone="success" dot>
                {implementedCount}/{MODULES.length} Core Modules Live
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[#6A6A6A]">
              Local-first TypeScript monorepo. Select a flow below to highlight participating layers.
            </p>
          </div>
          <div className="rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] px-3.5 py-2 font-mono text-xs text-[#222222]">
            ARCHITECTURE.md
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricTile
            label="Live Agent Sessions"
            value={String(realAgents.length)}
            subtitle="AGY & OpenCode sandboxes"
            icon={<Network className="h-5 w-5" />}
          />
          <MetricTile
            label="Knowledge Docs"
            value={String(knowledgeDocs.length)}
            subtitle="FTS5 + 256d vector RRF"
            icon={<Database className="h-5 w-5" />}
          />
          <MetricTile
            label="Approvals Recorded"
            value={String(snapshot?.pendingActions.length ?? 0)}
            subtitle="Strict HITL gate"
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
          <MetricTile
            label="Agent Runs"
            value={String(snapshot?.agentRuns.length ?? 0)}
            subtitle={`${snapshot?.summary.pendingApprovalsCount ?? 0} pending now`}
            icon={<Cpu className="h-5 w-5" />}
            highlight
          />
        </div>
      </SurfaceCard>

      {/* Flow Selector */}
      <SurfaceCard elevation="subtle" padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6A6A6A]">
            Trace End-to-End Flow
          </span>
          <div className="flex flex-wrap gap-1.5">
            {FLOWS.map((flow) => (
              <button
                key={flow.id}
                type="button"
                onClick={() => setSelectedFlowId(flow.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  flow.id === activeFlow.id
                    ? 'vo-btn-primary'
                    : 'vo-control text-[#525252] hover:text-[#171717]'
                }`}
              >
                {flow.title}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#F4F4F5] p-4 space-y-2">
          <p className="text-xs font-medium text-[#171717]">{activeFlow.summary}</p>
          <ol className="space-y-1.5 text-xs text-[#525252]">
            {activeFlow.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#2563eb]/15 font-mono text-[10px] font-semibold text-[#2563eb]">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </SurfaceCard>

      {/* Layered Modules Grid */}
      {(['Interface', 'Service', 'Core'] as const).map((layer) => (
        <div key={layer} className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#6A6A6A]">
            <Layers className="h-3.5 w-3.5" />
            <span>{layer} Layer</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.filter((m) => m.layer === layer).map((mod) => {
              const highlighted = activeFlow.modules.includes(mod.id);
              return (
                <SurfaceCard
                  key={mod.id}
                  elevation={highlighted ? 'floating' : 'subtle'}
                  padding="md"
                  selected={highlighted}
                  className="flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#171717]">
                        {mod.name}
                      </span>
                      <Badge tone={statusTone(mod.status)}>
                        {mod.status === 'implemented' ? 'Live' : 'Scaffold'}
                      </Badge>
                    </div>
                    <p className="font-mono text-[11px] text-[#737373]">{mod.path}</p>
                    <p className="text-xs leading-relaxed text-[#525252]">
                      {mod.summary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-medium text-[#737373]">
                      {highlighted ? (
                        <span className="inline-flex items-center gap-1 text-[#2563eb]">
                          <ArrowRight className="h-3 w-3" /> In active flow
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> Standby
                        </span>
                      )}
                    </span>
                    {mod.view ? (
                      <Button
                        variant="subtle"
                        size="sm"
                        onClick={() => setActiveView(mod.view!)}
                      >
                        <span className="inline-flex items-center gap-1">
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </span>
                      </Button>
                    ) : null}
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
