import { type SideTab, useHqStore } from '@virtual-office/hq-state';
import { Badge, Button, CategoryTabs, SurfaceCard } from '@virtual-office/ui-kit';
import { Activity, Bot, Film, MessageSquare, RefreshCw } from 'lucide-react';
import { AgentFloorPanel } from './AgentFloorPanel.js';
import { ApprovalInspector } from './ApprovalInspector.js';
import { ApprovalQueue } from './ApprovalQueue.js';
import { InboxPanel, MediaJobsPanel } from './CommsAndMediaPanel.js';
import { KpiStrip } from './KpiStrip.js';
import { TelemetryPanel } from './TelemetryPanel.js';

export function ControlRoomView() {
  const {
    snapshot,
    activeSideTab,
    setActiveSideTab,
    khConnected,
    khBaseUrl,
    khBrief,
    khSyncing,
    syncKnowledgeHub,
    setActiveView,
  } = useHqStore();

  return (
    <div className="vo-fade-up space-y-8">
      <KpiStrip summary={snapshot?.summary} />

      <SurfaceCard elevation="subtle" padding="md" className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={khConnected ? 'success' : 'neutral'} dot>
            {khConnected
              ? `KnowledgeHub Live (${khBaseUrl.replace(/^https?:\/\//, '')})`
              : 'KnowledgeHub Offline'}
          </Badge>
          {khBrief ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#484848]">
              <span className="font-semibold text-[#C13515]">
                Must Act: {khBrief.buckets.must_act_today.length}
              </span>
              <span>·</span>
              <span className="font-semibold text-[#92400E]">
                PRs &amp; Reviews: {khBrief.buckets.prs_and_reviews.length}
              </span>
              <span>·</span>
              <span>Waiting: {khBrief.buckets.waiting_blocked.length}</span>
              <span>·</span>
              <span>FYI: {khBrief.buckets.fyi_signals.length}</span>
            </div>
          ) : (
            <span className="text-xs text-[#717171]">
              Connect C:\KnowledgeHub to stream live Jira, Bitbucket &amp; Outlook clusters.
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="subtle"
            size="sm"
            pill
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${khSyncing ? 'animate-spin' : ''}`} />}
            onClick={() => void syncKnowledgeHub(false)}
            disabled={khSyncing}
          >
            Sync to Local DB
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setActiveView('knowledge')}
          >
            Open Live Work Graph
          </Button>
        </div>
      </SurfaceCard>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <ApprovalQueue />

          <SurfaceCard elevation="subtle" padding="lg" className="space-y-5">
            <CategoryTabs
              activeId={activeSideTab}
              onChange={(id) => setActiveSideTab(id as SideTab)}
              items={[
                {
                  id: 'agents',
                  label: 'Agent Floor',
                  icon: <Bot className="h-4 w-4" />,
                  count: snapshot?.agentRuns.length ?? 0,
                },
                {
                  id: 'telemetry',
                  label: 'Telemetry',
                  icon: <Activity className="h-4 w-4" />,
                  count: snapshot?.recentTelemetry.length ?? 0,
                },
                {
                  id: 'inbox',
                  label: 'Inbox',
                  icon: <MessageSquare className="h-4 w-4" />,
                  count: snapshot?.inboxMessages.length ?? 0,
                },
                {
                  id: 'media',
                  label: 'Media',
                  icon: <Film className="h-4 w-4" />,
                  count: snapshot?.mediaJobs.length ?? 0,
                },
              ]}
            />

            <div>
              {activeSideTab === 'agents' ? (
                <AgentFloorPanel runs={snapshot?.agentRuns ?? []} />
              ) : null}
              {activeSideTab === 'telemetry' ? (
                <TelemetryPanel
                  summary={snapshot?.summary}
                  events={snapshot?.recentTelemetry ?? []}
                />
              ) : null}
              {activeSideTab === 'inbox' ? (
                <InboxPanel messages={snapshot?.inboxMessages ?? []} />
              ) : null}
              {activeSideTab === 'media' ? (
                <MediaJobsPanel jobs={snapshot?.mediaJobs ?? []} />
              ) : null}
            </div>
          </SurfaceCard>
        </div>

        <div className="lg:col-span-5">
          <ApprovalInspector />
        </div>
      </div>
    </div>
  );
}
