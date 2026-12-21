import { useHqStore } from '@virtual-office/hq-state';
import { Badge } from '@virtual-office/ui-kit';
import {
  BookOpen,
  Box,
  Database,
  LayoutDashboard,
  Mail,
  Network,
  Palette,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

interface PaletteItem {
  id: string;
  group: 'Workspaces' | 'Knowledge Hub' | 'Quick Actions';
  label: string;
  hint: string;
  icon: ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    knowledgeDocs,
    setActiveView,
    setSelectedDocId,
    simulateApproval,
    fetchDashboard,
    fetchRealAgents,
    fetchKnowledge,
    fetchSources,
    toggleAutoRefresh,
    autoRefresh,
    activeView,
    lastSyncedAt,
    error,
    snapshot,
  } = useHqStore();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const base: PaletteItem[] = [
      {
        id: 'nav-office',
        group: 'Workspaces',
        label: 'Virtual Office (Village)',
        hint: 'Pixel village & live sessions',
        icon: <Box className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('office'),
      },
      {
        id: 'nav-mail',
        group: 'Workspaces',
        label: 'Mail & Briefings',
        hint: 'Read Outlook emails & summarize',
        icon: <Mail className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('mail'),
      },
      {
        id: 'nav-sources',
        group: 'Workspaces',
        label: 'Sources Hub',
        hint: 'Jira, Bitbucket & Outlook search',
        icon: <Database className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('sources'),
      },
      {
        id: 'nav-ops',
        group: 'Workspaces',
        label: 'Operations',
        hint: 'Approvals, diffs & telemetry',
        icon: <LayoutDashboard className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('operations'),
      },
      {
        id: 'nav-know',
        group: 'Workspaces',
        label: 'KnowledgeHub',
        hint: 'Work graph & hybrid RAG',
        icon: <BookOpen className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('knowledge'),
      },
      {
        id: 'nav-arch',
        group: 'Workspaces',
        label: 'Architecture',
        hint: 'System map & E2E flows',
        icon: <Network className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('architecture'),
      },
      {
        id: 'nav-env',
        group: 'Workspaces',
        label: 'Environment (.env)',
        hint: 'Tokens, Telegram & local paths',
        icon: <SlidersHorizontal className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('settings'),
      },
      {
        id: 'nav-uikit',
        group: 'Workspaces',
        label: 'UI Kit',
        hint: 'Design tokens & components',
        icon: <Palette className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => setActiveView('uikit'),
      },
      {
        id: 'act-sim',
        group: 'Quick Actions',
        label: 'Simulate HITL Approval',
        hint: 'Queue test PR comment action',
        icon: <Play className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => void simulateApproval(),
      },
      {
        id: 'act-refresh',
        group: 'Quick Actions',
        label: 'Refresh SQLite Snapshot',
        hint: 'Sync approvals, runs & telemetry',
        icon: <RefreshCw className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => void fetchDashboard(),
      },
      {
        id: 'act-refresh-all',
        group: 'Quick Actions',
        label: 'Refresh All Workspaces',
        hint: 'Sync dashboard, agents, knowledge & sources',
        icon: <RefreshCw className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => {
          void fetchDashboard();
          void fetchRealAgents();
          void fetchKnowledge();
          void fetchSources();
        },
      },
      {
        id: 'act-copy-diag',
        group: 'Quick Actions',
        label: 'Copy Diagnostic Snapshot',
        hint: 'Copy view, sync time, counts & error to clipboard',
        icon: <Search className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => {
          const diag = {
            view: activeView,
            lastSyncedAt,
            autoRefresh,
            pendingApprovals: snapshot?.summary.pendingApprovalsCount ?? 0,
            activeRuns: snapshot?.summary.activeRunsCount ?? 0,
            error: error ?? null,
          };
          void navigator.clipboard?.writeText(JSON.stringify(diag, null, 2));
        },
      },
      {
        id: 'act-poll',
        group: 'Quick Actions',
        label: `Turn Auto-Poll ${autoRefresh ? 'Off' : 'On'}`,
        hint: '5s background SQLite sync',
        icon: <RefreshCw className="h-4 w-4 stroke-[1.5] text-[#737373]" />,
        run: () => toggleAutoRefresh(),
      },
    ];

    const docItems: PaletteItem[] = knowledgeDocs.slice(0, 8).map((doc) => ({
      id: `doc-${doc.id}`,
      group: 'Knowledge Hub',
      label: doc.title,
      hint: `${doc.sourceType.toUpperCase()} · ${doc.category.replace('_', ' ')}`,
      icon: <BookOpen className="h-4 w-4 text-[#6A6A6A]" />,
      run: () => {
        setSelectedDocId(doc.id);
        setActiveView('knowledge');
      },
    }));

    const all = [...base, ...docItems];
    const q = query.trim().toLowerCase();
    if (!q) {
      return all;
    }
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [
    knowledgeDocs,
    query,
    autoRefresh,
    setActiveView,
    setSelectedDocId,
    simulateApproval,
    fetchDashboard,
    toggleAutoRefresh,
  ]);

  if (!open) {
    return null;
  }

  const execute = (item: PaletteItem | undefined) => {
    if (!item) return;
    item.run();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 px-4 pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="vo-shadow-float w-full max-w-xl overflow-hidden rounded-2xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 bg-[#F4F4F5] px-4 py-3.5">
          <Search className="h-4 w-4 stroke-[1.5] text-[#737373]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                execute(items[activeIndex]);
              }
            }}
            placeholder="Jump to workspace or action"
            className="w-full bg-transparent text-sm text-[#171717] placeholder-[#737373] focus:outline-none"
          />
          <kbd className="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-[#737373]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#717171]">
              No matching workspaces or docs.
            </p>
          ) : (
            items.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => execute(item)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    selected ? 'bg-[#F7F7F7]' : 'hover:bg-[#FAFAFA]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F4F0]">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#171717]">
                        {item.label}
                      </p>
                      <p className="truncate text-xs text-[#6A6A6A]">
                        {item.hint}
                      </p>
                    </div>
                  </div>
                  <Badge tone="neutral">{item.group}</Badge>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
