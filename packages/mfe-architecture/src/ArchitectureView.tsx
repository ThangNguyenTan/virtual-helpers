import {
  Badge,
  type BadgeTone,
  Button,
  CategoryTabs,
  MetricTile,
  SectionHeader,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  Network,
} from 'lucide-react';
import { useHqStore } from '@virtual-office/hq-state';
import { useMemo, useState } from 'react';
import {
  ARCH_LAYERS,
  ARCHITECTURE_MODULES,
  type ArchModule,
  END_TO_END_FLOWS,
  type ImplStatus,
} from './architectureRegistry.js';
import { ArchitectureDiagram } from './ArchitectureDiagram.js';

function statusTone(status: ImplStatus): BadgeTone {
  if (status === 'implemented') {
    return 'success';
  }
  if (status === 'partial') {
    return 'warning';
  }
  return 'neutral';
}

function statusLabel(status: ImplStatus): string {
  if (status === 'implemented') {
    return 'Implemented';
  }
  if (status === 'partial') {
    return 'Partial (Scaffold)';
  }
  return 'Planned';
}

export function ArchitectureView() {
  const { snapshot, knowledgeDocs, setActiveView } = useHqStore();

  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    'vcs-bitbucket-mcp',
  );
  const [selectedFlowId, setSelectedFlowId] = useState<string>(
    'hitl-bitbucket-comment',
  );
  const [selectedStepNumber, setSelectedStepNumber] = useState<number | null>(
    1,
  );
  const [mapMode, setMapMode] = useState<'diagram' | 'matrix'>('diagram');
  const [inspectorTab, setInspectorTab] = useState<'flow' | 'module'>('flow');

  const selectedModule: ArchModule =
    ARCHITECTURE_MODULES.find((m) => m.id === selectedModuleId) ??
    ARCHITECTURE_MODULES[0]!;

  const activeFlow =
    END_TO_END_FLOWS.find((f) => f.id === selectedFlowId) ??
    END_TO_END_FLOWS[0]!;

  const counts = useMemo(() => {
    const implemented = ARCHITECTURE_MODULES.filter(
      (m) => m.status === 'implemented',
    ).length;
    const partial = ARCHITECTURE_MODULES.filter(
      (m) => m.status === 'partial',
    ).length;
    const totalChunks = knowledgeDocs.reduce(
      (acc, d) => acc + (d.chunkCount ?? 0),
      0,
    );
    const phase1Modules = ARCHITECTURE_MODULES.filter((m) => m.phase === 1);
    const phase1Pct = Math.round(
      phase1Modules.reduce((acc, m) => acc + m.progressPct, 0) /
        Math.max(phase1Modules.length, 1),
    );
    return { implemented, partial, totalChunks, phase1Pct };
  }, [knowledgeDocs]);

  const handleSelectModule = (mod: ArchModule) => {
    setSelectedModuleId(mod.id);
    if (!activeFlow.involvedModuleIds.includes(mod.id)) {
      const nextFlowId = mod.relatedFlowIds[0];
      if (nextFlowId) {
        setSelectedFlowId(nextFlowId);
      }
    }
  };

  return (
    <div className="vo-fade-up space-y-6">
      {/* Top Architecture & Live Status Summary */}
      <SurfaceCard elevation="floating" padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="vo-display text-2xl font-bold text-[#222222]">
                System Architecture &amp; End-to-End Flow Tracker
              </h1>
              <Badge tone="success" dot>
                Phase 1: {counts.phase1Pct}% Complete
              </Badge>
              <Badge tone="brand">
                {END_TO_END_FLOWS.length} Traceable Flows
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[#6A6A6A]">
              Click any module or choose a flow below to trace data end-to-end
              across UI, MCP servers, SQLite WAL, and external tools, plus live
              implementation status.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-[#DDDDDD] bg-[#F7F7F7] p-0.5">
              <button
                type="button"
                onClick={() => setMapMode('diagram')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  mapMode === 'diagram'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                <Network className="h-3.5 w-3.5" />
                Diagram
              </button>
              <button
                type="button"
                onClick={() => setMapMode('matrix')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  mapMode === 'matrix'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Status Matrix
              </button>
            </div>
            <div className="rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] px-3.5 py-2 font-mono text-xs text-[#222222]">
              ARCHITECTURE.md
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricTile
            label="Implemented Modules"
            value={`${counts.implemented} / ${ARCHITECTURE_MODULES.length}`}
            subtitle="All Phase 1 core & UI live"
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
          <MetricTile
            label="Phase 2–3 Scaffolds"
            value={String(counts.partial)}
            subtitle="Compiled & typed, daemons next"
            icon={<Clock className="h-5 w-5" />}
          />
          <MetricTile
            label="SQLite Knowledge & RAG"
            value={`${knowledgeDocs.length} docs`}
            subtitle={`${counts.totalChunks} FTS5 + 256d vector chunks`}
            icon={<Database className="h-5 w-5" />}
          />
          <MetricTile
            label="Live Telemetry & HITL"
            value={`${snapshot?.pendingActions.length ?? 0} actions`}
            subtitle={`${snapshot?.agentRuns.length ?? 0} agent runs recorded`}
            icon={<Cpu className="h-5 w-5" />}
            highlight
          />
        </div>
      </SurfaceCard>

      {/* End-to-End Flow Selector Strip */}
      <SurfaceCard elevation="subtle" padding="md">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6A6A6A]">
            Select End-to-End Flow to Trace
          </span>
          <span className="text-xs text-[#717171]">
            Highlighted nodes on the map show the exact execution path
          </span>
        </div>
        <CategoryTabs
          activeId={selectedFlowId}
          onChange={(id) => {
            setSelectedFlowId(id);
            setInspectorTab('flow');
            const targetFlow = END_TO_END_FLOWS.find((f) => f.id === id);
            if (targetFlow?.steps[0]) {
              setSelectedModuleId(targetFlow.steps[0].moduleId);
              setSelectedStepNumber(targetFlow.steps[0].stepNumber);
            }
          }}
          items={END_TO_END_FLOWS.map((flow) => ({
            id: flow.id,
            label: flow.shortLabel,
            icon:
              flow.status === 'implemented' ? (
                <GitBranch className="h-4 w-4 text-[#008A05]" />
              ) : (
                <Clock className="h-4 w-4 text-[#D97706]" />
              ),
            count: flow.steps.length,
          }))}
        />
      </SurfaceCard>

      {/* Asymmetric 8 / 4 Interactive Diagram + Sticky End-to-End Flow Inspector */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Left 8 Cols: Interactive SVG Diagram OR Status Matrix */}
        <div className="space-y-3 xl:col-span-8">
          {mapMode === 'diagram' ? (
            <ArchitectureDiagram
              selectedModuleId={selectedModule.id}
              activeFlow={activeFlow}
              selectedStepNumber={selectedStepNumber}
              onSelectModule={(mod) => {
                handleSelectModule(mod);
                const matchingStep = activeFlow.steps.find(
                  (s) => s.moduleId === mod.id,
                );
                setSelectedStepNumber(matchingStep?.stepNumber ?? null);
              }}
              onSelectStep={(stepNumber, moduleId) => {
                setSelectedStepNumber(stepNumber);
                setSelectedModuleId(moduleId);
                setInspectorTab('flow');
              }}
            />
          ) : (
          ARCH_LAYERS.map((layer, layerIdx) => {
            const mods = ARCHITECTURE_MODULES.filter(
              (m) => m.layer === layer.id,
            );
            return (
              <div key={layer.id} className="space-y-2.5">
                <SurfaceCard elevation="subtle" padding="md" className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="vo-display text-sm font-bold text-[#222222]">
                        {layer.label}
                      </h2>
                      <p className="text-xs text-[#6A6A6A]">{layer.subtitle}</p>
                    </div>
                    <Badge tone="neutral">{mods.length} nodes</Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {mods.map((mod) => {
                      const isSelected = mod.id === selectedModule.id;
                      const flowStepsForMod = activeFlow.steps.filter(
                        (s) => s.moduleId === mod.id,
                      );
                      const inActiveFlow =
                        activeFlow.involvedModuleIds.includes(mod.id);

                      return (
                        <div
                          key={mod.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectModule(mod)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectModule(mod);
                            }
                          }}
                          className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all duration-150 ${
                            isSelected
                              ? 'border-[#222222] bg-[#FAFAFA] ring-2 ring-[#222222]'
                              : inActiveFlow
                                ? 'border-[#FF385C] bg-[#FFF9FA] ring-1 ring-[#FF385C]/30 hover:-translate-y-0.5'
                                : 'border-[#EBEBEB] bg-white opacity-55 hover:opacity-100'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <Badge tone={statusTone(mod.status)} dot>
                              {statusLabel(mod.status)}
                            </Badge>
                            <div className="flex items-center gap-1.5">
                              {flowStepsForMod.length > 0 ? (
                                <span className="vo-brand-gradient rounded-full px-2 py-0.5 text-[10px] font-bold text-white">
                                  Step{' '}
                                  {flowStepsForMod
                                    .map((s) => s.stepNumber)
                                    .join(', ')}
                                </span>
                              ) : null}
                              <span className="rounded bg-[#F2F2F2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6A6A6A]">
                                P{mod.phase}
                              </span>
                            </div>
                          </div>

                          <h3 className="vo-display mt-2 text-sm font-bold text-[#222222]">
                            {mod.name}
                          </h3>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-[#717171]">
                            {mod.path}
                          </p>

                          {/* Implementation Progress Bar */}
                          <div className="mt-3 flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EFEFEF]">
                              <div
                                className={
                                  mod.status === 'implemented'
                                    ? 'h-full rounded-full bg-[#008A05]'
                                    : 'h-full rounded-full bg-[#D97706]'
                                }
                                style={{ width: `${mod.progressPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] font-semibold text-[#6A6A6A]">
                              {mod.progressPct}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </SurfaceCard>

                {layerIdx < ARCH_LAYERS.length - 1 ? (
                  <div className="flex justify-center">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#EBEBEB] bg-white text-[#717171]">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </span>
                  </div>
                ) : null}
              </div>
            );
          })
          )}
        </div>

        {/* Right 4 Cols: Sticky Floating Flow & Module Inspector */}
        <div className="xl:col-span-4">
          <SurfaceCard
            elevation="floating"
            padding="lg"
            className="space-y-4 lg:sticky lg:top-24"
          >
            {/* Inspector Mode Switcher */}
            <div className="flex items-center gap-1.5 rounded-full border border-[#DDDDDD] bg-[#F7F7F7] p-1">
              <button
                type="button"
                onClick={() => setInspectorTab('flow')}
                className={`flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  inspectorTab === 'flow'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                End-to-End Flow Trace
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('module')}
                className={`flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  inspectorTab === 'module'
                    ? 'bg-[#222222] text-white'
                    : 'text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                Module Details ({selectedModule.progressPct}%)
              </button>
            </div>

            {inspectorTab === 'flow' ? (
              <div className="space-y-4">
                <div className="space-y-2 border-b border-[#EBEBEB] pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={statusTone(activeFlow.status)} dot>
                      {statusLabel(activeFlow.status)} · Phase {activeFlow.phase}
                    </Badge>
                    <span className="font-mono text-[11px] text-[#717171]">
                      {activeFlow.steps.length} steps
                    </span>
                  </div>
                  <h2 className="vo-display text-lg font-bold text-[#222222]">
                    {activeFlow.title}
                  </h2>
                  <div className="space-y-1 rounded-xl bg-[#F7F7F7] p-3 text-xs">
                    <p>
                      <span className="font-semibold text-[#222222]">
                        Trigger:
                      </span>{' '}
                      <span className="text-[#6A6A6A]">{activeFlow.trigger}</span>
                    </p>
                    <p>
                      <span className="font-semibold text-[#222222]">
                        Outcome:
                      </span>{' '}
                      <span className="text-[#6A6A6A]">{activeFlow.outcome}</span>
                    </p>
                  </div>
                </div>

                {/* Vertical Numbered End-to-End Timeline */}
                <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
                  {activeFlow.steps.map((step) => {
                    const isFocusedModule =
                      step.stepNumber === selectedStepNumber ||
                      step.moduleId === selectedModule.id;
                    const stepMod = ARCHITECTURE_MODULES.find(
                      (m) => m.id === step.moduleId,
                    );
                    return (
                      <button
                        key={step.stepNumber}
                        type="button"
                        onClick={() => {
                          setSelectedModuleId(step.moduleId);
                          setSelectedStepNumber(step.stepNumber);
                        }}
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition ${
                          isFocusedModule
                            ? 'border-[#FF385C] bg-[#FFF9FA]'
                            : 'border-[#EBEBEB] bg-white hover:border-[#222222]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isFocusedModule
                              ? 'vo-brand-gradient text-white'
                              : 'bg-[#222222] text-white'
                          }`}
                        >
                          {step.stepNumber}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-xs font-bold text-[#222222]">
                              {step.title}
                            </span>
                            <Badge tone={statusTone(step.status)}>
                              {step.mechanism}
                            </Badge>
                          </div>
                          <p className="text-xs leading-relaxed text-[#6A6A6A]">
                            {step.detail}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-[#717171]">
                            <span>{stepMod?.name ?? step.moduleId}</span>
                            <span className="truncate">{step.artifactOrFile}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2 border-b border-[#EBEBEB] pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={statusTone(selectedModule.status)} dot>
                      {statusLabel(selectedModule.status)} ·{' '}
                      {selectedModule.progressPct}%
                    </Badge>
                    <span className="font-mono text-xs text-[#6A6A6A]">
                      Phase {selectedModule.phase}
                    </span>
                  </div>
                  <h2 className="vo-display text-lg font-bold text-[#222222]">
                    {selectedModule.name}
                  </h2>
                  <p className="font-mono text-xs text-[#717171]">
                    {selectedModule.packageName} ({selectedModule.path})
                  </p>
                  <p className="text-xs leading-relaxed text-[#6A6A6A]">
                    {selectedModule.summary}
                  </p>
                </div>

                {/* Implemented Checklist */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#006B04]">
                    Implemented ({selectedModule.implementedItems.length})
                  </p>
                  <ul className="space-y-1 text-xs text-[#222222]">
                    {selectedModule.implementedItems.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#008A05]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Remaining Checklist */}
                {selectedModule.remainingItems.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
                      Remaining / Next ({selectedModule.remainingItems.length})
                    </p>
                    <ul className="space-y-1 text-xs text-[#6A6A6A]">
                      {selectedModule.remainingItems.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {/* Tables & Endpoints */}
                {selectedModule.tablesTouched.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6A6A6A]">
                      SQLite Tables
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedModule.tablesTouched.map((tbl) => (
                        <span
                          key={tbl}
                          className="rounded-full bg-[#F7F7F7] px-2.5 py-0.5 font-mono text-[11px] text-[#222222]"
                        >
                          {tbl}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {selectedModule.relatedFlowIds.length > 0 ? (
                  <div className="space-y-1.5 border-t border-[#EBEBEB] pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6A6A6A]">
                      Participates in Flows
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedModule.relatedFlowIds.map((fid) => {
                        const f = END_TO_END_FLOWS.find((x) => x.id === fid);
                        if (!f) return null;
                        return (
                          <Button
                            key={fid}
                            variant="subtle"
                            size="sm"
                            pill
                            leftIcon={<ArrowRight className="h-3 w-3" />}
                            onClick={() => {
                              setSelectedFlowId(fid);
                              setInspectorTab('flow');
                            }}
                          >
                            {f.shortLabel}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {selectedModule.appViewLink ? (
                  <Button
                    variant="brand"
                    size="md"
                    fullWidth
                    leftIcon={<ExternalLink className="h-4 w-4" />}
                    onClick={() => setActiveView(selectedModule.appViewLink!)}
                  >
                    Open in HQ App
                  </Button>
                ) : null}
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
