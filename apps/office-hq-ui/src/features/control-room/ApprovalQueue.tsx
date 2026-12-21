import type { PendingAction } from '@virtual-office/shared-types';
import {
  Badge,
  type BadgeTone,
  CategoryTabs,
  EmptyState,
  SectionHeader,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  CheckCircle2,
  Clock,
  Inbox,
  Layers,
  PlayCircle,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useEffect } from 'react';
import { type ApprovalFilter, useHqStore } from '../../store/hqStore.js';

function riskTone(risk: PendingAction['riskLevel']): BadgeTone {
  if (risk === 'high') {
    return 'danger';
  }
  if (risk === 'medium') {
    return 'warning';
  }
  return 'success';
}

function statusTone(status: PendingAction['status']): BadgeTone {
  switch (status) {
    case 'pending':
      return 'warning';
    case 'approved':
      return 'success';
    case 'executed':
      return 'info';
    case 'rejected':
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function ApprovalQueue() {
  const {
    snapshot,
    statusFilter,
    setStatusFilter,
    selectedActionId,
    setSelectedActionId,
  } = useHqStore();

  const actions = snapshot?.pendingActions ?? [];
  const counts = {
    pending: actions.filter((a) => a.status === 'pending').length,
    approved: actions.filter((a) => a.status === 'approved').length,
    rejected: actions.filter((a) => a.status === 'rejected').length,
    executed: actions.filter((a) => a.status === 'executed').length,
    all: actions.length,
  };

  const filtered =
    statusFilter === 'all'
      ? actions
      : actions.filter((item) => item.status === statusFilter);

  useEffect(() => {
    if (filtered.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key === 'j' || e.key === 'k') {
        e.preventDefault();
        const curIdx = filtered.findIndex((a) => a.id === selectedActionId);
        const nextIdx =
          e.key === 'j'
            ? Math.min(filtered.length - 1, curIdx + 1)
            : Math.max(0, (curIdx === -1 ? 0 : curIdx) - 1);
        const next = filtered[nextIdx];
        if (next) setSelectedActionId(next.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filtered, selectedActionId, setSelectedActionId]);

  return (
    <SurfaceCard elevation="subtle" padding="lg" className="space-y-5">
      <SectionHeader
        title="Approval Queue"
        subtitle="Every external mutation pauses here until you approve."
        rightSlot={
          <span className="text-xs font-medium text-[#6A6A6A]">
            {filtered.length} shown
          </span>
        }
      />

      <CategoryTabs
        activeId={statusFilter}
        onChange={(id) => setStatusFilter(id as ApprovalFilter)}
        items={[
          {
            id: 'pending',
            label: 'Pending',
            icon: <ShieldAlert className="h-4 w-4" />,
            count: counts.pending,
          },
          {
            id: 'approved',
            label: 'Approved',
            icon: <CheckCircle2 className="h-4 w-4" />,
            count: counts.approved,
          },
          {
            id: 'rejected',
            label: 'Rejected',
            icon: <XCircle className="h-4 w-4" />,
            count: counts.rejected,
          },
          {
            id: 'executed',
            label: 'Executed',
            icon: <PlayCircle className="h-4 w-4" />,
            count: counts.executed,
          },
          {
            id: 'all',
            label: 'All',
            icon: <Layers className="h-4 w-4" />,
            count: counts.all,
          },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title={`No ${statusFilter === 'all' ? '' : statusFilter} approvals`}
          description="Open Studio Menu → Simulate HITL Action (or Ctrl+K → Simulate HITL Approval) to test the HITL gate."
        />
      ) : (
        <div className="max-h-[380px] space-y-3 overflow-y-auto px-1 py-1.5">
          {filtered.map((action) => {
            const isSelected = action.id === selectedActionId;
            return (
              <SurfaceCard
                key={action.id}
                elevation="flat"
                padding="sm"
                interactive
                selected={isSelected}
                onClick={() => setSelectedActionId(action.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedActionId(action.id);
                  }
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone={riskTone(action.riskLevel)} dot>
                      {action.riskLevel} risk
                    </Badge>
                    <Badge tone={statusTone(action.status)}>
                      {action.status}
                    </Badge>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#717171]">
                    <Clock className="h-3 w-3" />
                    {new Date(action.createdAt).toLocaleTimeString()}
                  </span>
                </div>

                <h3 className="vo-display mt-2.5 text-sm font-semibold text-[#222222]">
                  {action.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6A6A6A]">
                  {action.summary}
                </p>

                <div className="mt-2.5 flex items-center justify-between border-t border-[#EBEBEB] pt-2 text-[11px] text-[#717171]">
                  <span className="font-mono">{action.sourceService}</span>
                  <span className="font-mono">{action.actionType}</span>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </SurfaceCard>
  );
}
