import { type RealAgentDto, RUNETERRA_REGIONS, useHqStore } from '@virtual-office/hq-state';
import { Check, PanelLeftClose, Pencil, RefreshCw, Search, X } from 'lucide-react';
import { memo, useMemo, useRef, useState } from 'react';

const STATUS_STYLE: Record<
  RealAgentDto['status'],
  { label: string; dot: string; ink: string }
> = {
  working: {
    label: 'Working',
    dot: 'bg-[#16a34a] animate-pulse',
    ink: 'text-[#16a34a]',
  },
  idle: {
    label: 'Active',
    dot: 'bg-[#2563eb]',
    ink: 'text-[#2563eb]',
  },
  input: {
    label: 'Ask Question',
    dot: 'bg-[#d97706] animate-pulse',
    ink: 'text-[#d97706]',
  },
  setup: {
    label: 'Setup',
    dot: 'bg-[#8e8e93]',
    ink: 'text-[#737373]',
  },
  alert: {
    label: 'Error',
    dot: 'bg-[#dc2626]',
    ink: 'text-[#dc2626]',
  },
};

export const AgentDeckSidebar = memo(function AgentDeckSidebar() {
  const realAgents = useHqStore((s) => s.realAgents);
  const agyAvailable = useHqStore((s) => s.agyAvailable);
  const selectedVillageAgentId = useHqStore((s) => s.selectedVillageAgentId);
  const deckSidebarOpen = useHqStore((s) => s.deckSidebarOpen);
  const chatDrawerOpen = useHqStore((s) => s.chatDrawerOpen);
  const agentChatCounts = useHqStore((s) => s.agentChatCounts);
  const fetchRealAgents = useHqStore((s) => s.fetchRealAgents);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
  const renameVillageAgent = useHqStore((s) => s.renameVillageAgent);
  const toggleDeckSidebar = useHqStore((s) => s.toggleDeckSidebar);

  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const skipBlurSaveRef = useRef(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return realAgents;
    return realAgents.filter((a) =>
      `${a.name} ${a.originalTitle ?? ''} ${a.aiRole} ${a.serviceName} ${a.currentTicket}`
        .toLowerCase()
        .includes(q),
    );
  }, [realAgents, query]);

  const agyAgents = filtered.filter((a) => a.kind === 'agy');

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchRealAgents();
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

  const renderCard = (a: RealAgentDto) => {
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
          isSelected
            ? 'vo-deck-row-active'
            : 'vo-deck-row'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#1B1F27]">
            <img
              src={`/assets/lol-champions/portraits/${a.spriteId}-portrait.png`}
              alt={a.name}
              width={32}
              height={32}
              className="h-full w-full object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
          </div>
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <div
                className="flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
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
                  className="vo-input h-6 min-w-0 flex-1 rounded px-1.5 text-[13px] font-medium text-[#171717]"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    commitRename(a);
                  }}
                  aria-label="Save name"
                  className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-[#16a34a] hover:bg-black/[0.06]"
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
                  className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-[#737373] hover:bg-black/[0.06]"
                >
                  <X className="h-3 w-3 stroke-[2]" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-[13px] font-medium text-[#171717]">
                    {a.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startRename(a);
                    }}
                    aria-label={`Rename ${a.name}`}
                    title="Rename agent (clear to reset)"
                    className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-[#737373] opacity-0 transition-opacity duration-150 group-hover:opacity-80 hover:text-[#171717] hover:!opacity-100 focus:opacity-100"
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
            <div className="truncate text-xs text-[#737373]">
              {a.occupation}
            </div>
          </div>
        </div>
        <div className="mt-2 truncate font-mono text-[11px] text-[#525252]">
          {a.currentTicket}
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-[#737373]">
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate" title={a.workspaceDir}>
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  RUNETERRA_REGIONS.find(
                    (r) => r.id === a.regionId || r.name === a.zone,
                  )?.accent ?? '#64748b',
              }}
            />
            <span className="truncate">
              {a.workspaceDir
                ? `${a.workspaceDir.split(/[\\/]/).filter(Boolean).pop()} · ${a.zone}`
                : a.zone}
            </span>
          </span>
          <span className="font-mono tabular-nums">
            {msgCount > 0 ? `${msgCount}` : 'AGY'}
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
      className="vo-rail flex h-[calc(100vh-56px)] w-[264px] shrink-0 flex-col"
      aria-label="Active AGY Sessions"
    >
      <div className="p-4 pb-2">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[#171717]">
              Sessions
            </span>
            <span className="whitespace-nowrap font-mono text-xs text-[#737373] tabular-nums">
              {agyAvailable ? agyAgents.length : 'Offline'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              aria-label="Refresh active AGY sessions"
              title="Refresh active AGY sessions"
              className="vo-control inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#737373] transition-colors duration-150 hover:text-[#171717]"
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
              className="vo-control inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#737373] transition-colors duration-150 hover:text-[#171717]"
            >
              <PanelLeftClose className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-[#737373]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter sessions"
            className="h-8 w-full rounded-lg bg-black/[0.05] pr-2.5 pl-8 text-xs text-[#171717] outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {agyAgents.map(renderCard)}

        {agyAgents.length === 0 ? (
          <div className="p-4 text-center text-xs text-[#737373]">
            {realAgents.length === 0
              ? 'No active AGY sessions'
              : 'No matching sessions'}
          </div>
        ) : null}
      </div>
    </aside>
  );
});
