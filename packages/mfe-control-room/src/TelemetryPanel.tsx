import type {
  TelemetryEvent,
  TelemetrySummary,
} from '@virtual-office/shared-types';
import { EmptyState, SurfaceCard } from '@virtual-office/ui-kit';
import { Activity } from 'lucide-react';

interface TelemetryPanelProps {
  summary: TelemetrySummary | undefined;
  events: TelemetryEvent[];
}

export function TelemetryPanel({ summary, events }: TelemetryPanelProps) {
  const byService = summary?.byService ?? [];
  const maxCost = Math.max(...byService.map((item) => item.costUsd), 0.0001);

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#6A6A6A]">
          Spend &amp; Tokens by Service (Today)
        </p>
        {byService.length === 0 ? (
          <p className="text-xs text-[#717171]">No telemetry recorded today.</p>
        ) : (
          <div className="space-y-2.5">
            {byService.map((svc) => {
              const pct = Math.max((svc.costUsd / maxCost) * 100, 5);
              const tokens = svc.inputTokens + svc.outputTokens;
              return (
                <SurfaceCard key={svc.serviceName} elevation="flat" padding="sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-[#222222]">
                      {svc.serviceName}
                    </span>
                    <span className="font-mono text-[#6A6A6A]">
                      {tokens.toLocaleString('en-US')} tok · $
                      {svc.costUsd.toFixed(4)}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F2F2F2]">
                    <div
                      className="vo-brand-gradient h-full rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#6A6A6A]">
          Recent Telemetry Events
        </p>
        {events.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No telemetry events yet"
            description="Tool calls, LLM usage, and approval decisions appear here automatically."
          />
        ) : (
          <div className="space-y-1.5">
            {events.slice(0, 12).map((evt) => (
              <div
                key={evt.id}
                className="flex items-center justify-between rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] px-3 py-2 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-mono font-semibold text-[#222222]">
                    {evt.eventType}
                  </span>
                  <span className="ml-2 text-[#6A6A6A]">{evt.serviceName}</span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-[#717171]">
                  {new Date(evt.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
