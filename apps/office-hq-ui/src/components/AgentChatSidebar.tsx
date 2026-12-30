import { CodeDiffView, MarkdownContent } from '@virtual-office/ui-kit';
import {
  AlertCircle,
  ArrowDown,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  GitBranch,
  Globe,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  Search,
  Send,
  Square,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import {
  memo,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type AgyChecklistStepDto,
  type AgyToolCallDto,
  type AgyTranscriptDto,
  type AgyTranscriptEntryDto,
  CHAMPION_ASSET_VERSION,
  LOL_CHAMPIONS,
  type WorkspaceGitDiffDto,
  useHqStore,
} from '../store/hqStore.js';

const EMPTY_ENTRIES: AgyTranscriptEntryDto[] = [];

const QUICK_DEV_PROMPTS: ReadonlyArray<{ label: string; prompt: string }> = [
  { label: '/status', prompt: 'Summarize current git status & recent changes' },
  { label: '/diff', prompt: 'Inspect current git diff for bugs or edge cases' },
  { label: '/tests', prompt: 'Run typecheck and tests and report any failures' },
  { label: '/fix', prompt: 'Investigate and fix the most recent error or failing test' },
  {
    label: '/review',
    prompt: 'Review the current implementation for simplification opportunities',
  },
  {
    label: '/commit',
    prompt: 'Prepare a clean commit message following repo conventions and commit staged changes',
  },
];

function formatCompactTokens(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function formatTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function ToolIcon({ name }: { name: string }) {
  if (name === 'run_command' || name === 'manage_task' || name === 'bash') {
    return <Terminal className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--vo-ink-muted)]" />;
  }
  if (name === 'read_file' || name === 'read' || name === 'glob' || name === 'grep') {
    return <FileText className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--vo-ink-muted)]" />;
  }
  if (
    name === 'edit_file' ||
    name === 'write_file' ||
    name === 'edit' ||
    name === 'write' ||
    name === 'patch'
  ) {
    return <Pencil className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--vo-ink-muted)]" />;
  }
  if (name === 'update_steps' || name === 'todowrite') {
    return <ListChecks className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--vo-ink-muted)]" />;
  }
  if (name === 'search_web' || name === 'webfetch' || name === 'websearch') {
    return <Globe className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--vo-ink-muted)]" />;
  }
  return <Wrench className="h-4 w-4 shrink-0 stroke-[1.5] text-[var(--vo-ink-muted)]" />;
}

function ChecklistView({ steps }: { steps: AgyChecklistStepDto[] }) {
  return (
    <div className="space-y-1">
      {steps.map((s, idx) => (
        <div key={`${idx}-${s.title}`} className="flex items-center gap-2 text-[11px] leading-snug">
          {s.status === 'done' ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--vo-success)]" />
          ) : s.status === 'in_progress' ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--vo-brand)]" />
          ) : s.status === 'failed' ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--vo-danger)]" />
          ) : (
            <Circle className="h-3.5 w-3.5 shrink-0 text-[var(--vo-ink-faint)]" />
          )}
          <span
            className={
              s.status === 'done'
                ? 'text-[var(--vo-ink-muted)] line-through'
                : s.status === 'in_progress'
                  ? 'font-semibold text-[var(--vo-ink)]'
                  : 'text-[var(--vo-ink-secondary)]'
            }
          >
            {s.title}
          </span>
        </div>
      ))}
    </div>
  );
}

function ToolCallCard({ call }: { call: AgyToolCallDto }) {
  const [open, setOpen] = useState(false);
  const argEntries = Object.entries(call.args).filter(([, val]) => val !== undefined && val !== '');
  const hasDetails = Boolean(call.output) || argEntries.length > 0;

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--vo-border)] bg-[var(--vo-surface-inset)]">
      <button
        type="button"
        onClick={() => hasDetails && setOpen((v) => !v)}
        disabled={!hasDetails}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors duration-150 hover:bg-[var(--vo-control-hover)] disabled:cursor-default"
      >
        <div className="flex min-w-0 items-center gap-2">
          <ToolIcon name={call.name} />
          <span className="shrink-0 font-mono font-medium text-[var(--vo-ink)]">{call.name}</span>
          <span className="truncate font-mono text-[var(--vo-ink-muted)]">{call.summary}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {call.status === 'RUNNING' ? (
            <Loader2 className="h-3 w-3 animate-spin text-[var(--vo-brand)]" />
          ) : call.status === 'ERROR' ? (
            <span className="h-2 w-2 rounded-full bg-[var(--vo-danger)]" title="Error" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-[var(--vo-success)]" title="Done" />
          )}
          {hasDetails ? (
            open ? (
              <ChevronDown className="h-3.5 w-3.5 text-[var(--vo-ink-muted)]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-[var(--vo-ink-muted)]" />
            )
          ) : null}
        </div>
      </button>

      {open && hasDetails ? (
        <div className="space-y-2 border-t border-[var(--vo-border)] bg-[var(--vo-surface-muted)] px-3 py-2.5 text-[11px]">
          {argEntries.length > 0 ? (
            <div className="space-y-1">
              {argEntries.map(([k, v]) => (
                <div key={k} className="font-mono leading-relaxed">
                  <span className="font-semibold text-[var(--vo-ink-muted)]">{k}: </span>
                  <span className="break-all whitespace-pre-wrap text-[var(--vo-ink)]">
                    {v.length > 600 ? `${v.slice(0, 600)}...` : v}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {call.output ? (
            <pre className="max-h-64 overflow-auto rounded-lg border border-[var(--vo-border)] bg-[var(--vo-code-bg)] p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-[var(--vo-code-ink)]">
              {call.output}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ThinkingBlock({ thinking }: { thinking: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface-muted)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-[11px] font-medium text-[var(--vo-ink-muted)] transition hover:bg-[var(--vo-control-hover)] hover:text-[var(--vo-ink)]"
      >
        <span className="inline-flex items-center gap-1.5">
          <Brain className="h-3.5 w-3.5 text-[var(--vo-ink-muted)]" />
          <span>Thinking · {thinking.length.toLocaleString('en-US')} chars</span>
        </span>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
      </button>
      {open ? (
        <div className="px-3 pb-2.5 text-[11px] leading-relaxed whitespace-pre-wrap text-[var(--vo-ink-secondary)]">
          {thinking}
        </div>
      ) : null}
    </div>
  );
}

function SystemEventRow({ entry }: { entry: AgyTranscriptEntryDto }) {
  const [open, setOpen] = useState(false);

  if (entry.kind === 'error') {
    return (
      <div className="rounded-xl border border-[var(--vo-danger)]/40 bg-[var(--vo-danger-soft)] px-3 py-2 text-xs text-[var(--vo-danger)]">
        <div className="flex items-center justify-between gap-2 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            Step {entry.stepIndex} Error
          </span>
          <span className="font-mono text-[10px]">{formatTime(entry.createdAt)}</span>
        </div>
        <p className="mt-1 whitespace-pre-wrap">{entry.content}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg bg-[var(--vo-control-bg)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]"
      >
        <span className="truncate font-mono">
          {entry.systemLabel ?? 'System event'} · #{entry.stepIndex}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px]">
          {formatTime(entry.createdAt)}
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </span>
      </button>
      {open ? (
        <pre className="max-h-52 overflow-auto px-2.5 pb-2 font-mono text-[10px] leading-relaxed whitespace-pre-wrap text-[var(--vo-ink-secondary)]">
          {entry.content}
        </pre>
      ) : null}
    </div>
  );
}

const TranscriptEntryRow = memo(function TranscriptEntryRow({
  entry,
  showToolsAndThinking,
  onCopy,
  onReusePrompt,
}: {
  entry: AgyTranscriptEntryDto;
  showToolsAndThinking: boolean;
  onCopy: (text: string) => void;
  onReusePrompt: (text: string) => void;
}) {
  if (entry.kind === 'user') {
    return (
      <div className="group flex flex-col items-end gap-1">
        <div className="vo-btn-primary max-w-[92%] rounded-xl rounded-br-sm px-3.5 py-2.5 text-xs leading-relaxed">
          <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[11px] opacity-75">
            <span className="inline-flex items-center gap-1.5">
              <span>&gt;</span>
              <span>#{entry.stepIndex}</span>
              <span>·</span>
              <span>{formatTime(entry.createdAt)}</span>
            </span>
            <span className="inline-flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                onClick={() => onReusePrompt(entry.content)}
                title="Load prompt into composer"
                className="cursor-pointer rounded px-1 hover:bg-white/20"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onCopy(entry.content)}
                title="Copy prompt"
                className="cursor-pointer rounded px-1 hover:bg-white/20"
              >
                <Copy className="h-2.5 w-2.5" />
              </button>
            </span>
          </div>
          <div className="whitespace-pre-wrap">{entry.content}</div>
        </div>
      </div>
    );
  }

  if (entry.kind === 'system' || entry.kind === 'checkpoint' || entry.kind === 'error') {
    if (!showToolsAndThinking && entry.kind !== 'error') {
      return null;
    }
    return <SystemEventRow entry={entry} />;
  }

  const hasTools = Boolean(entry.toolCalls && entry.toolCalls.length > 0);
  const hasThinking = Boolean(entry.thinking);
  const hasContent = Boolean(entry.content);
  if (!hasContent && (!showToolsAndThinking || (!hasTools && !hasThinking))) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5 px-1 font-mono text-[11px] text-[var(--vo-ink-muted)]">
        <Terminal className="h-3.5 w-3.5 stroke-[1.5] text-[var(--vo-ink-muted)]" />
        <span>{entry.model ?? 'agy'}</span>
        <span>·</span>
        <span>#{entry.stepIndex}</span>
        {typeof entry.outputTokens === 'number' && entry.outputTokens > 0 ? (
          <>
            <span>·</span>
            <span>{entry.outputTokens.toLocaleString('en-US')} out</span>
          </>
        ) : null}
        <span>·</span>
        <span>{formatTime(entry.createdAt)}</span>
      </div>

      {showToolsAndThinking && entry.thinking ? <ThinkingBlock thinking={entry.thinking} /> : null}

      {showToolsAndThinking && entry.toolCalls && entry.toolCalls.length > 0 ? (
        <div className="space-y-1.5">
          {entry.toolCalls.map((tc, tcIdx) => (
            <ToolCallCard key={`${entry.id}-tc-${tcIdx}`} call={tc} />
          ))}
        </div>
      ) : null}

      {showToolsAndThinking && entry.checklist && entry.checklist.length > 0 ? (
        <div className="rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-3">
          <ChecklistView steps={entry.checklist} />
        </div>
      ) : null}

      {entry.content ? (
        <div className="vo-shadow-card group relative rounded-2xl rounded-bl-sm border border-[var(--vo-border)] bg-[var(--vo-surface)] px-4 py-3 text-xs text-[var(--vo-ink)]">
          <button
            type="button"
            onClick={() => onCopy(entry.content)}
            title="Copy message"
            className="absolute top-2 right-2 cursor-pointer rounded bg-[var(--vo-control-bg)] p-1 text-[var(--vo-ink-muted)] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-[var(--vo-control-hover)] hover:text-[var(--vo-ink)]"
          >
            <Copy className="h-3 w-3" />
          </button>
          <MarkdownContent content={entry.content} />
        </div>
      ) : null}
    </div>
  );
});

export function AgentChatSidebar() {
  const realAgents = useHqStore((s) => s.realAgents);
  const gitStatuses = useHqStore((s) => s.gitStatuses);
  const selectedVillageAgentId = useHqStore((s) => s.selectedVillageAgentId);
  const chatDrawerOpen = useHqStore((s) => s.chatDrawerOpen);
  const agentChatMessages = useHqStore((s) => s.agentChatMessages);
  const agentChatSending = useHqStore((s) => s.agentChatSending);
  const agentChatError = useHqStore((s) => s.agentChatError);
  const agyTranscripts = useHqStore((s) => s.agyTranscripts);
  const agyTranscriptLoading = useHqStore((s) => s.agyTranscriptLoading);
  const agyTranscriptLimits = useHqStore((s) => s.agyTranscriptLimits);
  const agyActiveTurns = useHqStore((s) => s.agyActiveTurns);
  const agyPendingPrompts = useHqStore((s) => s.agyPendingPrompts);
  const agyStreamConnected = useHqStore((s) => s.agyStreamConnected);
  const transcriptSearchNonce = useHqStore((s) => s.transcriptSearchNonce);
  const closeAgentChat = useHqStore((s) => s.closeAgentChat);
  const sendVillageAgentMessage = useHqStore((s) => s.sendVillageAgentMessage);
  const cancelAgyTurn = useHqStore((s) => s.cancelAgyTurn);
  const fetchAgyTranscript = useHqStore((s) => s.fetchAgyTranscript);
  const fetchWorkspaceGitDiff = useHqStore((s) => s.fetchWorkspaceGitDiff);
  const applyAgyTranscriptStream = useHqStore((s) => s.applyAgyTranscriptStream);
  const setAgyTurnState = useHqStore((s) => s.setAgyTurnState);
  const setAgyStreamConnected = useHqStore((s) => s.setAgyStreamConnected);
  const renameVillageAgent = useHqStore((s) => s.renameVillageAgent);
  const setVillageAgentSprite = useHqStore((s) => s.setVillageAgentSprite);
  const openWorkspaceTool = useHqStore((s) => s.openWorkspaceTool);
  const pushToast = useHqStore((s) => s.pushToast);

  const [draft, setDraft] = useState('');
  const [expandedWidth, setExpandedWidth] = useState(false);
  const [showToolsAndThinking, setShowToolsAndThinking] = useState(true);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffLoading, setDiffLoading] = useState(false);
  const [gitDiff, setGitDiff] = useState<WorkspaceGitDiffDto | null>(null);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [champPickerOpen, setChampPickerOpen] = useState(false);
  const skipBlurSaveRef = useRef(false);
  const champPickerRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const pinnedToBottomRef = useRef(true);
  const programmaticScrollRef = useRef(false);

  const agent = realAgents.find((a) => a.id === selectedVillageAgentId) ?? null;
  const convId = agent?.conversationId;
  const transcript = convId ? agyTranscripts[convId] : undefined;
  const activeTurn = convId ? (agyActiveTurns[convId] ?? null) : null;
  const pendingPrompt = convId ? (agyPendingPrompts[convId] ?? null) : null;
  const currentLimit = convId ? (agyTranscriptLimits[convId] ?? 40) : 40;
  const deferredEntries = useDeferredValue(transcript?.entries ?? EMPTY_ENTRIES);
  const visibleEntries = useMemo(() => {
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return deferredEntries;
    return deferredEntries.filter(
      (e) =>
        e.content.toLowerCase().includes(q) ||
        (e.thinking?.toLowerCase().includes(q) ?? false) ||
        (e.toolCalls?.some(
          (tc) => tc.name.toLowerCase().includes(q) || tc.summary.toLowerCase().includes(q),
        ) ??
          false),
    );
  }, [deferredEntries, transcriptQuery]);
  const sqliteMessages = agent ? (agentChatMessages[agent.id] ?? []) : [];
  const workspaceDir = transcript?.workspaceDir ?? agent?.workspaceDir;
  const workspaceName = workspaceDir
    ? (workspaceDir.split(/[\\/]/).filter(Boolean).pop() ?? workspaceDir)
    : null;
  const gitStatus = workspaceDir ? gitStatuses[workspaceDir] : undefined;

  const copyTranscriptMarkdown = () => {
    const entries = transcript?.entries ?? [];
    if (entries.length === 0) {
      pushToast('No transcript entries to copy', 'info');
      return;
    }
    const md = entries
      .filter((e) => e.kind === 'user' || e.kind === 'assistant')
      .map(
        (e) =>
          `### ${e.kind === 'user' ? 'User' : (agent?.name ?? 'Assistant')} (#${e.stepIndex})\n\n${e.content}`,
      )
      .join('\n\n---\n\n');
    void navigator.clipboard?.writeText(md);
    pushToast('Copied transcript Markdown', 'success');
  };

  // Use transcript.jsonl as the single authoritative 2-way timeline when available
  const fallbackLocalMessages = useMemo(() => {
    if (transcript?.exists) return [];
    return sqliteMessages;
  }, [sqliteMessages, transcript?.exists]);

  const streamConnected = convId ? Boolean(agyStreamConnected[convId]) : false;
  const userPromptHistory = useMemo(
    () =>
      (transcript?.entries ?? [])
        .filter((e) => e.kind === 'user' && e.content.trim().length > 0)
        .map((e) => e.content.trim())
        .reverse(),
    [transcript?.entries],
  );

  const loadGitDiff = async () => {
    if (!workspaceDir) return;
    setDiffLoading(true);
    const data = await fetchWorkspaceGitDiff(workspaceDir);
    setGitDiff(data);
    setDiffLoading(false);
  };

  useEffect(() => {
    if (transcriptSearchNonce > 0 && chatDrawerOpen) {
      setSearchOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 10);
    }
  }, [transcriptSearchNonce, chatDrawerOpen]);

  // Reset scroll, rename, diff & champion picker state when switching agents or opening drawer
  useEffect(() => {
    if (chatDrawerOpen) {
      pinnedToBottomRef.current = true;
    }
    setEditingName(false);
    setChampPickerOpen(false);
    setDiffOpen(false);
    setGitDiff(null);
    setHistoryIdx(-1);
  }, [agent?.id, chatDrawerOpen]);

  // Close champion picker on outside click or Escape
  useEffect(() => {
    if (!champPickerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (champPickerRef.current && !champPickerRef.current.contains(e.target as Node)) {
        setChampPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setChampPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [champPickerOpen]);

  // Real-time 2-way SSE stream (fs.watch + turn state events)
  useEffect(() => {
    if (!chatDrawerOpen || !convId) return;
    const url = `/api/agy/transcript/${encodeURIComponent(convId)}/stream?limit=${currentLimit}`;
    const es = new EventSource(url);

    es.onopen = () => {
      setAgyStreamConnected(convId, true);
    };
    es.onerror = () => {
      setAgyStreamConnected(convId, false);
    };
    es.addEventListener('transcript', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as AgyTranscriptDto;
        applyAgyTranscriptStream(convId, data);
      } catch {
        // Ignore malformed SSE event
      }
    });
    es.addEventListener('turn', (ev) => {
      try {
        const turn = JSON.parse((ev as MessageEvent).data);
        setAgyTurnState(convId, turn);
      } catch {
        // Ignore malformed SSE event
      }
    });

    return () => {
      setAgyStreamConnected(convId, false);
      es.close();
    };
  }, [
    chatDrawerOpen,
    convId,
    currentLimit,
    applyAgyTranscriptStream,
    setAgyTurnState,
    setAgyStreamConnected,
  ]);

  // Keep chat pinned to bottom by default unless the user scrolls up
  useLayoutEffect(() => {
    if (!chatDrawerOpen || !pinnedToBottomRef.current) return;
    const el = feedRef.current;
    if (!el) return;
    const scrollToEnd = () => {
      programmaticScrollRef.current = true;
      el.scrollTop = el.scrollHeight;
      requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
      });
    };
    scrollToEnd();
    const raf = requestAnimationFrame(scrollToEnd);
    return () => cancelAnimationFrame(raf);
  }, [
    chatDrawerOpen,
    agent?.id,
    deferredEntries,
    transcript?.totalSteps,
    fallbackLocalMessages.length,
    pendingPrompt?.sentAtMs,
    activeTurn?.running,
    agentChatSending,
    showToolsAndThinking,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && chatDrawerOpen) {
        closeAgentChat();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatDrawerOpen, closeAgentChat]);

  if (!chatDrawerOpen || !agent) {
    return null;
  }

  const handleScroll = () => {
    if (programmaticScrollRef.current) return;
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const pinned = distanceFromBottom < 120;
    pinnedToBottomRef.current = pinned;
    setIsScrolledUp(!pinned);
  };

  const jumpToLatest = () => {
    const el = feedRef.current;
    if (!el) return;
    pinnedToBottomRef.current = true;
    setIsScrolledUp(false);
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const handleSend = async (text = draft) => {
    let trimmed = text.trim();
    if (!trimmed || agentChatSending) return;
    const slashMatch = QUICK_DEV_PROMPTS.find(
      (chip) => chip.label.toLowerCase() === trimmed.toLowerCase(),
    );
    if (slashMatch) {
      trimmed = slashMatch.prompt;
    }
    if (text === draft) setDraft('');
    setHistoryIdx(-1);
    pinnedToBottomRef.current = true;
    await sendVillageAgentMessage(agent.id, trimmed);
  };

  const handleCopyText = (text: string) => {
    void navigator.clipboard?.writeText(text);
    pushToast('Copied to clipboard', 'info');
  };

  const handleReusePrompt = (text: string) => {
    setDraft(text);
    setHistoryIdx(-1);
    composerRef.current?.focus();
  };

  const startEditingName = () => {
    setNameDraft(agent.name);
    skipBlurSaveRef.current = false;
    setEditingName(true);
  };

  const commitRename = () => {
    setEditingName(false);
    const trimmed = nameDraft.trim();
    if (trimmed === agent.name && trimmed.length > 0) return;
    void renameVillageAgent(agent.id, nameDraft);
  };

  const cancelRename = () => {
    skipBlurSaveRef.current = true;
    setEditingName(false);
  };

  const checklist = transcript?.latestChecklist ?? [];
  const doneChecklistCount = checklist.filter((s) => s.status === 'done').length;

  return (
    <aside
      className={`vo-rail flex h-[calc(100vh-56px)] shrink-0 flex-col border-l border-[var(--vo-border)] transition-[width] duration-200 max-lg:fixed max-lg:top-14 max-lg:right-0 max-lg:z-30 max-lg:w-[min(464px,100vw)] max-lg:shadow-2xl ${
        expandedWidth ? 'w-[680px]' : 'w-[464px]'
      }`}
      aria-label="Antigravity Session Terminal"
    >
      {/* Header */}
      <div className="p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div ref={champPickerRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setChampPickerOpen((v) => !v)}
                aria-label="Switch champion model"
                title="Switch champion model"
                className="flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-[#161a22] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] transition-transform duration-150 hover:scale-105"
              >
                <img
                  src={`/assets/lol-champions/portraits/${agent.spriteId}-portrait.png?v=${CHAMPION_ASSET_VERSION}`}
                  alt={agent.name}
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </button>
              {champPickerOpen ? (
                <div className="vo-shadow-float absolute top-11 left-0 z-40 w-72 rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-2">
                  <div className="vo-display px-2 py-1 text-[11px] font-bold text-[var(--vo-ink-muted)]">
                    Chibi Champions (10)
                  </div>
                  <div className="mt-1 grid max-h-72 grid-cols-1 gap-0.5 overflow-y-auto">
                    {LOL_CHAMPIONS.map((c) => {
                      const active = agent.spriteId === c.id;
                      const owner = realAgents.find(
                        (other) => other.id !== agent.id && other.spriteId === c.id,
                      );
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setChampPickerOpen(false);
                            void setVillageAgentSprite(agent.id, c.id);
                          }}
                          title={owner ? `In use by ${owner.name}` : undefined}
                          className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 ${
                            active
                              ? 'bg-[var(--vo-brand-soft)] text-[var(--vo-ink)]'
                              : 'text-[var(--vo-ink)] hover:bg-[var(--vo-control-hover)]'
                          }`}
                        >
                          <img
                            src={`/assets/lol-champions/portraits/${c.id}-portrait.png?v=${CHAMPION_ASSET_VERSION}`}
                            alt={c.name}
                            width={30}
                            height={30}
                            className="h-[30px] w-[30px] shrink-0 rounded-md bg-[#161a22] object-contain shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: c.accent }}
                              />
                              <span className="truncate text-xs font-medium text-[var(--vo-ink)]">
                                {c.name}
                              </span>
                              <span className="truncate text-[10px] text-[var(--vo-ink-muted)]">
                                · {c.region}
                              </span>
                            </div>
                            <div className="truncate font-mono text-[10px] text-[var(--vo-ink-muted)]">
                              {c.weapon}
                            </div>
                          </div>
                          {active ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--vo-brand)]" />
                          ) : owner ? (
                            <span className="shrink-0 rounded bg-[var(--vo-control-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--vo-ink-muted)]">
                              In use
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {editingName ? (
                  <div className="flex min-w-0 flex-1 items-center gap-1">
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitRename();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          cancelRename();
                        }
                      }}
                      onBlur={() => {
                        if (skipBlurSaveRef.current) {
                          skipBlurSaveRef.current = false;
                          return;
                        }
                        commitRename();
                      }}
                      maxLength={80}
                      placeholder={agent.originalTitle ?? 'Agent name'}
                      aria-label="Agent name"
                      autoFocus
                      className="vo-input h-7 min-w-0 flex-1 rounded-md px-2 text-sm font-medium text-[var(--vo-ink)]"
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={commitRename}
                      aria-label="Save name"
                      title="Save name"
                      className="vo-control inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--vo-success)]"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2]" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={cancelRename}
                      aria-label="Cancel rename"
                      title="Cancel"
                      className="vo-control inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--vo-ink-muted)]"
                    >
                      <X className="h-3.5 w-3.5 stroke-[2]" />
                    </button>
                  </div>
                ) : (
                  <div className="group flex min-w-0 items-center gap-1">
                    <h2
                      onDoubleClick={startEditingName}
                      title={
                        agent.originalTitle && agent.originalTitle !== agent.name
                          ? `${agent.name} (original: ${agent.originalTitle})`
                          : agent.name
                      }
                      className="truncate text-sm font-medium text-[var(--vo-ink)]"
                    >
                      {agent.name}
                    </h2>
                    <button
                      type="button"
                      onClick={startEditingName}
                      aria-label="Rename agent"
                      title="Rename agent (clear to reset)"
                      className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--vo-ink-muted)] opacity-60 transition-opacity duration-150 hover:text-[var(--vo-ink)] hover:opacity-100"
                    >
                      <Pencil className="h-3 w-3 stroke-[1.75]" />
                    </button>
                  </div>
                )}
                {(() => {
                  const isWorking =
                    agentChatSending ||
                    Boolean(activeTurn?.running) ||
                    Boolean(transcript?.isRunning) ||
                    agent.status === 'working';
                  const textCls = isWorking
                    ? 'text-[var(--vo-success)]'
                    : agent.status === 'input'
                      ? 'text-[var(--vo-warning)]'
                      : agent.status === 'alert'
                        ? 'text-[var(--vo-danger)]'
                        : 'text-[var(--vo-brand)]';
                  const dotCls = isWorking
                    ? 'animate-pulse bg-[var(--vo-success)]'
                    : agent.status === 'input'
                      ? 'animate-pulse bg-[var(--vo-warning)]'
                      : agent.status === 'alert'
                        ? 'bg-[var(--vo-danger)]'
                        : 'bg-[var(--vo-brand)]';
                  const label = isWorking
                    ? 'Working'
                    : agent.status === 'input'
                      ? 'Ask Question'
                      : agent.status === 'alert'
                        ? 'Error'
                        : 'Active';
                  return (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${textCls}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
                      {label}
                    </span>
                  );
                })()}
              </div>
              <div
                className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[var(--vo-ink-muted)]"
                title={[
                  workspaceDir,
                  convId ? `Session ${convId}` : null,
                  transcript?.latestModel,
                  transcript?.totalSteps ? `${transcript.totalSteps} steps` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              >
                <span className="truncate">{workspaceName ?? 'Session'}</span>
                {agent.sandboxName ? <span>· sbx:{agent.sandboxName}</span> : null}
                {transcript?.latestModel ? <span>· {transcript.latestModel}</span> : null}
                {transcript?.totalSteps ? <span>· {transcript.totalSteps} steps</span> : null}
                {transcript &&
                (transcript.totalInputTokens > 0 || transcript.totalOutputTokens > 0) ? (
                  <span>
                    · {formatCompactTokens(transcript.totalInputTokens)}/
                    {formatCompactTokens(transcript.totalOutputTokens)} tok
                  </span>
                ) : null}
                {convId ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      streamConnected
                        ? 'bg-[var(--vo-success-soft)] text-[var(--vo-success)]'
                        : 'bg-[var(--vo-control-bg)] text-[var(--vo-ink-muted)]'
                    }`}
                    title={streamConnected ? 'Real-time SSE connected' : 'Connecting to SSE stream'}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        streamConnected ? 'bg-[var(--vo-success)]' : 'bg-[var(--vo-ink-faint)]'
                      }`}
                    />
                    {streamConnected ? 'Live' : 'Sync'}
                  </span>
                ) : null}
                {gitStatus && workspaceDir ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !diffOpen;
                      setDiffOpen(next);
                      if (next) void loadGitDiff();
                    }}
                    title="Click to inspect inline git diff"
                    className={`inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition ${
                      diffOpen
                        ? 'bg-[#4156f6] text-white'
                        : 'bg-[var(--vo-surface-inset)] text-[var(--vo-brand)] hover:bg-[var(--vo-control-hover)]'
                    }`}
                  >
                    <GitBranch className="h-2.5 w-2.5" />
                    {gitStatus.branch}
                    {gitStatus.dirtyCount > 0 ? (
                      <span className={diffOpen ? 'text-[#fae7a3]' : 'text-[var(--vo-warning)]'}>
                        ({gitStatus.dirtyCount}M)
                      </span>
                    ) : null}
                  </button>
                ) : null}
                {workspaceDir ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void openWorkspaceTool(workspaceDir, 'vscode')}
                      title="Open workspace in VS Code"
                      className="inline-flex cursor-pointer items-center gap-0.5 rounded bg-[var(--vo-control-bg)] px-1.5 py-0.5 text-[10px] text-[var(--vo-ink-secondary)] hover:bg-[#4156f6] hover:text-white"
                    >
                      <Code2 className="h-2.5 w-2.5" />
                      <span>Code</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void openWorkspaceTool(workspaceDir, 'terminal')}
                      title="Open Terminal in workspace"
                      className="inline-flex cursor-pointer items-center gap-0.5 rounded bg-[var(--vo-control-bg)] px-1.5 py-0.5 text-[10px] text-[var(--vo-ink-secondary)] hover:bg-[#4156f6] hover:text-white"
                    >
                      <Terminal className="h-2.5 w-2.5" />
                      <span>Term</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void openWorkspaceTool(workspaceDir, 'explorer')}
                      title="Reveal folder in Explorer"
                      className="inline-flex cursor-pointer items-center gap-0.5 rounded bg-[var(--vo-control-bg)] px-1.5 py-0.5 text-[10px] text-[var(--vo-ink-secondary)] hover:bg-[#4156f6] hover:text-white"
                    >
                      <FolderOpen className="h-2.5 w-2.5" />
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={copyTranscriptMarkdown}
                  title="Copy conversation as Markdown"
                  className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 hover:bg-[var(--vo-control-hover)] hover:text-[var(--vo-ink)]"
                >
                  <Copy className="h-2.5 w-2.5" />
                  <span>MD</span>
                </button>
                {convId ? (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(convId);
                      pushToast('Copied session ID', 'info');
                    }}
                    title="Copy Session ID"
                    className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 hover:bg-[var(--vo-control-hover)] hover:text-[var(--vo-ink)]"
                  >
                    <Copy className="h-2.5 w-2.5" />
                    <span>ID</span>
                  </button>
                ) : null}
                {workspaceDir ? (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(workspaceDir);
                      pushToast('Copied workspace path', 'info');
                    }}
                    title="Copy Workspace Path"
                    className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 hover:bg-[var(--vo-control-hover)] hover:text-[var(--vo-ink)]"
                  >
                    <Copy className="h-2.5 w-2.5" />
                    <span>Path</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setTranscriptQuery('');
              }}
              aria-label="Search transcript"
              title="Search transcript"
              className={`vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
                searchOpen
                  ? 'text-[var(--vo-brand)]'
                  : 'text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]'
              }`}
            >
              <Search className="h-4 w-4 stroke-[1.5]" />
            </button>
            <button
              type="button"
              onClick={() => setShowToolsAndThinking((v) => !v)}
              aria-label={
                showToolsAndThinking
                  ? 'Hide tool calls and thinking'
                  : 'Show tool calls and thinking'
              }
              title={
                showToolsAndThinking ? 'Hide tool calls & thinking' : 'Show tool calls & thinking'
              }
              className={`vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
                showToolsAndThinking ? 'text-[var(--vo-brand)]' : 'text-[var(--vo-ink-muted)]'
              }`}
            >
              {showToolsAndThinking ? (
                <Eye className="h-4 w-4 stroke-[1.5]" />
              ) : (
                <EyeOff className="h-4 w-4 stroke-[1.5]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setExpandedWidth((v) => !v)}
              aria-label={expandedWidth ? 'Compact width' : 'Expand width'}
              title={expandedWidth ? 'Compact width' : 'Expand width'}
              className="vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--vo-ink-muted)] transition-colors duration-150 hover:text-[var(--vo-ink)] max-lg:hidden"
            >
              {expandedWidth ? (
                <Minimize2 className="h-4 w-4 stroke-[1.5]" />
              ) : (
                <Maximize2 className="h-4 w-4 stroke-[1.5]" />
              )}
            </button>
            <button
              type="button"
              onClick={closeAgentChat}
              aria-label="Close terminal chatbox"
              className="vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--vo-ink-muted)] transition-colors duration-150 hover:text-[var(--vo-ink)]"
            >
              <X className="h-4 w-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {searchOpen ? (
          <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-[var(--vo-surface-inset)] px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--vo-ink-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={transcriptQuery}
              onChange={(e) => setTranscriptQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setTranscriptQuery('');
                  setSearchOpen(false);
                }
              }}
              placeholder="Search steps, tools, or output..."
              autoFocus
              className="min-w-0 flex-1 bg-transparent text-xs text-[var(--vo-ink)] outline-none"
            />
            {transcriptQuery ? (
              <>
                <span className="font-mono text-[10px] text-[var(--vo-ink-muted)]">
                  {visibleEntries.length}/{deferredEntries.length}
                </span>
                <button
                  type="button"
                  onClick={() => setTranscriptQuery('')}
                  aria-label="Clear search"
                  className="cursor-pointer rounded p-0.5 text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </>
            ) : null}
          </div>
        ) : null}

        {diffOpen && workspaceDir ? (
          <div className="mt-2 space-y-2 rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--vo-ink)]">
                <GitBranch className="h-3.5 w-3.5 text-[var(--vo-brand)]" />
                <span>{gitDiff?.branch ?? gitStatus?.branch ?? 'git diff'}</span>
                {gitDiff ? (
                  <span className="font-mono text-[10px] text-[var(--vo-ink-muted)]">
                    {gitDiff.dirtyFiles.length} file(s)
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    void handleSend(
                      'Review the current git diff for bugs, edge cases, and simplifications.',
                    )
                  }
                  disabled={agentChatSending || Boolean(activeTurn?.running)}
                  className="cursor-pointer rounded bg-[#4156f6] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#6172f5] disabled:opacity-50"
                >
                  Ask agent to review
                </button>
                <button
                  type="button"
                  onClick={() => void loadGitDiff()}
                  className="vo-control cursor-pointer rounded px-1.5 py-0.5 text-[10px] text-[var(--vo-ink-secondary)]"
                >
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => setDiffOpen(false)}
                  aria-label="Close diff preview"
                  className="vo-control cursor-pointer rounded p-0.5 text-[var(--vo-ink-muted)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
            {diffLoading ? (
              <div className="flex items-center gap-2 py-3 text-xs text-[var(--vo-ink-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading git diff...
              </div>
            ) : gitDiff && gitDiff.dirtyFiles.length > 0 ? (
              <>
                <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto">
                  {gitDiff.dirtyFiles.map((f) => (
                    <span
                      key={`${f.status}-${f.path}`}
                      className="rounded bg-[var(--vo-surface-inset)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--vo-ink-secondary)]"
                    >
                      <strong className="mr-1 text-[var(--vo-warning)]">{f.status}</strong>
                      {f.path}
                    </span>
                  ))}
                </div>
                {gitDiff.diff ? (
                  <CodeDiffView content={gitDiff.diff} maxHeightClass="max-h-52" />
                ) : (
                  <p className="text-[11px] text-[var(--vo-ink-muted)]">
                    Untracked or binary changes only (no textual diff).
                  </p>
                )}
                {gitDiff.truncated ? (
                  <p className="text-[10px] text-[var(--vo-ink-muted)]">
                    Diff truncated at 12,000 characters.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-[11px] text-[var(--vo-ink-muted)]">Working tree is clean.</p>
            )}
          </div>
        ) : null}

        {/* Collapsible Live Checklist */}
        {checklist.length > 0 ? (
          <div className="mt-2.5 overflow-hidden rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)]">
            <button
              type="button"
              onClick={() => setChecklistOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left text-[11px] font-semibold text-[var(--vo-ink)]"
            >
              <span className="inline-flex items-center gap-1.5">
                <ListChecks className="h-3.5 w-3.5 text-[var(--vo-success)]" />
                Task Checklist ({doneChecklistCount}/{checklist.length})
              </span>
              {checklistOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-[var(--vo-ink-muted)]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[var(--vo-ink-muted)]" />
              )}
            </button>
            {checklistOpen ? (
              <div className="px-3 pb-2.5">
                <ChecklistView steps={checklist} />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Live Terminal Feed */}
      <div
        ref={feedRef}
        onScroll={handleScroll}
        className="flex-1 space-y-3 overflow-y-auto px-3.5 py-2"
      >
        {transcript?.hasMore && convId ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                pinnedToBottomRef.current = false;
                void fetchAgyTranscript(convId, {
                  limit: currentLimit + 120,
                });
              }}
              className="vo-control cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-medium text-[var(--vo-ink-secondary)] hover:text-[var(--vo-ink)]"
            >
              Load earlier steps (showing last {transcript.entries.length} of{' '}
              {transcript.totalEntries})
            </button>
          </div>
        ) : null}

        {agyTranscriptLoading && !transcript ? (
          <div className="vo-shadow-card flex items-center gap-2 rounded-2xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-4 text-xs text-[var(--vo-ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--vo-brand)]" />
            Loading live session transcript...
          </div>
        ) : null}

        {visibleEntries.map((entry) => (
          <TranscriptEntryRow
            key={entry.id}
            entry={entry}
            showToolsAndThinking={showToolsAndThinking}
            onCopy={handleCopyText}
            onReusePrompt={handleReusePrompt}
          />
        ))}

        {/* Fallback local messages only when no transcript exists */}
        {fallbackLocalMessages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col gap-1 ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'vo-btn-primary rounded-br-sm'
                  : 'vo-shadow-card rounded-bl-sm border border-[var(--vo-border)] bg-[var(--vo-surface)] text-[var(--vo-ink)]'
              }`}
            >
              {m.sender === 'user' ? (
                <span className="whitespace-pre-wrap">{m.content}</span>
              ) : (
                <MarkdownContent content={m.content} />
              )}
            </div>
            <span className="font-mono text-[10px] text-[var(--vo-ink-muted)]">
              {m.sender === 'user' ? 'You' : `${agent.name} (${m.model ?? 'agy'})`} ·{' '}
              {formatTime(m.createdAt)}
            </span>
          </div>
        ))}

        {/* Optimistic prompt while syncing into transcript.jsonl */}
        {pendingPrompt ? (
          <div className="flex flex-col items-end gap-1">
            <div className="vo-btn-primary max-w-[92%] rounded-xl rounded-br-sm px-3.5 py-2.5 text-xs leading-relaxed">
              <div className="mb-1 flex items-center gap-1.5 font-mono text-[11px] opacity-70">
                <span>&gt;</span>
                <span>Syncing</span>
              </div>
              <div className="whitespace-pre-wrap">{pendingPrompt.text}</div>
            </div>
          </div>
        ) : null}

        {transcript &&
        transcript.exists &&
        transcript.entries.length === 0 &&
        fallbackLocalMessages.length === 0 &&
        !pendingPrompt ? (
          <div className="vo-shadow-card rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-4 text-xs text-[var(--vo-ink-muted)]">
            No steps yet. Send a prompt below to start in this session.
          </div>
        ) : null}

        {agentChatSending || activeTurn?.running || transcript?.isRunning ? (
          <div className="vo-shadow-card inline-flex items-center gap-2 rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] px-3.5 py-2 text-xs text-[var(--vo-ink-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5] text-[var(--vo-brand)]" />
            {activeTurn?.running || agentChatSending
              ? `Running in ${workspaceName ?? 'session'}`
              : 'Session running'}
          </div>
        ) : null}

        {agentChatError ? (
          <div className="rounded-xl border border-[var(--vo-danger)]/40 bg-[var(--vo-danger-soft)] p-3 text-xs text-[var(--vo-danger)]">
            {agentChatError}
          </div>
        ) : null}
      </div>

      {/* Floating Jump to Latest */}
      {isScrolledUp ? (
        <div className="flex justify-center pb-1">
          <button
            type="button"
            onClick={jumpToLatest}
            className="vo-shadow-pill inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--vo-border)] bg-[var(--vo-surface)] px-3 py-1 text-[11px] font-medium text-[var(--vo-ink)] hover:bg-[var(--vo-surface-hover)]"
          >
            <ArrowDown className="h-3 w-3" />
            Jump to latest
          </button>
        </div>
      ) : null}

      {/* Quick Dev Prompt Chips */}
      <div className="mx-3 mt-1 flex flex-wrap items-center gap-1">
        {QUICK_DEV_PROMPTS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={(e) => {
              if (e.shiftKey) {
                void handleSend(chip.prompt);
              } else {
                setDraft(chip.prompt);
                composerRef.current?.focus();
              }
            }}
            title={`${chip.prompt} (Click to fill · Shift+Click to send)`}
            className="vo-control cursor-pointer rounded-md px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--vo-ink-secondary)] hover:text-[var(--vo-ink)]"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Composer */}
      <div className="vo-shadow-card mx-3 mt-1.5 mb-3 flex items-end gap-2 rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-2">
        <textarea
          ref={composerRef}
          rows={2}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (historyIdx !== -1) setHistoryIdx(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            } else if (
              e.key === 'ArrowUp' &&
              (draft.length === 0 || historyIdx >= 0) &&
              userPromptHistory.length > 0
            ) {
              e.preventDefault();
              const nextIdx = Math.min(historyIdx + 1, userPromptHistory.length - 1);
              setHistoryIdx(nextIdx);
              setDraft(userPromptHistory[nextIdx] ?? '');
            } else if (e.key === 'ArrowDown' && historyIdx >= 0) {
              e.preventDefault();
              const nextIdx = historyIdx - 1;
              setHistoryIdx(nextIdx);
              setDraft(nextIdx >= 0 ? (userPromptHistory[nextIdx] ?? '') : '');
            }
          }}
          placeholder={`Message ${agent.name} (↑ history · /status, /diff, /tests)`}
          className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-1.5 text-xs text-[var(--vo-ink)] placeholder-[var(--vo-ink-faint)] outline-none"
        />
        {activeTurn?.running && convId ? (
          <button
            type="button"
            onClick={() => void cancelAgyTurn(convId)}
            aria-label="Stop running AGY turn"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[var(--vo-danger-soft)] px-3 text-xs font-medium text-[var(--vo-danger)] transition-colors duration-150 hover:opacity-85"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={agentChatSending || Boolean(activeTurn?.running) || !draft.trim()}
          aria-label="Send message to AGY session"
          className="vo-btn-primary inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors duration-150 disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5 stroke-[1.5]" />
          Send
        </button>
      </div>
    </aside>
  );
}
