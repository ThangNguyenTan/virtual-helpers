import type { AgentRun } from '@virtual-office/shared-types';
import { Badge, type BadgeTone, EmptyState, SurfaceCard } from '@virtual-office/ui-kit';
import { Bot, FolderGit2 } from 'lucide-react';

function runTone(status: AgentRun['status']): BadgeTone {
  switch (status) {
    case 'running':
      return 'info';
    case 'waiting_approval':
      return 'warning';
    case 'completed':
      return 'success';
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function AgentFloorPanel({ runs }: { runs: AgentRun[] }) {
  if (runs.length === 0) {
    return (
      <EmptyState
        icon={<Bot className="h-5 w-5" />}
        title="Agent Floor is idle"
        description="Worker runs from code-runner-worker and MCP sessions appear here in real time."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {runs.map((run) => {
        const totalTokens = run.inputTokens + run.outputTokens;
        return (
          <SurfaceCard key={run.id} elevation="flat" padding="sm" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[#222222]">
                {run.agentName}
              </span>
              <Badge tone={runTone(run.status)} dot>
                {run.status}
              </Badge>
            </div>

            <p className="text-xs leading-relaxed text-[#6A6A6A]">
              {run.taskTitle}
            </p>

            {run.worktreePath ? (
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#717171]">
                <FolderGit2 className="h-3.5 w-3.5" />
                {run.worktreePath}
              </p>
            ) : null}

            <div className="flex items-center justify-between border-t border-[#EBEBEB] pt-2 text-[11px] text-[#6A6A6A]">
              <span>{run.model ?? run.serviceName}</span>
              <span className="font-mono font-medium text-[#222222]">
                {totalTokens.toLocaleString('en-US')} tok · $
                {run.costUsd.toFixed(4)}
              </span>
            </div>
          </SurfaceCard>
        );
      })}
    </div>
  );
}
