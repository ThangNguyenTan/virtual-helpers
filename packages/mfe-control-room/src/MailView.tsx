import { useHqStore } from '@virtual-office/hq-state';
import type { CommsMessage } from '@virtual-office/shared-types';
import {
  Badge,
  Button,
  EmptyState,
  MarkdownContent,
  StatusBanner,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  Archive,
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  Mail,
  MailOpen,
  Paperclip,
  RefreshCw,
  Reply,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type MailFilter = 'all' | 'unread' | 'outlook' | 'jira' | 'bitbucket';

interface ParsedEmailRaw {
  subject: string;
  senderEmail: string;
  to: string;
  cc: string;
  folderName: string;
  fullBody: string;
  attachmentNames: string[];
  issueKeys: string[];
  prNumbers: number[];
  linkUrl: string | null;
  aiSummary: string | null;
  aiKeyPoints: string[];
  aiActionItems: string[];
  aiEngine: string | null;
  aiModel: string | null;
  aiNote: string | null;
  aiSummarizedAt: string | null;
}

function parseEmailRaw(msg: CommsMessage): ParsedEmailRaw {
  const raw = (msg.raw ?? {}) as Record<string, unknown>;
  const subject =
    typeof raw.subject === 'string' && raw.subject.trim()
      ? raw.subject.trim()
      : msg.threadId || msg.body.slice(0, 80);
  const fullBody =
    typeof raw.fullBody === 'string' && raw.fullBody.trim()
      ? raw.fullBody
      : msg.body;
  return {
    subject,
    senderEmail: typeof raw.senderEmail === 'string' ? raw.senderEmail : '',
    to: typeof raw.to === 'string' ? raw.to : '',
    cc: typeof raw.cc === 'string' ? raw.cc : '',
    folderName: typeof raw.folderName === 'string' ? raw.folderName : 'Inbox',
    fullBody,
    attachmentNames: Array.isArray(raw.attachmentNames)
      ? raw.attachmentNames.filter((x): x is string => typeof x === 'string')
      : [],
    issueKeys: Array.isArray(raw.issueKeys)
      ? raw.issueKeys.filter((x): x is string => typeof x === 'string')
      : [],
    prNumbers: Array.isArray(raw.prNumbers)
      ? raw.prNumbers.filter((x): x is number => typeof x === 'number')
      : [],
    linkUrl:
      typeof raw.linkUrl === 'string' && raw.linkUrl ? raw.linkUrl : null,
    aiSummary: typeof raw.aiSummary === 'string' ? raw.aiSummary : null,
    aiKeyPoints: Array.isArray(raw.aiKeyPoints)
      ? raw.aiKeyPoints.filter((x): x is string => typeof x === 'string')
      : [],
    aiActionItems: Array.isArray(raw.aiActionItems)
      ? raw.aiActionItems.filter((x): x is string => typeof x === 'string')
      : [],
    aiEngine: typeof raw.aiEngine === 'string' ? raw.aiEngine : null,
    aiModel: typeof raw.aiModel === 'string' ? raw.aiModel : null,
    aiNote: typeof raw.aiNote === 'string' ? raw.aiNote : null,
    aiSummarizedAt:
      typeof raw.aiSummarizedAt === 'string' ? raw.aiSummarizedAt : null,
  };
}

function stripQuotedThread(text: string): string {
  const split = text.split(
    /\n(?:-----Original Message-----|From:\s+[^\n]+\n(?:Sent|Date):|On .+ wrote:|________________________________)/i,
  );
  return (split[0] ?? text).trim() || text;
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function platformLabel(platform: CommsMessage['platform']): string {
  if (platform === 'outlook') return 'Mail';
  if (platform === 'jira') return 'Jira';
  if (platform === 'bitbucket') return 'Bitbucket';
  return platform;
}

export function MailView() {
  const {
    snapshot,
    envState,
    selectedEmailId,
    setSelectedEmailId,
    outlookSyncBusy,
    lastOutlookSync,
    syncOutlookNotifications,
    emailSummaryBusyId,
    summarizeEmail,
    inboxDigestBusy,
    inboxDigest,
    generateInboxDigest,
    clearInboxDigest,
    setInboxTriageStatus,
  } = useHqStore();

  const [filter, setFilter] = useState<MailFilter>('all');
  const [search, setSearch] = useState('');
  const [hideQuoted, setHideQuoted] = useState(false);
  const [showRawBody, setShowRawBody] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [copiedReply, setCopiedReply] = useState(false);
  const jiraBaseUrl = envState?.values['JIRA_URL']?.trim() || undefined;

  const messages = snapshot?.inboxMessages ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((msg) => {
      if (filter === 'unread' && msg.triageStatus !== 'unread') return false;
      if (filter === 'outlook' && msg.platform !== 'outlook') return false;
      if (filter === 'jira' && msg.platform !== 'jira') return false;
      if (filter === 'bitbucket' && msg.platform !== 'bitbucket') return false;
      if (!q) return true;
      const meta = parseEmailRaw(msg);
      return (
        meta.subject.toLowerCase().includes(q) ||
        msg.senderName.toLowerCase().includes(q) ||
        meta.senderEmail.toLowerCase().includes(q) ||
        meta.fullBody.toLowerCase().includes(q) ||
        meta.issueKeys.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [messages, filter, search]);

  const selectedMessage = useMemo(() => {
    if (filtered.length === 0) return null;
    if (selectedEmailId) {
      const found =
        filtered.find((m) => m.id === selectedEmailId) ??
        messages.find((m) => m.id === selectedEmailId);
      if (found) return found;
    }
    return filtered[0] ?? null;
  }, [filtered, messages, selectedEmailId]);

  const selectedMeta = useMemo(
    () => (selectedMessage ? parseEmailRaw(selectedMessage) : null),
    [selectedMessage],
  );

  useEffect(() => {
    setReplyDraft(selectedMessage?.draftReply ?? '');
    setCopiedReply(false);
  }, [selectedMessage?.id, selectedMessage?.draftReply]);

  const rawWebmail =
    envState?.values['OUTLOOK_WEBMAIL_URL']?.trim() ||
    'https://webmail.mgm-tp.com';
  const webmailUrl = /^https?:\/\//i.test(rawWebmail)
    ? rawWebmail
    : `https://${rawWebmail}`;

  const unreadCount = messages.filter((m) => m.triageStatus === 'unread').length;

  const handleCopyReply = async () => {
    if (!replyDraft.trim()) return;
    try {
      await navigator.clipboard.writeText(replyDraft);
      setCopiedReply(true);
      setTimeout(() => setCopiedReply(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="vo-fade-up space-y-5">
      {/* Top Toolbar */}
      <SurfaceCard elevation="subtle" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF385C]">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="vo-display text-xl font-bold text-[#222222]">
                  Mail &amp; AI Briefings
                </h1>
                {unreadCount > 0 ? (
                  <Badge tone="brand">{unreadCount} unread</Badge>
                ) : (
                  <Badge tone="neutral">All caught up</Badge>
                )}
              </div>
              <p className="text-xs text-[#6A6A6A]">
                Read synced Outlook emails, generate AI summaries, extract
                action items, and draft replies locally.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="subtle"
              size="sm"
              pill
              loading={inboxDigestBusy}
              leftIcon={<Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" />}
              onClick={() => void generateInboxDigest(filter)}
            >
              Summarize Inbox
            </Button>
            <Button
              variant="primary"
              size="sm"
              pill
              loading={outlookSyncBusy}
              leftIcon={
                outlookSyncBusy ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )
              }
              onClick={() => void syncOutlookNotifications()}
            >
              Sync Outlook
            </Button>
            <a
              href={webmailUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDDDDD] bg-white px-3 py-1.5 text-xs font-semibold text-[#222222] transition hover:border-[#222222]"
            >
              Open Webmail
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `All (${messages.length})` },
                { id: 'unread', label: `Unread (${unreadCount})` },
                {
                  id: 'outlook',
                  label: `Mail (${messages.filter((m) => m.platform === 'outlook').length})`,
                },
                {
                  id: 'jira',
                  label: `Jira (${messages.filter((m) => m.platform === 'jira').length})`,
                },
                {
                  id: 'bitbucket',
                  label: `Bitbucket (${messages.filter((m) => m.platform === 'bitbucket').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filter === tab.id
                    ? 'bg-[#222222] text-white'
                    : 'bg-[#F7F7F7] text-[#6A6A6A] hover:text-[#222222]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#717171]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sender, subject, PROJ-123..."
              className="w-full rounded-full border border-[#DDDDDD] bg-white py-1.5 pr-3 pl-8 text-xs text-[#222222] placeholder:text-[#717171] focus:border-[#222222] focus:outline-none"
            />
          </div>
        </div>

        {lastOutlookSync ? (
          <StatusBanner tone={lastOutlookSync.ok ? 'success' : 'danger'}>
            {lastOutlookSync.ok
              ? `Synced ${lastOutlookSync.totalMatched} email(s) from Outlook (${lastOutlookSync.generalCount ?? 0} Mail · ${lastOutlookSync.jiraCount} Jira · ${lastOutlookSync.bitbucketCount} Bitbucket).`
              : `Outlook sync error: ${lastOutlookSync.error}`}
          </StatusBanner>
        ) : null}
      </SurfaceCard>

      {/* Collapsible Executive Inbox Digest */}
      {inboxDigest ? (
        <SurfaceCard
          elevation="subtle"
          padding="lg"
          className="space-y-3 border-[#E9D5FF] bg-[#FAF5FF]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#7C3AED]" />
              <h2 className="text-sm font-bold text-[#222222]">
                {inboxDigest.headline}
              </h2>
              <Badge tone="neutral">
                {inboxDigest.engine === 'omniroute'
                  ? `OmniRoute (${inboxDigest.model ?? 'auto'})`
                  : 'Local Fast Summary'}
              </Badge>
            </div>
            <button
              type="button"
              onClick={clearInboxDigest}
              className="cursor-pointer rounded-full p-1 text-[#6A6A6A] hover:bg-white hover:text-[#222222]"
              aria-label="Close digest"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {inboxDigest.urgentItems.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {inboxDigest.urgentItems.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedEmailId(u.id)}
                  className="cursor-pointer rounded-full border border-[#FECDD3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#C13515] hover:bg-[#FFF0F3]"
                >
                  {u.sender}: {u.subject.slice(0, 48)}
                </button>
              ))}
            </div>
          ) : null}

          <MarkdownContent
            content={inboxDigest.markdown}
            format="auto"
            jiraBaseUrl={jiraBaseUrl}
            compact
          />

          {inboxDigest.note ? (
            <p className="text-[11px] text-[#6A6A6A]">{inboxDigest.note}</p>
          ) : null}
        </SurfaceCard>
      ) : null}

      {/* Two-Pane Split Reader */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Pane: Email List */}
        <SurfaceCard
          elevation="subtle"
          padding="sm"
          className="flex h-[680px] flex-col overflow-hidden lg:col-span-5"
        >
          {filtered.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-4">
              <EmptyState
                icon={<Mail className="h-5 w-5" />}
                title="No emails match"
                description="Click Sync Outlook above to pull your recent emails from Classic Outlook."
              />
            </div>
          ) : (
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
              {filtered.map((msg) => {
                const meta = parseEmailRaw(msg);
                const isSelected = selectedMessage?.id === msg.id;
                const isUnread = msg.triageStatus === 'unread';
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => setSelectedEmailId(msg.id)}
                    className={`w-full cursor-pointer rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-[#222222] bg-[#FAF8F5] ring-1 ring-inset ring-[#222222]'
                        : 'border-[#EBEBEB] bg-white hover:border-[#CCCCCC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {isUnread ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF385C]" />
                        ) : null}
                        <span
                          className={`truncate text-xs ${
                            isUnread
                              ? 'font-bold text-[#222222]'
                              : 'font-medium text-[#484848]'
                          }`}
                        >
                          {msg.senderName}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#717171]">
                        {formatShortTime(msg.receivedAt)}
                      </span>
                    </div>

                    <p
                      className={`mt-1 truncate text-xs ${
                        isUnread
                          ? 'font-semibold text-[#222222]'
                          : 'font-medium text-[#484848]'
                      }`}
                    >
                      {meta.subject}
                    </p>

                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#6A6A6A]">
                      {meta.aiSummary ?? msg.body}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      <Badge
                        tone={
                          msg.platform === 'jira'
                            ? 'info'
                            : msg.platform === 'bitbucket'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {platformLabel(msg.platform)}
                      </Badge>
                      {msg.priority === 'urgent' || msg.priority === 'high' ? (
                        <Badge
                          tone={msg.priority === 'urgent' ? 'danger' : 'warning'}
                        >
                          {msg.priority}
                        </Badge>
                      ) : null}
                      {meta.aiSummary ? (
                        <Badge tone="success">AI Summary</Badge>
                      ) : null}
                      {meta.attachmentNames.length > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-[#717171]">
                          <Paperclip className="h-3 w-3" />
                          {meta.attachmentNames.length}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        {/* Right Pane: Full Email Reader & AI Summarizer */}
        <SurfaceCard
          elevation="subtle"
          padding="lg"
          className="flex h-[680px] flex-col overflow-hidden lg:col-span-7"
        >
          {!selectedMessage || !selectedMeta ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                icon={<MailOpen className="h-5 w-5" />}
                title="Select an email to read"
                description="Choose any message on the left to read its full content, generate an AI summary, or draft a reply."
              />
            </div>
          ) : (
            <div className="flex-1 space-y-4 overflow-y-auto pr-1">
              {/* Email Header */}
              <div className="space-y-2 border-b border-[#EBEBEB] pb-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="vo-display text-lg font-bold text-[#222222]">
                    {selectedMeta.subject}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <Badge tone="neutral">
                      {platformLabel(selectedMessage.platform)}
                    </Badge>
                    <Badge
                      tone={
                        selectedMessage.triageStatus === 'unread'
                          ? 'brand'
                          : 'neutral'
                      }
                    >
                      {selectedMessage.triageStatus}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-0.5 text-xs text-[#6A6A6A]">
                  <p>
                    <strong className="text-[#222222]">From:</strong>{' '}
                    {selectedMessage.senderName}
                    {selectedMeta.senderEmail
                      ? ` <${selectedMeta.senderEmail}>`
                      : ''}
                  </p>
                  {selectedMeta.to ? (
                    <p className="truncate">
                      <strong className="text-[#222222]">To:</strong>{' '}
                      {selectedMeta.to}
                    </p>
                  ) : null}
                  {selectedMeta.cc ? (
                    <p className="truncate">
                      <strong className="text-[#222222]">Cc:</strong>{' '}
                      {selectedMeta.cc}
                    </p>
                  ) : null}
                  <p>
                    <strong className="text-[#222222]">Received:</strong>{' '}
                    {new Date(selectedMessage.receivedAt).toLocaleString()} ·{' '}
                    <span className="font-mono text-[11px]">
                      {selectedMeta.folderName}
                    </span>
                  </p>
                </div>

                {selectedMeta.attachmentNames.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedMeta.attachmentNames.map((att) => (
                      <span
                        key={att}
                        className="inline-flex items-center gap-1 rounded-full border border-[#EBEBEB] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] text-[#484848]"
                      >
                        <Paperclip className="h-3 w-3" />
                        {att}
                      </span>
                    ))}
                  </div>
                ) : null}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    pill
                    loading={emailSummaryBusyId === selectedMessage.id}
                    leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                    onClick={() =>
                      void summarizeEmail(selectedMessage.id, 'summary')
                    }
                  >
                    {selectedMeta.aiSummary ? 'Re-Summarize' : 'AI Summarize'}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    pill
                    loading={emailSummaryBusyId === selectedMessage.id}
                    leftIcon={<Reply className="h-3.5 w-3.5" />}
                    onClick={() =>
                      void summarizeEmail(selectedMessage.id, 'draft_reply')
                    }
                  >
                    Draft Reply
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    pill
                    leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                    onClick={() =>
                      void setInboxTriageStatus(
                        selectedMessage.id,
                        selectedMessage.triageStatus === 'unread'
                          ? 'triaged'
                          : 'unread',
                      )
                    }
                  >
                    {selectedMessage.triageStatus === 'unread'
                      ? 'Mark Read'
                      : 'Mark Unread'}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    pill
                    leftIcon={<Archive className="h-3.5 w-3.5" />}
                    onClick={() =>
                      void setInboxTriageStatus(selectedMessage.id, 'archived')
                    }
                  >
                    Archive
                  </Button>
                  {selectedMeta.linkUrl ? (
                    <a
                      href={selectedMeta.linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#DDDDDD] bg-white px-3 py-1 text-xs font-semibold text-[#222222] hover:border-[#222222]"
                    >
                      Open Link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </div>

              {/* AI Summary & Action Items Card */}
              {selectedMeta.aiSummary ? (
                <div className="space-y-3 rounded-2xl border border-[#E9D5FF] bg-[#FAF5FF] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B21A8]">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Summary
                    </div>
                    <Badge tone="neutral">
                      {selectedMeta.aiEngine === 'omniroute'
                        ? `OmniRoute (${selectedMeta.aiModel ?? 'auto'})`
                        : 'Local Fast Summary'}
                    </Badge>
                  </div>

                  <MarkdownContent
                    content={selectedMeta.aiSummary}
                    format="auto"
                    jiraBaseUrl={jiraBaseUrl}
                    compact
                  />

                  {selectedMeta.aiKeyPoints.length > 0 ? (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B21A8]">
                        Key Points
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#333333]">
                        {selectedMeta.aiKeyPoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {selectedMeta.aiActionItems.length > 0 ? (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#C13515]">
                        Action Items
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs font-medium text-[#222222]">
                        {selectedMeta.aiActionItems.map((act, i) => (
                          <li key={i}>{act}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {selectedMeta.aiNote ? (
                    <p className="text-[11px] text-[#6A6A6A]">
                      {selectedMeta.aiNote}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Draft Reply Card */}
              {replyDraft ? (
                <div className="space-y-2 rounded-2xl border border-[#DDDDDD] bg-[#FAF8F5] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#222222]">
                      Suggested Reply Draft (Review before sending in Outlook)
                    </span>
                    <Button
                      variant="subtle"
                      size="sm"
                      pill
                      leftIcon={
                        copiedReply ? (
                          <Check className="h-3.5 w-3.5 text-[#008A05]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )
                      }
                      onClick={() => void handleCopyReply()}
                    >
                      {copiedReply ? 'Copied!' : 'Copy Reply'}
                    </Button>
                  </div>
                  <textarea
                    rows={5}
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    className="w-full rounded-xl border border-[#DDDDDD] bg-white p-2.5 text-xs leading-relaxed text-[#222222] focus:border-[#222222] focus:outline-none"
                  />
                </div>
              ) : null}

              {/* Full Email Body */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#6A6A6A]">
                    Email Content
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowRawBody((v) => !v)}
                      className="cursor-pointer text-[11px] font-semibold text-[#6A6A6A] hover:text-[#222222] hover:underline"
                    >
                      {showRawBody ? 'Formatted' : 'Raw Text'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHideQuoted((v) => !v)}
                      className="cursor-pointer text-[11px] font-semibold text-[#0066CC] hover:underline"
                    >
                      {hideQuoted ? 'Show quoted thread' : 'Hide quoted thread'}
                    </button>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EBEBEB] bg-white p-4">
                  {showRawBody ? (
                    <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[#222222]">
                      {hideQuoted
                        ? stripQuotedThread(selectedMeta.fullBody)
                        : selectedMeta.fullBody}
                    </pre>
                  ) : (
                    <MarkdownContent
                      content={
                        hideQuoted
                          ? stripQuotedThread(selectedMeta.fullBody)
                          : selectedMeta.fullBody
                      }
                      format="auto"
                      jiraBaseUrl={jiraBaseUrl}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
