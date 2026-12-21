import type { TelemetrySummary } from '@virtual-office/shared-types';
import { MetricTile } from '@virtual-office/ui-kit';
import { Bot, Coins, Cpu, ShieldAlert } from 'lucide-react';

interface KpiStripProps {
  summary: TelemetrySummary | undefined;
}

export function KpiStrip({ summary }: KpiStripProps) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricTile
        label="Pending Approvals"
        value={summary ? String(summary.pendingApprovalsCount) : '-'}
        subtitle={
          summary
            ? `${summary.unreadInboxCount} unread inbox message(s)`
            : 'Waiting for sync'
        }
        icon={<ShieldAlert className="h-5 w-5" />}
        highlight={Boolean(summary && summary.pendingApprovalsCount > 0)}
      />

      <MetricTile
        label="Active Agents"
        value={summary ? String(summary.activeRunsCount) : '-'}
        subtitle={
          summary
            ? `${summary.completedRunsToday} completed · ${summary.failedRunsToday} failed today`
            : '-'
        }
        icon={<Bot className="h-5 w-5" />}
      />

      <MetricTile
        label="Today's Tokens"
        value={summary ? summary.totalTokens.toLocaleString('en-US') : '-'}
        subtitle={
          summary
            ? `${summary.inputTokens.toLocaleString('en-US')} in · ${summary.outputTokens.toLocaleString('en-US')} out`
            : '-'
        }
        icon={<Cpu className="h-5 w-5" />}
      />

      <MetricTile
        label="Today's Spend"
        value={summary ? `$${summary.costUsd.toFixed(4)}` : '-'}
        subtitle={summary ? `UTC ${summary.dateUtc}` : '-'}
        icon={<Coins className="h-5 w-5" />}
      />
    </section>
  );
}
