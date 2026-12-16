import { type RealAgentDto, useHqStore } from '@virtual-office/hq-state';
import { RefreshCw, Search, Terminal } from 'lucide-react';
import { useMemo, useState } from 'react';

const STATUS_STYLE: Record<
  RealAgentDto['status'],
  { label: string; dot: string; pillBg: string; pillInk: string }
> = {
  working: {
    label: 'Working',
    dot: 'bg-[#1AAE39] animate-pulse',
    pillBg: 'bg-[#1AAE39]/15',
    pillInk: 'text-[#137A29]',
  },
  idle: {
    label: 'Active',
    dot: 'bg-[#0075DE]',
    pillBg: 'bg-[#62AEF0]/18',
    pillInk: 'text-[#005BAB]',
  },
  input: {
    label: 'Ask Question',
    dot: 'bg-[#F59E0B] animate-pulse',
    pillBg: 'bg-[#F59E0B]/18',
    pillInk: 'text-[#92400E]',
  },
  setup: {
    label: 'Setup',
    dot: 'bg-[#D6B6F6]',
    pillBg: 'bg-[#D6B6F6]/35',
    pillInk: 'text-[#391C57]',
  },
  alert: {
    label: 'Error',
    dot: 'bg-[#C13515]',
    pillBg: 'bg-[#C13515]/15',
    pillInk: 'text-[#C13515]',
  },
};

export function AgentDeckSidebar() {
  const {
    realAgents,
    agyAvailable,
    selectedVillageAgentId,
    chatDrawerOpen,
    agentChatCounts,
    fetchRealAgents,
    openAgentChat,
  } = useHqStore();

  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return realAgents;
    return realAgents.filter((a) =>
      `${a.name} ${a.aiRole} ${a.serviceName} ${a.currentTicket}`
        .toLowerCase()
        .includes(q),
    );
  }, [realAgents, query]);

  const agyAgents = filtered.filter((a) => a.kind === 'agy');
  const workingCount = agyAgents.filter((a) => a.status === 'working').length;
  const askCount = agyAgents.filter((a) => a.status === 'input').length;

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchRealAgents();
    setRefreshing(false);
  };

  const renderCard = (a: RealAgentDto) => {
    const st = STATUS_STYLE[a.status];
    const isSelected = selectedVillageAgentId === a.id && chatDrawerOpen;
    const msgCount = agentChatCounts[a.id] ?? 0;

    return (
      <button
        key={a.id}
        type="button"
        onClick={() => void openAgentChat(a.id)}
        className={`w-full cursor-pointer rounded-xl p-2.5 text-left transition ${
          isSelected
            ? 'vo-deck-row-active'
            : 'vo-deck-row'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/[0.05] p-0.5">
            <img
              src={`/assets/stardew-villagers/portraits/${a.spriteId}-portrait.png`}
              alt={a.name}
              width={36}
              height={36}
              className="h-full w-full object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[13px] font-bold text-[#191919]">
                {a.name}
              </span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${st.pillBg} ${st.pillInk}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                {st.label}
              </span>
            </div>
            <div className="truncate text-[11px] font-medium text-[#615D59]">
              {a.aiRole} · {a.occupation}
            </div>
          </div>
        </div>
        <div className="mt-2 truncate font-mono text-[11px] text-[#31302E]">
          {a.currentTicket}
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-[#615D59]">
          <span className="truncate" title={a.workspaceDir}>
            {a.workspaceDir
              ? `${a.workspaceDir.split(/[\\/]/).filter(Boolean).pop()} · ${a.zone}`
              : a.zone}
          </span>
          <span className="font-mono">
            {msgCount > 0 ? `${msgCount} msgs` : a.kind === 'agy' ? 'AGY' : 'SVC'}
          </span>
        </div>
      </button>
    );
  };

  return (
    <aside
      id="vh-agent-deck"
      className="vo-rail flex h-[calc(100vh-61px)] w-[272px] shrink-0 flex-col"
      aria-label="Active AGY Sessions"
    >
      <div className="p-3.5 pb-2.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5 text-[#0075DE]" />
            <span className="text-[13px] font-bold text-[#191919]">
              Agent Deck
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#615D59]">
              {agyAvailable
                ? [
                    workingCount > 0 ? `${workingCount} working` : null,
                    askCount > 0 ? `${askCount} asking` : null,
                    `${agyAgents.length} active`,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'AGY offline'}
            </span>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              aria-label="Refresh active AGY sessions"
              title="Refresh active AGY sessions"
              className="vo-control cursor-pointer rounded-md p-1 text-[#615D59] hover:text-[#191919]"
            >
              <RefreshCw
                className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#717171]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter active AGY sessions..."
            className="w-full rounded-lg bg-black/[0.055] py-1.5 pr-2.5 pl-8 text-xs text-[#191919] outline-none focus:ring-2 focus:ring-[#0075DE]"
          />
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-2.5 pb-4">
        {agyAgents.length > 0 ? (
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-semibold tracking-wider text-[#615D59] uppercase">
              Active AGY Sessions ({agyAgents.length})
            </div>
            <div className="space-y-1">{agyAgents.map(renderCard)}</div>
          </div>
        ) : null}

        {agyAgents.length === 0 ? (
          <div className="p-4 text-center text-xs text-[#615D59]">
            {realAgents.length === 0
              ? 'No active AGY sessions right now.'
              : 'No matching active AGY sessions.'}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
