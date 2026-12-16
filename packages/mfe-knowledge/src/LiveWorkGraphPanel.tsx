import { type KhWorkClusterDto, useHqStore } from '@virtual-office/hq-state';
import {
  Badge,
  Button,
  MarkdownContent,
  StatusBanner,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GitPullRequest,
  MessageSquare,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type BucketFilter =
  | 'all'
  | 'must_act_today'
  | 'prs_and_reviews'
  | 'waiting_blocked'
  | 'fyi_signals';

const BUCKET_LABELS: Record<BucketFilter, string> = {
  all: 'All Clusters',
  must_act_today: 'Must Act Today',
  prs_and_reviews: 'PRs & Reviews',
  waiting_blocked: 'Waiting / Blocked',
  fyi_signals: 'FYI Signals',
};

function bucketTone(bucket: KhWorkClusterDto['bucket']) {
  if (bucket === 'must_act_today') return 'danger';
  if (bucket === 'prs_and_reviews') return 'warning';
  if (bucket === 'waiting_blocked') return 'info';
  return 'neutral';
}

export function LiveWorkGraphPanel() {
  const {
    khConnected,
    khBaseUrl,
    khBrief,
    khNotes,
    khLoading,
    khSyncing,
    khError,
    khAskBusy,
    khAskAnswer,
    khReqMdBusy,
    khReqMdByCluster,
    fetchKnowledgeHubBrief,
    syncKnowledgeHub,
    syncKnowledgeHubTicket,
    updateKhClusterState,
    saveKhClusterNote,
    askKnowledgeHub,
    generateKhRequirementMd,
  } = useHqStore();

  const [bucket, setBucket] = useState<BucketFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [ticketInput, setTicketInput] = useState('');
  const [askInput, setAskInput] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!khBrief && !khLoading) {
      void fetchKnowledgeHubBrief();
    }
  }, [khBrief, khLoading, fetchKnowledgeHubBrief]);

  const clusters = useMemo(() => {
    const all = khBrief?.clusters ?? [];
    const q = search.trim().toLowerCase();
    return all.filter((c) => {
      if (bucket !== 'all' && c.bucket !== bucket) return false;
      if (!q) return true;
      return `${c.display_id} ${c.title} ${c.status} ${c.reasons.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [khBrief, bucket, search]);

  const selected: KhWorkClusterDto | null =
    clusters.find((c) => c.cluster_key === selectedKey) ?? clusters[0] ?? null;

  useEffect(() => {
    if (selected) {
      setNoteDraft(khNotes[selected.cluster_key]?.content ?? '');
    }
  }, [selected?.cluster_key, khNotes]);

  const handleSyncToDb = async (upstream: boolean) => {
    const count = await syncKnowledgeHub(upstream);
    setSyncNotice(
      `Synced ${count} work clusters from ${khBaseUrl} into Virtual Helpers SQLite DB.`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="vo-display text-lg font-bold text-[#222222]">
                Live Work Graph ({khBaseUrl})
              </h2>
              <Badge tone={khConnected ? 'success' : 'danger'} dot>
                {khConnected
                  ? `Connected · ${khBrief?.clusters.length ?? 0} clusters`
                  : 'Offline'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[#6A6A6A]">
              Unified Jira, Bitbucket &amp; Outlook intelligence from C:\KnowledgeHub, triaged and synced directly into Virtual Helpers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="subtle"
              size="sm"
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${khSyncing ? 'animate-spin' : ''}`} />}
              onClick={() => void handleSyncToDb(false)}
              disabled={khSyncing}
            >
              Sync to Control Room DB
            </Button>
            <Button
              variant="brand"
              size="sm"
              onClick={() => void handleSyncToDb(true)}
              disabled={khSyncing}
            >
              Refresh Upstream
            </Button>
            <a
              href={khBaseUrl}
              target="_blank"
              rel="noreferrer"
              className="vo-control inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#222222]"
            >
              Open {khBaseUrl.replace(/^https?:\/\//, '')}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Ask Work Graph + Single Ticket Sync */}
        <div className="grid grid-cols-1 gap-3 pt-1 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askKnowledgeHub(askInput);
            }}
            className="flex items-center gap-2 lg:col-span-8"
          >
            <div className="relative flex-1">
              <MessageSquare className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#0075DE]" />
              <input
                type="text"
                value={askInput}
                onChange={(e) => setAskInput(e.target.value)}
                placeholder="Ask KnowledgeHub work graph (e.g. What PRs need attention today?)..."
                className="w-full rounded-lg bg-[#EFEDE8] py-2 pr-4 pl-9 text-xs text-[#222222] outline-none focus:ring-2 focus:ring-[#0075DE]"
              />
            </div>
            <Button type="submit" variant="primary" size="sm" disabled={khAskBusy}>
              {khAskBusy ? 'Asking...' : 'Ask Graph'}
            </Button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void syncKnowledgeHubTicket(ticketInput);
              setTicketInput('');
            }}
            className="flex items-center gap-2 lg:col-span-4"
          >
            <input
              type="text"
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value)}
              placeholder="Sync Jira key (e.g. SCOWFM-36378)"
              className="flex-1 rounded-lg bg-[#EFEDE8] px-3.5 py-2 font-mono text-xs text-[#222222] outline-none focus:ring-2 focus:ring-[#0075DE]"
            />
            <Button type="submit" variant="subtle" size="sm" disabled={khSyncing}>
              Sync Key
            </Button>
          </form>
        </div>

        {khAskAnswer ? (
          <div className="rounded-xl bg-[#F5F4F0] p-4">
            <div className="mb-1.5 text-[11px] font-bold tracking-wide text-[#717171] uppercase">
              Work Graph Answer
            </div>
            <MarkdownContent content={khAskAnswer} />
          </div>
        ) : null}

        {syncNotice ? <StatusBanner tone="success">{syncNotice}</StatusBanner> : null}
        {khError ? <StatusBanner tone="danger">{khError}</StatusBanner> : null}
      </SurfaceCard>

      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(BUCKET_LABELS) as BucketFilter[]).map((b) => {
            const count =
              b === 'all'
                ? khBrief?.clusters.length ?? 0
                : khBrief?.buckets[b]?.length ?? 0;
            const active = bucket === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setBucket(b)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0075DE] text-white'
                    : 'vo-control text-[#484848]'
                }`}
              >
                {BUCKET_LABELS[b]} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#717171]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter clusters..."
            className="w-full rounded-lg bg-[#EFEDE8] py-1.5 pr-3 pl-8 text-xs text-[#222222] outline-none focus:ring-2 focus:ring-[#0075DE]"
          />
        </div>
      </div>

      {/* 5/7 Master-Detail Split */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <SurfaceCard elevation="subtle" padding="sm" className="max-h-[640px] space-y-1.5 overflow-y-auto lg:col-span-5">
          {clusters.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#717171]">
              {khLoading
                ? 'Loading live clusters from KnowledgeHub...'
                : 'No clusters match the current filter.'}
            </div>
          ) : (
            clusters.map((c) => {
              const isActive = selected?.cluster_key === c.cluster_key;
              return (
                <button
                  key={c.cluster_key}
                  type="button"
                  onClick={() => setSelectedKey(c.cluster_key)}
                  className={`w-full cursor-pointer rounded-xl p-3.5 text-left transition ${
                    isActive
                      ? 'bg-[#0075DE]/10'
                      : 'hover:bg-[#F5F4F0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge tone={bucketTone(c.bucket)}>
                        {BUCKET_LABELS[c.bucket]}
                      </Badge>
                      <span className="font-mono text-[11px] font-semibold text-[#484848]">
                        {c.display_id}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#717171]">
                      score {c.score}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-[#222222]">
                    {c.title}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#717171]">
                    <span>Jira {c.counts.jira}</span>
                    <span>·</span>
                    <span>PRs {c.counts.bitbucket}</span>
                    <span>·</span>
                    <span>Mail {c.counts.outlook}</span>
                    <span>·</span>
                    <span className="capitalize">{c.user_state.replace('_', ' ')}</span>
                  </div>
                </button>
              );
            })
          )}
        </SurfaceCard>

        <SurfaceCard elevation="subtle" padding="lg" className="space-y-6 lg:col-span-7">
          {!selected ? (
            <p className="text-sm text-[#717171]">
              Select a work cluster to inspect details, notes, and requirement markdown.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={bucketTone(selected.bucket)}>
                      {BUCKET_LABELS[selected.bucket]}
                    </Badge>
                    <span className="font-mono text-xs font-semibold text-[#484848]">
                      {selected.display_id}
                    </span>
                    <Badge tone="neutral">{selected.status}</Badge>
                  </div>
                  <h3 className="vo-display mt-2 text-lg font-bold text-[#222222]">
                    {selected.title}
                  </h3>
                </div>
                <a
                  href={selected.primary_url}
                  target="_blank"
                  rel="noreferrer"
                  className="vo-control inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#222222]"
                >
                  Open Source
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {/* Triage State Buttons */}
              <div className="flex flex-wrap items-center gap-2 py-1">
                <span className="mr-1 text-xs font-semibold text-[#6A6A6A]">
                  Triage State:
                </span>
                {(
                  [
                    ['active', 'Active'],
                    ['in_progress', 'In Progress'],
                    ['snoozed', 'Snooze'],
                    ['done', 'Done'],
                  ] as const
                ).map(([st, lbl]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      void updateKhClusterState(selected.cluster_key, st)
                    }
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      selected.user_state === st
                        ? 'bg-[#0075DE] text-white'
                        : 'vo-control text-[#484848]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
                <Button
                  variant="subtle"
                  size="sm"
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                  onClick={() =>
                    void generateKhRequirementMd(selected.cluster_key, false)
                  }
                  disabled={khReqMdBusy}
                >
                  {khReqMdBusy ? 'Generating...' : 'Generate Requirement MD'}
                </Button>
              </div>

              {/* Linked Items & Events */}
              {selected.items.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-xs font-bold tracking-wide text-[#717171] uppercase">
                    Linked Items ({selected.items.length})
                  </div>
                  <div className="space-y-1.5">
                    {selected.items.map((it) => (
                      <a
                        key={it.id}
                        href={it.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F4F0] px-3.5 py-2.5 text-xs hover:bg-[#EAE8E2]"
                      >
                        <span className="flex items-center gap-2 font-medium text-[#222222]">
                          {it.source === 'bitbucket' ? (
                            <GitPullRequest className="h-3.5 w-3.5 text-[#D97706]" />
                          ) : it.source === 'jira' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#2563EB]" />
                          ) : (
                            <Clock className="h-3.5 w-3.5 text-[#717171]" />
                          )}
                          {it.title}
                        </span>
                        <span className="font-mono text-[11px] text-[#717171]">
                          {it.status}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Cluster Note */}
              <div className="space-y-2">
                <div className="text-xs font-bold tracking-wide text-[#717171] uppercase">
                  Cluster Note (Saved to KnowledgeHub)
                </div>
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Add working notes for this cluster..."
                  className="w-full rounded-xl bg-[#F5F4F0] p-3.5 text-xs text-[#222222] outline-none focus:ring-2 focus:ring-[#0075DE]"
                />
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() =>
                    void saveKhClusterNote(selected.cluster_key, noteDraft)
                  }
                >
                  Save Note
                </Button>
              </div>

              {khReqMdByCluster[selected.cluster_key] ? (
                <div className="rounded-2xl bg-[#F6F5F1] p-6">
                  <div className="mb-3 text-xs font-bold tracking-wide text-[#717171] uppercase">
                    Generated Requirement Markdown
                  </div>
                  <MarkdownContent
                    content={khReqMdByCluster[selected.cluster_key] ?? ''}
                  />
                </div>
              ) : null}
            </>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
