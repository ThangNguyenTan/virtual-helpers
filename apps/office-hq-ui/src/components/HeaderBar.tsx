import { type HqView, useHqStore } from '../store/hqStore.js';
import { Badge, PillBar } from '@virtual-office/ui-kit';
import {
  Compass,
  Keyboard,
  Menu,
  Moon,
  Network,
  Palette,
  PanelLeft,
  PanelRight,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const MENU_VIEW_LABELS: Partial<Record<HqView, string>> = {
  architecture: 'Architecture',
  settings: 'Environment',
  uikit: 'UI Kit',
};

export function HeaderBar({
  onOpenCommandPalette,
  onOpenShortcuts,
}: {
  onOpenCommandPalette: () => void;
  onOpenShortcuts?: () => void;
}) {
  const snapshot = useHqStore((s) => s.snapshot);
  const realAgents = useHqStore((s) => s.realAgents);
  const autoRefresh = useHqStore((s) => s.autoRefresh);
  const toggleAutoRefresh = useHqStore((s) => s.toggleAutoRefresh);
  const fetchDashboard = useHqStore((s) => s.fetchDashboard);
  const simulateApproval = useHqStore((s) => s.simulateApproval);
  const lastSyncedAt = useHqStore((s) => s.lastSyncedAt);
  const error = useHqStore((s) => s.error);
  const activeView = useHqStore((s) => s.activeView);
  const setActiveView = useHqStore((s) => s.setActiveView);
  const envState = useHqStore((s) => s.envState);
  const khConnected = useHqStore((s) => s.khConnected);
  const khBrief = useHqStore((s) => s.khBrief);
  const setTourActive = useHqStore((s) => s.setTourActive);
  const deckSidebarOpen = useHqStore((s) => s.deckSidebarOpen);
  const toggleDeckSidebar = useHqStore((s) => s.toggleDeckSidebar);
  const chatDrawerOpen = useHqStore((s) => s.chatDrawerOpen);
  const toggleChatDrawer = useHqStore((s) => s.toggleChatDrawer);

  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' &&
    document.documentElement.dataset.theme === 'dark'
      ? 'dark'
      : 'light',
  );
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (current === 'dark' || current === 'light') {
      setTheme(current);
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem('virtual-helpers-theme', next);
  };

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const activePill =
    activeView === 'office' ||
    activeView === 'mail' ||
    activeView === 'sources' ||
    activeView === 'operations' ||
    activeView === 'knowledge'
      ? activeView
      : '';

  const unreadMailCount =
    snapshot?.inboxMessages.filter((m) => m.triageStatus === 'unread').length ??
    0;
  const pendingApprovalsCount = snapshot?.summary.pendingApprovalsCount ?? 0;
  const workingCount = realAgents.filter(
    (a) => a.status === 'working' || a.status === 'input',
  ).length;
  const syncedLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const menuActiveLabel = MENU_VIEW_LABELS[activeView];
  const needsEnvDot = Boolean(envState && !envState.exists);

  return (
    <header id="vh-top-nav" className="vo-header-glass sticky top-0 z-30 h-14">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-6">
        {/* Left: Sessions Toggle + Wordmark */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDeckSidebar}
            aria-label={deckSidebarOpen ? 'Hide sessions sidebar' : 'Show sessions sidebar'}
            aria-pressed={deckSidebarOpen}
            title="Toggle sessions sidebar (Ctrl+B)"
            className={`vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
              deckSidebarOpen
                ? 'text-[#171717]'
                : 'text-[#737373] hover:text-[#171717]'
            }`}
          >
            <PanelLeft className="h-4 w-4 stroke-[1.5]" />
          </button>
          <button
            type="button"
            onClick={() => setActiveView('office')}
            className="inline-flex cursor-pointer items-center gap-2 text-left"
          >
            <img
              src="/favicon.svg"
              alt=""
              width={22}
              height={22}
              className="h-[22px] w-[22px] shrink-0 rounded-[5px]"
            />
            <span className="text-[15px] font-medium text-[#171717]">
              Virtual Helpers
            </span>
          </button>
        </div>

        {/* Center: Primary Navigation */}
        <PillBar
          activeId={activePill}
          onChange={(id) => setActiveView(id as HqView)}
          items={[
            { id: 'office', label: 'Office' },
            {
              id: 'mail',
              label: 'Mail',
              count: unreadMailCount,
              badgeTone: 'brand',
            },
            { id: 'sources', label: 'Sources' },
            {
              id: 'operations',
              label: 'Operations',
              count: pendingApprovalsCount,
              badgeTone: 'warning',
            },
            { id: 'knowledge', label: 'Knowledge' },
          ]}
        />

        {/* Right: Quiet Utility Controls */}
        <div className="flex items-center gap-2">
          {workingCount > 0 ? (
            <button
              type="button"
              onClick={toggleDeckSidebar}
              title="Toggle live sessions sidebar (Ctrl+B)"
              className="vo-control hidden h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#16a34a] transition-colors duration-150 xl:inline-flex"
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#16a34a]" />
              <span className="tabular-nums">{workingCount} working</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setActiveView('knowledge')}
            className="vo-control hidden h-8 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-medium text-[#525252] transition-colors duration-150 hover:text-[#171717] lg:inline-flex"
            title="Open Live KnowledgeHub Work Graph (:4810)"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                khConnected ? 'bg-[#16a34a]' : 'bg-[#8e8e93]'
              }`}
            />
            <span>
              KnowledgeHub
              {khConnected && khBrief ? ` · ${khBrief.clusters.length}` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="vo-control hidden h-8 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-medium text-[#525252] transition-colors duration-150 hover:text-[#171717] md:inline-flex"
          >
            <Search className="h-4 w-4 stroke-[1.5] text-[#737373]" />
            <span>Search</span>
            <kbd className="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-[#737373]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#737373] transition-colors duration-150 hover:text-[#171717]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 stroke-[1.5]" />
            ) : (
              <Moon className="h-4 w-4 stroke-[1.5]" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleChatDrawer}
            aria-label={chatDrawerOpen ? 'Hide agent chat sidebar' : 'Show agent chat sidebar'}
            aria-pressed={chatDrawerOpen}
            title="Toggle agent chat sidebar (Ctrl+J)"
            className={`vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
              chatDrawerOpen
                ? 'text-[#171717]'
                : 'text-[#737373] hover:text-[#171717]'
            }`}
          >
            <PanelRight className="h-4 w-4 stroke-[1.5]" />
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Open Studio Menu"
              className="vo-control inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-[#525252] transition-colors duration-150 hover:text-[#171717]"
            >
              <Menu className="h-4 w-4 stroke-[1.5] text-[#737373]" />
              {menuActiveLabel ? (
                <span className="hidden lg:inline">{menuActiveLabel}</span>
              ) : null}
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  error
                    ? 'bg-[#dc2626]'
                    : needsEnvDot
                      ? 'bg-[#d97706]'
                      : 'bg-[#16a34a]'
                }`}
              />
            </button>

            {menuOpen ? (
              <div className="vo-shadow-float absolute right-0 mt-2 w-64 overflow-hidden rounded-xl bg-white py-2">
                <div className="px-4 py-1.5 text-xs font-medium text-[#737373]">
                  System
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('architecture');
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-sm font-normal text-[#171717] hover:bg-[#F4F4F5]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Network className="h-4 w-4 stroke-[1.5] text-[#737373]" />
                    Architecture
                  </span>
                  {activeView === 'architecture' ? (
                    <Badge tone="brand">Active</Badge>
                  ) : null}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('uikit');
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-sm font-normal text-[#171717] hover:bg-[#F4F4F5]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Palette className="h-4 w-4 stroke-[1.5] text-[#737373]" />
                    UI Kit
                  </span>
                  {activeView === 'uikit' ? (
                    <Badge tone="brand">Active</Badge>
                  ) : null}
                </button>

                <div className="my-1.5" />

                <div className="px-4 py-1.5 text-xs font-medium text-[#737373]">
                  Configuration
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('settings');
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-sm font-normal text-[#171717] hover:bg-[#F4F4F5]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 stroke-[1.5] text-[#737373]" />
                    Environment (.env)
                  </span>
                  {needsEnvDot ? (
                    <Badge tone="warning">Setup</Badge>
                  ) : activeView === 'settings' ? (
                    <Badge tone="brand">Active</Badge>
                  ) : null}
                </button>

                <div className="my-1.5" />

                <div className="px-4 py-1.5 text-xs font-medium text-[#737373]">
                  Controls
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('office');
                    setTourActive(true);
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-normal text-[#171717] hover:bg-[#F4F4F5]"
                >
                  <Compass className="h-4 w-4 stroke-[1.5] text-[#737373]" />
                  Guided Tour
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeView !== 'office' && activeView !== 'operations') {
                      setActiveView('operations');
                    }
                    void simulateApproval();
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-normal text-[#171717] hover:bg-[#F4F4F5]"
                >
                  <Plus className="h-4 w-4 stroke-[1.5] text-[#737373]" />
                  Simulate HITL Action
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleAutoRefresh();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs font-normal text-[#171717] hover:bg-[#F4F4F5]"
                >
                  <span>Auto-Poll (5s)</span>
                  <Badge tone={autoRefresh ? 'success' : 'neutral'}>
                    {autoRefresh ? 'On' : 'Off'}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void fetchDashboard();
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs font-normal text-[#171717] hover:bg-[#F4F4F5]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <RefreshCw className="h-4 w-4 stroke-[1.5] text-[#737373]" />
                    Refresh SQLite
                  </span>
                </button>
                {onOpenShortcuts ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenShortcuts();
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs font-normal text-[#171717] hover:bg-[#F4F4F5]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Keyboard className="h-4 w-4 stroke-[1.5] text-[#737373]" />
                      Keyboard Shortcuts
                    </span>
                    <kbd className="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#737373]">
                      ?
                    </kbd>
                  </button>
                ) : null}

                <div className="mt-1.5 flex items-center justify-between bg-[#F4F4F5] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Badge tone={error ? 'danger' : 'success'} dot>
                      {error ? 'API Offline' : 'SQLite Live'}
                    </Badge>
                    {syncedLabel ? (
                      <span className="font-mono text-[10px] text-[#737373] tabular-nums">
                        {syncedLabel}
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenCommandPalette();
                    }}
                    className="cursor-pointer font-mono text-[11px] font-medium text-[#737373] hover:text-[#171717]"
                  >
                    Ctrl+K
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
