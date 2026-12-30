import { EmptyState } from '@virtual-office/ui-kit';
import {
  Check,
  GitBranch,
  PanelLeftClose,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { memo, useMemo, useRef, useState } from 'react';
import {
  CHAMPION_ASSET_VERSION,
  RUNETERRA_REGIONS,
  type RealAgentDto,
  useHqStore,
} from '../store/hqStore.js';

type DeckFilter = 'all' | 'live' | 'alert' | 'idle';

const STATUS_PRIORITY: Record<RealAgentDto['status'], number> = {
  alert: 0,
  input: 1,
  working: 2,
  idle: 3,
  setup: 4,
};

function readPinnedAgents(): Set<string> {
  try {
    const raw = window.localStorage.getItem('vh-pinned-agents');
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

const STATUS_STYLE: Record<RealAgentDto['status'], { label: string; dot: string; ink: string }> = {
  working: {
    label: 'Working',
    dot: 'bg-[var(--vo-success)] animate-pulse',
    ink: 'text-[var(--vo-success)]',
  },
  idle: {
    label: 'Active',
    dot: 'bg-[var(--vo-brand)]',
    ink: 'text-[var(--vo-brand)]',
  },
  input: {
    label: 'Ask Question',
    dot: 'bg-[var(--vo-warning)] animate-pulse',
    ink: 'text-[var(--vo-warning)]',
  },
  setup: {
    label: 'Setup',
    dot: 'bg-[var(--vo-setup)]',
    ink: 'text-[var(--vo-setup)]',
  },
  alert: {
    label: 'Error',
    dot: 'bg-[var(--vo-danger)]',
    ink: 'text-[var(--vo-danger)]',
  },
};

export const AgentDeckSidebar = memo(function AgentDeckSidebar() {
  const realAgents = useHqStore((s) => s.realAgents);
  const gitStatuses = useHqStore((s) => s.gitStatuses);
  const envState = useHqStore((s) => s.envState);
  const agyAvailable = useHqStore((s) => s.agyAvailable);
  const selectedVillageAgentId = useHqStore((s) => s.selectedVillageAgentId);
  const deckSidebarOpen = useHqStore((s) => s.deckSidebarOpen);
  const chatDrawerOpen = useHqStore((s) => s.chatDrawerOpen);
  const agentChatCounts = useHqStore((s) => s.agentChatCounts);
  const fetchRealAgents = useHqStore((s) => s.fetchRealAgents);
  const fetchGitStatuses = useHqStore((s) => s.fetchGitStatuses);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
  const renameVillageAgent = useHqStore((s) => s.renameVillageAgent);
  const toggleDeckSidebar = useHqStore((s) => s.toggleDeckSidebar);
  const createNewAgySession = useHqStore((s) => s.createNewAgySession);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<DeckFilter>('all');
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(() => readPinnedAgents());
  const [newSessionOpen, setNewSessionOpen] = useState(false);
  const [newPrompt, setNewPrompt] = useState('');
  const [newWorkspaceDir, setNewWorkspaceDir] = useState('');
  const [creatingSession, setCreatingSession] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const skipBlurSaveRef = useRef(false);

  const togglePin = (id: string) => {
    setPinnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        window.localStorage.setItem('vh-pinned-agents', JSON.stringify([...next]));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const baseAgents = useMemo(
    () => realAgents.filter((a) => a.kind === 'agy' || a.kind === 'opencode'),
    [realAgents],
  );

  const filterCounts = useMemo(
    () => ({
      all: baseAgents.length,
      live: baseAgents.filter((a) => a.status === 'working' || a.status === 'input').length,
      alert: baseAgents.filter((a) => a.status === 'alert').length,
      idle: baseAgents.filter((a) => a.status === 'idle' || a.status === 'setup').length,
    }),
    [baseAgents],
  );

  const agyAgents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseAgents
      .filter((a) => {
        if (statusFilter === 'live' && a.status !== 'working' && a.status !== 'input') return false;
        if (statusFilter === 'alert' && a.status !== 'alert') return false;
        if (statusFilter === 'idle' && a.status !== 'idle' && a.status !== 'setup') return false;
        if (!q) return true;
        return `${a.name} ${a.originalTitle ?? ''} ${a.aiRole} ${a.serviceName} ${a.sandboxName ?? ''} ${a.currentTicket}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const aPin = pinnedIds.has(a.id) ? 0 : 1;
        const bPin = pinnedIds.has(b.id) ? 0 : 1;
        if (aPin !== bPin) return aPin - bPin;
        return STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      });
  }, [baseAgents, pinnedIds, query, statusFilter]);

  const workspaceChoices = useMemo(() => {
    const dirs = new Set<string>();
    if (envState?.workspaceRoot) dirs.add(envState.workspaceRoot);
    for (const a of baseAgents) {
      if (a.workspaceDir?.trim()) dirs.add(a.workspaceDir.trim());
    }
    return [...dirs];
  }, [baseAgents, envState?.workspaceRoot]);

  const handleCreateSession = async () => {
    const trimmed = newPrompt.trim();
    if (!trimmed || creatingSession) return;
    setCreatingSession(true);
    const ok = await createNewAgySession(
      trimmed,
      newWorkspaceDir || workspaceChoices[0] || undefined,
    );
    setCreatingSession(false);
    if (ok) {
      setNewPrompt('');
      setNewSessionOpen(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchRealAgents(), fetchGitStatuses()]);
    setRefreshing(false);
  };

  const startRename = (a: RealAgentDto) => {
    setEditingId(a.id);
    setNameDraft(a.name);
    skipBlurSaveRef.current = false;
  };

  const commitRename = (a: RealAgentDto) => {
    setEditingId(null);
    const trimmed = nameDraft.trim();
    if (trimmed === a.name && trimmed.length > 0) return;
    void renameVillageAgent(a.id, nameDraft);
  };

  const cancelRename = () => {
    skipBlurSaveRef.current = true;
    setEditingId(null);
  };

  const renderCard = (a: RealAgentDto, idx: number) => {
    const st = STATUS_STYLE[a.status];
    const isSelected = selectedVillageAgentId === a.id && chatDrawerOpen;
    const isEditing = editingId === a.id;
    const msgCount = agentChatCounts[a.id] ?? 0;

    return (
      <div
        key={a.id}
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!isEditing) void openAgentChat(a.id);
        }}
        onKeyDown={(e) => {
          if (isEditing) return;
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            void openAgentChat(a.id);
          }
        }}
        className={`group w-full cursor-pointer rounded-lg px-3 py-2.5 text-left transition-colors duration-150 ${
          isSelected ? 'vo-deck-row-active' : 'vo-deck-row'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0b1b32]"
            style={{
              boxShadow: isSelected
                ? `inset 0 0 0 1px ${
                    RUNETERRA_REGIONS.find((r) => r.id === a.regionId || r.name === a.zone)
                      ?.accent ?? '#4156f6'
                  }, 0 0 0 1px rgba(86, 234, 255, 0.4)`
                : 'inset 0 0 0 1px rgba(255, 255, 255, 0.14)',
            }}
          >
            <img
              src={`/assets/lol-champions/portraits/${a.spriteId}-portrait.png?v=${CHAMPION_ASSET_VERSION}`}
              alt={a.name}
              width={36}
              height={36}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitRename(a);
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
                    commitRename(a);
                  }}
                  maxLength={80}
                  placeholder={a.originalTitle ?? 'Agent name'}
                  aria-label="Agent name"
                  autoFocus
                  className="vo-input h-6 min-w-0 flex-1 rounded px-1.5 text-[13px] font-medium text-[var(--vo-ink)]"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    commitRename(a);
                  }}
                  aria-label="Save name"
                  className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--vo-success)] hover:bg-[var(--vo-control-hover)]"
                >
                  <Check className="h-3 w-3 stroke-[2]" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    cancelRename();
                  }}
                  aria-label="Cancel rename"
                  className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--vo-ink-muted)] hover:bg-[var(--vo-control-hover)]"
                >
                  <X className="h-3 w-3 stroke-[2]" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-[13px] font-medium text-[var(--vo-ink)]">
                    {a.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePin(a.id);
                    }}
                    aria-label={pinnedIds.has(a.id) ? `Unpin ${a.name}` : `Pin ${a.name}`}
                    title={pinnedIds.has(a.id) ? 'Unpin session' : 'Pin session to top'}
                    className={`inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded transition-opacity duration-150 ${
                      pinnedIds.has(a.id)
                        ? 'text-[var(--vo-brand)] opacity-100'
                        : 'text-[var(--vo-ink-muted)] opacity-0 group-hover:opacity-80 hover:text-[var(--vo-ink)] hover:!opacity-100 focus:opacity-100'
                    }`}
                  >
                    <Pin className="h-2.5 w-2.5 stroke-[1.75]" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startRename(a);
                    }}
                    aria-label={`Rename ${a.name}`}
                    title="Rename agent (clear to reset)"
                    className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--vo-ink-muted)] opacity-0 transition-opacity duration-150 group-hover:opacity-80 hover:text-[var(--vo-ink)] hover:!opacity-100 focus:opacity-100"
                  >
                    <Pencil className="h-2.5 w-2.5 stroke-[1.75]" />
                  </button>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium ${st.ink}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                  {st.label}
                </span>
              </div>
            )}
            <div className="truncate text-xs text-[var(--vo-ink-muted)]">{a.occupation}</div>
          </div>
        </div>
        <div className="mt-2 truncate font-mono text-[11px] text-[var(--vo-ink-secondary)]">
          {a.currentTicket}
        </div>
        {(() => {
          const gs = a.workspaceDir ? gitStatuses[a.workspaceDir] : undefined;
          return gs ? (
            <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px]">
              <span className="inline-flex min-w-0 items-center gap-1 rounded bg-[var(--vo-surface-inset)] px-1.5 py-0.5 text-[var(--vo-ink-secondary)]">
                <GitBranch className="h-2.5 w-2.5 shrink-0 text-[var(--vo-brand)]" />
                <span className="truncate">{gs.branch}</span>
              </span>
              {gs.dirtyCount > 0 ? (
                <span className="shrink-0 rounded bg-[var(--vo-warning-soft)] px-1.5 py-0.5 font-semibold text-[var(--vo-warning)] tabular-nums">
                  {gs.dirtyCount}M
                </span>
              ) : (
                <span className="shrink-0 rounded bg-[var(--vo-success-soft)] px-1.5 py-0.5 text-[var(--vo-success)]">
                  clean
                </span>
              )}
              {gs.ahead > 0 ? (
                <span className="shrink-0 text-[var(--vo-brand)] tabular-nums">↑{gs.ahead}</span>
              ) : null}
            </div>
          ) : null;
        })()}
        <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--vo-ink-muted)]">
          <span
            className="inline-flex min-w-0 items-center gap-1.5 truncate"
            title={a.workspaceDir}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  RUNETERRA_REGIONS.find((r) => r.id === a.regionId || r.name === a.zone)?.accent ??
                  '#64748b',
              }}
            />
            <span className="truncate">
              {a.workspaceDir
                ? `${a.workspaceDir.split(/[\\/]/).filter(Boolean).pop()} · ${a.zone}`
                : a.zone}
            </span>
          </span>
          <span
            className="flex items-center gap-1 font-mono tabular-nums"
            title={a.sandboxName ? `Sandbox: ${a.sandboxName}` : undefined}
          >
            {idx < 9 ? (
              <kbd className="hidden rounded bg-[var(--vo-surface-inset)] px-1 text-[9px] text-[var(--vo-ink-faint)] group-hover:inline-block">
                Alt+{idx + 1}
              </kbd>
            ) : null}
            {a.kind === 'opencode' ? 'SBX · OpenCode' : msgCount > 0 ? `${msgCount}` : 'AGY'}
          </span>
        </div>
      </div>
    );
  };

  if (!deckSidebarOpen) {
    return null;
  }

  return (
    <aside
      id="vh-agent-deck"
      className="vo-rail flex h-[calc(100vh-56px)] w-[264px] shrink-0 flex-col border-r border-[var(--vo-border)]"
      aria-label="Active AGY Sessions"
    >
      <div className="p-4 pb-2">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="vo-display text-sm font-bold text-[var(--vo-ink)]">Sessions</span>
            <span className="whitespace-nowrap font-mono text-xs text-[var(--vo-ink-muted)] tabular-nums">
              {agyAvailable || agyAgents.length > 0 ? agyAgents.length : 'Offline'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setNewSessionOpen((v) => !v)}
              aria-label="New AGY session"
              title="Start new AGY session"
              className={`vo-control inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 ${
                newSessionOpen
                  ? 'text-[var(--vo-brand)]'
                  : 'text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]'
              }`}
            >
              <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
            </button>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              aria-label="Refresh active AGY sessions"
              title="Refresh active AGY sessions"
              className="vo-control inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--vo-ink-muted)] transition-colors duration-150 hover:text-[var(--vo-ink)]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 stroke-[1.5] ${refreshing ? 'animate-spin' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={toggleDeckSidebar}
              aria-label="Hide sessions sidebar"
              title="Hide sessions sidebar (Ctrl+B)"
              className="vo-control inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--vo-ink-muted)] transition-colors duration-150 hover:text-[var(--vo-ink)]"
            >
              <PanelLeftClose className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {newSessionOpen ? (
          <div className="mb-2.5 space-y-1.5 rounded-lg border border-[var(--vo-border)] bg-[var(--vo-surface-inset)] p-2">
            {workspaceChoices.length > 0 ? (
              <select
                value={newWorkspaceDir || workspaceChoices[0]}
                onChange={(e) => setNewWorkspaceDir(e.target.value)}
                aria-label="Target repository"
                className="h-7 w-full rounded-md bg-[var(--vo-surface)] px-2 font-mono text-[11px] text-[var(--vo-ink)] outline-none"
              >
                {workspaceChoices.map((dir) => (
                  <option key={dir} value={dir}>
                    {dir.split(/[\\/]/).filter(Boolean).pop() ?? dir}
                  </option>
                ))}
              </select>
            ) : null}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreateSession();
                  } else if (e.key === 'Escape') {
                    setNewSessionOpen(false);
                  }
                }}
                placeholder="New session prompt (Enter)"
                disabled={creatingSession}
                autoFocus
                className="h-8 min-w-0 flex-1 rounded-md bg-[var(--vo-surface)] px-2.5 text-xs text-[var(--vo-ink)] outline-none"
              />
              <button
                type="button"
                disabled={creatingSession || !newPrompt.trim()}
                onClick={() => void handleCreateSession()}
                className="vo-btn-primary h-8 shrink-0 cursor-pointer rounded-md px-2.5 text-[11px] font-semibold disabled:opacity-45"
              >
                {creatingSession ? '...' : 'Go'}
              </button>
            </div>
          </div>
        ) : null}

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-[var(--vo-ink-faint)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter sessions"
            className="h-8 w-full rounded-lg bg-[var(--vo-surface-inset)] pr-7 pl-8 text-xs text-[var(--vo-ink)] placeholder-[var(--vo-ink-faint)] outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="mt-2 flex items-center gap-1">
          {(
            [
              ['all', 'All'],
              ['live', 'Live'],
              ['alert', 'Alert'],
              ['idle', 'Idle'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition ${
                statusFilter === id
                  ? 'vo-shadow-pill bg-[var(--vo-surface)] text-[var(--vo-ink)]'
                  : 'text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]'
              }`}
            >
              <span>{label}</span>
              <span className="font-mono text-[10px] opacity-70 tabular-nums">
                {filterCounts[id]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {agyAgents.map((a, idx) => renderCard(a, idx))}

        {agyAgents.length === 0 ? (
          <div className="pt-2">
            <EmptyState
              icon={<Terminal className="h-5 w-5" />}
              title={realAgents.length === 0 ? 'No active sessions' : 'No matching sessions'}
              description={
                realAgents.length === 0
                  ? 'Start a new AGY session to bring a champion onto the atlas.'
                  : 'Try clearing your filter or switching status tabs.'
              }
              action={
                realAgents.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setNewSessionOpen(true)}
                    className="vo-btn-primary cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    Start New Session
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setStatusFilter('all');
                    }}
                    className="vo-control cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--vo-ink)]"
                  >
                    Clear Filters
                  </button>
                )
              }
            />
          </div>
        ) : null}
      </div>
    </aside>
  );
});
