import { useHqStore } from '@virtual-office/hq-state';
import type { CommsMessage, MediaJob } from '@virtual-office/shared-types';
import {
  Badge,
  Button,
  EmptyState,
  StatusBanner,
  SurfaceCard,
} from '@virtual-office/ui-kit';
import {
  Check,
  ExternalLink,
  Film,
  Mail,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { useMemo, useState } from 'react';

export function InboxPanel({ messages }: { messages: CommsMessage[] }) {
  const {
    envState,
    outlookSyncBusy,
    lastOutlookSync,
    syncOutlookNotifications,
    setInboxTriageStatus,
    openMailMessage,
    setActiveView,
  } = useHqStore();

  const rawWebmail =
    envState?.values['OUTLOOK_WEBMAIL_URL']?.trim() ||
    'https://webmail.mgm-tp.com';
  const webmailUrl = /^https?:\/\//i.test(rawWebmail)
    ? rawWebmail
    : `https://${rawWebmail}`;

  const [filter, setFilter] = useState<
    'all' | 'outlook' | 'jira' | 'bitbucket' | 'unread'
  >('all');

  const filtered = useMemo(() => {
    return messages.filter((msg) => {
      if (filter === 'outlook') return msg.platform === 'outlook';
      if (filter === 'jira') return msg.platform === 'jira';
      if (filter === 'bitbucket') return msg.platform === 'bitbucket';
      if (filter === 'unread') return msg.triageStatus === 'unread';
      return true;
    });
  }, [messages, filter]);

  return (
    <div className="space-y-3">
      {/* Outlook Jira & Bitbucket Notification Sync Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EBEBEB] bg-[#FAF8F5] p-2.5">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: 'all', label: `All (${messages.length})` },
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
              {
                id: 'unread',
                label: `Unread (${messages.filter((m) => m.triageStatus === 'unread').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                filter === tab.id
                  ? 'bg-[#222222] text-white'
                  : 'bg-white text-[#6A6A6A] hover:text-[#222222]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="subtle"
            size="sm"
            pill
            onClick={() => setActiveView('mail')}
          >
            Open Mail Reader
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
          <Button
            variant="primary"
            size="sm"
            pill
            loading={outlookSyncBusy}
            leftIcon={
              outlookSyncBusy ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )
            }
            onClick={() => void syncOutlookNotifications()}
          >
            Sync Outlook (Jira &amp; Bitbucket)
          </Button>
        </div>
      </div>

      {lastOutlookSync ? (
        <StatusBanner tone={lastOutlookSync.ok ? 'success' : 'danger'}>
          {lastOutlookSync.ok
            ? `Synced ${lastOutlookSync.totalMatched} notification(s) from Outlook (${lastOutlookSync.jiraCount} Jira · ${lastOutlookSync.bitbucketCount} Bitbucket) across ${lastOutlookSync.scannedFolders.join(', ') || 'Inbox'}.`
            : `Outlook sync error: ${lastOutlookSync.error}`}
        </StatusBanner>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" />}
          title="No matching notifications"
          description="Click Sync Outlook (Jira & Bitbucket) above to scan your Classic Outlook Inbox for jira.schwarz & bitbucket.mgm-tp.com alerts."
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((msg) => {
            const raw = (msg.raw ?? {}) as {
              issueKeys?: string[];
              prNumbers?: number[];
              linkUrl?: string | null;
            };
            const issueKeys = Array.isArray(raw.issueKeys) ? raw.issueKeys : [];
            const prNumbers = Array.isArray(raw.prNumbers) ? raw.prNumbers : [];
            const linkUrl =
              typeof raw.linkUrl === 'string' && raw.linkUrl ? raw.linkUrl : null;

            return (
              <SurfaceCard
                key={msg.id}
                elevation="flat"
                padding="sm"
                interactive
                onClick={() => openMailMessage(msg.id)}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#222222]">
                    {msg.senderName}{' '}
                    <span className="font-mono text-[11px] font-normal text-[#6A6A6A]">
                      ({msg.platform})
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {msg.priority === 'urgent' || msg.priority === 'high' ? (
                      <Badge
                        tone={msg.priority === 'urgent' ? 'danger' : 'warning'}
                      >
                        {msg.priority}
                      </Badge>
                    ) : null}
                    <Badge
                      tone={msg.triageStatus === 'unread' ? 'brand' : 'neutral'}
                    >
                      {msg.triageStatus}
                    </Badge>
                  </div>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[#6A6A6A]">
                  {msg.body}
                </p>

                {(issueKeys.length > 0 || prNumbers.length > 0 || linkUrl || msg.triageStatus === 'unread') ? (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F2F2] pt-2">
                    <div className="flex flex-wrap gap-1">
                      {issueKeys.map((k) => (
                        <Badge key={k} tone="info">
                          {k}
                        </Badge>
                      ))}
                      {prNumbers.map((n) => (
                        <Badge key={n} tone="neutral">
                          PR #{n}
                        </Badge>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {linkUrl ? (
                        <a
                          href={linkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#DDDDDD] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#222222] hover:border-[#222222]"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                      {msg.triageStatus === 'unread' ? (
                        <Button
                          variant="subtle"
                          size="sm"
                          pill
                          leftIcon={<Check className="h-3 w-3 text-[#008A05]" />}
                          onClick={() =>
                            void setInboxTriageStatus(msg.id, 'triaged')
                          }
                        >
                          Mark Triaged
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {msg.draftReply ? (
                  <div className="mt-2 rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] p-2.5 text-xs text-[#222222]">
                    <span className="font-semibold">Draft reply:</span>{' '}
                    {msg.draftReply}
                  </div>
                ) : null}
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MediaJobsPanel({ jobs }: { jobs: MediaJob[] }) {
  if (jobs.length === 0) {
    return (
      <EmptyState
        icon={<Film className="h-5 w-5" />}
        title="No media jobs queued"
        description="Drop clips into media/inbox for auto-editor, faster-whisper, and FFmpeg 9:16 rendering."
      />
    );
  }

  return (
    <div className="space-y-2.5">
      {jobs.map((job) => (
        <SurfaceCard key={job.id} elevation="flat" padding="sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-[#222222]">
              {job.stage}
            </span>
            <Badge
              tone={
                job.status === 'completed'
                  ? 'success'
                  : job.status === 'failed'
                    ? 'danger'
                    : 'info'
              }
            >
              {job.status}
            </Badge>
          </div>
          <p className="mt-1 truncate font-mono text-[11px] text-[#6A6A6A]">
            {job.sourcePath}
          </p>
          {job.errorMessage ? (
            <p className="mt-1 text-xs text-[#C13515]">{job.errorMessage}</p>
          ) : null}
        </SurfaceCard>
      ))}
    </div>
  );
}
