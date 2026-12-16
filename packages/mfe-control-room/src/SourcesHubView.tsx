import { useHqStore } from '@virtual-office/hq-state';
import type { SourceItem, SourceType } from '@virtual-office/shared-types';
import {
  Badge,
  Button,
  EmptyState,
  MarkdownContent,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  BookPlus,
  Check,
  Copy,
  Database,
  ExternalLink,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const SOURCE_ORDER: SourceType[] = [
  'jira',
  'outlook',
  'bitbucket',
  'confluence',
  'omniroute',
  'telegram',
  'workspace',
];

const SOURCE_LABELS: Record<SourceType, string> = {
  jira: 'Jira',
  outlook: 'Outlook',
  bitbucket: 'Bitbucket',
  confluence: 'Confluence',
  omniroute: 'OmniRoute',
  telegram: 'Telegram',
  workspace: 'Workspace',
};

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function sourceBadgeTone(
  t: SourceType,
): 'info' | 'warning' | 'success' | 'brand' | 'neutral' {
  if (t === 'jira') return 'info';
  if (t === 'bitbucket') return 'warning';
  if (t === 'omniroute') return 'success';
  if (t === 'telegram') return 'brand';
  return 'neutral';
}

export function SourcesHubView() {
  const {
    envState,
    sourceItems,
    sourceSyncRuns,
    sourceCounts,
    selectedSourceItemId,
    sourcesGathering,
    sourceSummaryBusyId,
    sourceAskBusy,
    sourceAskResult,
    fetchSources,
    gatherSources,
    setSelectedSourceItemId,
    summarizeSourceItem,
    askSources,
    clearSourceAsk,
    promoteSourceToKnowledge,
  } = useHqStore();

  const jiraBaseUrl = envState?.values['JIRA_URL']?.trim() || undefined;
  const [filter, setFilter] = useState<SourceType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedDocTitle, setSavedDocTitle] = useState<string | null>(null);
  const [showRawMeta, setShowRawMeta] = useState(false);
  const [showRawContent, setShowRawContent] = useState(false);

  useEffect(() => {
    void fetchSources();
  }, [fetchSources]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSources({ sourceType: filter, q: query });
    }, 220);
    return () => clearTimeout(timer);
  }, [filter, query, fetchSources]);

  const totalCount = useMemo(
    () => Object.values(sourceCounts).reduce((a, b) => a + b, 0),
    [sourceCounts],
  );

  const selectedItem = useMemo<SourceItem | null>(() => {
    if (sourceItems.length === 0) return null;
    if (selectedSourceItemId) {
      const found = sourceItems.find((i) => i.id === selectedSourceItemId);
      if (found) return found;
    }
    return sourceItems[0] ?? null;
  }, [sourceItems, selectedSourceItemId]);

  const runMap = useMemo(() => {
    const m = new Map<SourceType, (typeof sourceSyncRuns)[number]>();
    for (const r of sourceSyncRuns) {
      m.set(r.sourceType, r);
    }
    return m;
  }, [sourceSyncRuns]);

  const aiMeta = useMemo(() => {
    if (!selectedItem) return null;
    const meta = selectedItem.metadata ?? {};
    const aiSummary =
      typeof meta.aiSummary === 'string' ? meta.aiSummary : null;
    const aiNextSteps = Array.isArray(meta.aiNextSteps)
      ? meta.aiNextSteps.filter((x): x is string => typeof x === 'string')
      : [];
    const aiEngine = typeof meta.aiEngine === 'string' ? meta.aiEngine : null;
    const aiModel = typeof meta.aiModel === 'string' ? meta.aiModel : null;
    return { aiSummary, aiNextSteps, aiEngine, aiModel };
  }, [selectedItem]);

  const handleCopyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePromote = async (id: string) => {
    const doc = await promoteSourceToKnowledge(id);
    if (doc) {
      setSavedDocTitle(doc.title);
      setTimeout(() => setSavedDocTitle(null), 3000);
    }
  };

  return (
    <div className="vo-fade-up space-y-5">
      {/* Header + Gather Action */}
      <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
              <Database className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="vo-display text-xl font-bold text-[#222222]">
                  Sources &amp; Intelligence Hub
                </h1>
                <Badge tone="brand">{totalCount} indexed records</Badge>
              </div>
              <p className="text-xs text-[#6A6A6A]">
                Unified local SQLite + FTS5 index across Jira, Outlook,
                Bitbucket, Confluence, OmniRoute, Telegram &amp; Workspace,
                with 1-click access to every original source.
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            pill
            loading={sourcesGathering}
            leftIcon={
              <RefreshCw
                className={`h-3.5 w-3.5 ${sourcesGathering ? 'animate-spin' : ''}`}
              />
            }
            onClick={() => void gatherSources()}
          >
            Gather All Sources
          </Button>
        </div>

        {/* Connector Status Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {SOURCE_ORDER.map((src) => {
            const run = runMap.get(src);
            const count = sourceCounts[src] ?? 0;
            const active = filter === src;
            return (
              <div
                key={src}
                className={`rounded-xl border p-2.5 transition ${
                  active
                    ? 'border-[#222222] bg-[#FAF8F5] ring-1 ring-inset ring-[#222222]'
                    : 'border-[#EBEBEB] bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setFilter(active ? 'all' : src)}
                    className="flex cursor-pointer items-center gap-1.5 text-left"
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        run?.ok
                          ? 'bg-[#008A05]'
                          : run
                            ? 'bg-[#D97706]'
                            : 'bg-[#CCCCCC]'
                      }`}
                    />
                    <span className="text-xs font-bold text-[#222222]">
                      {SOURCE_LABELS[src]}
                    </span>
                  </button>
                  <span className="font-mono text-[11px] font-semibold text-[#484848]">
                    {count}
                  </span>
                </div>

                <p className="mt-1 truncate text-[10px] text-[#6A6A6A]">
                  {run?.accountLabel ||
                    (run?.lastError ? run.lastError : 'Ready to gather')}
                </p>

                <div className="mt-2 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => void gatherSources([src])}
                    disabled={sourcesGathering}
                    className="cursor-pointer text-[10px] font-semibold text-[#484848] hover:text-[#222222] hover:underline disabled:opacity-50"
                  >
                    Sync
                  </button>
                  {run?.sourceBaseUrl ? (
                    <a
                      href={run.sourceBaseUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#0066CC] hover:underline"
                    >
                      Open <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Search + Ask AI Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#717171]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  void fetchSources({ sourceType: filter, q: query });
                }
              }}
              placeholder="Search Jira keys (SCOWFM-...), PRs, emails, authors, or ask a question..."
              className="w-full rounded-full border border-[#DDDDDD] bg-white py-2 pr-3 pl-9 text-xs text-[#222222] placeholder:text-[#717171] focus:border-[#222222] focus:outline-none"
            />
          </div>

          <Button
            variant="subtle"
            size="sm"
            pill
            loading={sourceAskBusy}
            disabled={!query.trim()}
            leftIcon={<Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" />}
            onClick={() => void askSources(query, filter)}
          >
            Ask AI Across Sources
          </Button>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
              filter === 'all'
                ? 'bg-[#222222] text-white'
                : 'bg-[#F7F7F7] text-[#6A6A6A] hover:text-[#222222]'
            }`}
          >
            All ({totalCount})
          </button>
          {SOURCE_ORDER.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setFilter(src)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                filter === src
                  ? 'bg-[#222222] text-white'
                  : 'bg-[#F7F7F7] text-[#6A6A6A] hover:text-[#222222]'
              }`}
            >
              {SOURCE_LABELS[src]} ({sourceCounts[src] ?? 0})
            </button>
          ))}
        </div>
      </SurfaceCard>

      {/* Ask AI Result Card */}
      {sourceAskResult ? (
        <SurfaceCard
          elevation="subtle"
          padding="lg"
          className="space-y-3 border-[#E9D5FF] bg-[#FAF5FF]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#7C3AED]" />
              <span className="text-sm font-bold text-[#222222]">
                Cross-Source AI Answer
              </span>
              <Badge tone="neutral">
                {sourceAskResult.engine === 'omniroute'
                  ? `OmniRoute (${sourceAskResult.model ?? 'auto'})`
                  : 'Local Index Match'}
              </Badge>
            </div>
            <button
              type="button"
              onClick={clearSourceAsk}
              className="cursor-pointer rounded-full p-1 text-[#6A6A6A] hover:bg-white hover:text-[#222222]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <MarkdownContent
            content={sourceAskResult.answer}
            format="auto"
            jiraBaseUrl={jiraBaseUrl}
            compact
          />

          {sourceAskResult.citations.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {sourceAskResult.citations.slice(0, 8).map((c) => (
                <div
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DDD6FE] bg-white px-2.5 py-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSourceItemId(c.id)}
                    className="cursor-pointer font-semibold text-[#5B21B6] hover:underline"
                  >
                    [{c.sourceType}] {c.externalId}
                  </button>
                  {c.sourceUrl ? (
                    <a
                      href={c.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0066CC] hover:text-[#004499]"
                      title={`Open ${c.externalId} in source`}
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </SurfaceCard>
      ) : null}

      {/* Two-Pane Split Browser */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left List */}
        <SurfaceCard
          elevation="subtle"
          padding="sm"
          className="flex h-[660px] flex-col overflow-hidden lg:col-span-5"
        >
          {sourceItems.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-4">
              <EmptyState
                icon={<Database className="h-5 w-5" />}
                title="No indexed items yet"
                description="Click Gather All Sources above to pull live data from Jira, Outlook, Bitbucket, OmniRoute, Telegram & Workspace."
              />
            </div>
          ) : (
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
              {sourceItems.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedSourceItemId(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSourceItemId(item.id);
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-3 transition ${
                      isSelected
                        ? 'border-[#222222] bg-[#FAF8F5] ring-1 ring-inset ring-[#222222]'
                        : 'border-[#EBEBEB] bg-white hover:border-[#CCCCCC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={sourceBadgeTone(item.sourceType)}>
                          {SOURCE_LABELS[item.sourceType]}
                        </Badge>
                        <span className="font-mono text-[11px] font-semibold text-[#222222]">
                          {item.externalId}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-[#717171]">
                          {formatShortDate(item.sourceUpdatedAt)}
                        </span>
                        {item.sourceUrl ? (
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title="Open original source"
                            className="rounded p-0.5 text-[#0066CC] hover:bg-[#EFF6FF]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-1 line-clamp-2 text-xs font-semibold text-[#222222]">
                      {item.title}
                    </p>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#6A6A6A]">
                      <Badge tone="neutral">{item.status}</Badge>
                      {item.priority === 'urgent' || item.priority === 'high' ? (
                        <Badge
                          tone={
                            item.priority === 'urgent' ? 'danger' : 'warning'
                          }
                        >
                          {item.priority}
                        </Badge>
                      ) : null}
                      {item.assignee ? (
                        <span className="truncate">→ {item.assignee}</span>
                      ) : item.author ? (
                        <span className="truncate">by {item.author}</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        {/* Right Detail Inspector */}
        <SurfaceCard
          elevation="subtle"
          padding="lg"
          className="flex h-[660px] flex-col overflow-hidden lg:col-span-7"
        >
          {!selectedItem ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                icon={<Database className="h-5 w-5" />}
                title="Select a record"
                description="Pick any item on the left to inspect full details, run an AI summary, or jump to the original source."
              />
            </div>
          ) : (
            <div className="flex-1 space-y-4 overflow-y-auto pr-1">
              <div className="space-y-2 border-b border-[#EBEBEB] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={sourceBadgeTone(selectedItem.sourceType)}>
                    {SOURCE_LABELS[selectedItem.sourceType]}
                  </Badge>
                  <span className="font-mono text-xs font-bold text-[#222222]">
                    {selectedItem.externalId}
                  </span>
                  <Badge tone="neutral">{selectedItem.status}</Badge>
                  {selectedItem.projectOrSpace ? (
                    <Badge tone="neutral">{selectedItem.projectOrSpace}</Badge>
                  ) : null}
                </div>

                <h2 className="vo-display text-lg font-bold text-[#222222]">
                  {selectedItem.title}
                </h2>

                <div className="grid grid-cols-1 gap-1 text-xs text-[#6A6A6A] sm:grid-cols-2">
                  {selectedItem.author ? (
                    <p>
                      <strong className="text-[#222222]">Author:</strong>{' '}
                      {selectedItem.author}
                    </p>
                  ) : null}
                  {selectedItem.assignee ? (
                    <p>
                      <strong className="text-[#222222]">Assignee:</strong>{' '}
                      {selectedItem.assignee}
                    </p>
                  ) : null}
                  <p>
                    <strong className="text-[#222222]">Updated:</strong>{' '}
                    {new Date(selectedItem.sourceUpdatedAt).toLocaleString()}
                  </p>
                  <p>
                    <strong className="text-[#222222]">Synced:</strong>{' '}
                    {new Date(selectedItem.syncedAt).toLocaleString()}
                  </p>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {selectedItem.sourceUrl ? (
                    <a
                      href={selectedItem.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="vo-brand-gradient inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-95"
                    >
                      Open Original Source
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                  {selectedItem.sourceUrl ? (
                    <Button
                      variant="subtle"
                      size="sm"
                      pill
                      leftIcon={
                        copiedId === selectedItem.id ? (
                          <Check className="h-3.5 w-3.5 text-[#008A05]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )
                      }
                      onClick={() =>
                        void handleCopyUrl(
                          selectedItem.id,
                          selectedItem.sourceUrl!,
                        )
                      }
                    >
                      {copiedId === selectedItem.id ? 'Copied!' : 'Copy Link'}
                    </Button>
                  ) : null}
                  <Button
                    variant="subtle"
                    size="sm"
                    pill
                    loading={sourceSummaryBusyId === selectedItem.id}
                    leftIcon={<Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" />}
                    onClick={() => void summarizeSourceItem(selectedItem.id)}
                  >
                    {aiMeta?.aiSummary ? 'Re-Summarize' : 'AI Summarize'}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    pill
                    leftIcon={<BookPlus className="h-3.5 w-3.5 text-[#008A05]" />}
                    onClick={() => void handlePromote(selectedItem.id)}
                  >
                    Save to Knowledge
                  </Button>
                </div>

                {savedDocTitle ? (
                  <p className="text-xs font-semibold text-[#008A05]">
                    Saved "{savedDocTitle}" to Knowledge Hub!
                  </p>
                ) : null}
              </div>

              {/* AI Summary */}
              {aiMeta?.aiSummary ? (
                <div className="space-y-2 rounded-2xl border border-[#E9D5FF] bg-[#FAF5FF] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B21A8]">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Summary
                    </span>
                    <Badge tone="neutral">
                      {aiMeta.aiEngine === 'omniroute'
                        ? `OmniRoute (${aiMeta.aiModel ?? 'auto'})`
                        : 'Local Summary'}
                    </Badge>
                  </div>
                  <MarkdownContent
                    content={aiMeta.aiSummary}
                    format="auto"
                    jiraBaseUrl={jiraBaseUrl}
                    compact
                  />
                  {aiMeta.aiNextSteps.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[#333333]">
                      {aiMeta.aiNextSteps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {/* Full Content */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#6A6A6A]">
                    Captured Details
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRawContent((v) => !v)}
                    className="cursor-pointer text-[11px] font-semibold text-[#0066CC] hover:underline"
                  >
                    {showRawContent ? 'Show Formatted Markdown' : 'Show Raw Text'}
                  </button>
                </div>
                <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4">
                  {showRawContent ? (
                    <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#222222]">
                      {selectedItem.contentText || selectedItem.summary}
                    </pre>
                  ) : (
                    <MarkdownContent
                      content={selectedItem.contentText || selectedItem.summary}
                      format={selectedItem.sourceType === 'jira' ? 'jira' : 'auto'}
                      jiraBaseUrl={jiraBaseUrl}
                    />
                  )}
                </div>
              </div>

              {/* Tags + Collapsible Metadata */}
              {selectedItem.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.tags.map((tag) => (
                    <Badge key={tag} tone="neutral">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              ) : null}

              <div>
                <button
                  type="button"
                  onClick={() => setShowRawMeta((v) => !v)}
                  className="cursor-pointer text-[11px] font-semibold text-[#6A6A6A] hover:text-[#222222] hover:underline"
                >
                  {showRawMeta ? 'Hide raw metadata' : 'Show raw metadata'}
                </button>
                {showRawMeta ? (
                  <pre className="mt-2 overflow-auto rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] p-3 font-mono text-[11px] text-[#333333]">
                    {JSON.stringify(selectedItem.metadata, null, 2)}
                  </pre>
                ) : null}
              </div>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
