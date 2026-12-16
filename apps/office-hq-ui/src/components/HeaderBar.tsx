import { type HqView, useHqStore } from '@virtual-office/hq-state';
import { Badge, PillBar } from '@virtual-office/ui-kit';
import {
  Menu,
  Moon,
  Network,
  Palette,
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
}: {
  onOpenCommandPalette: () => void;
}) {
  const {
    snapshot,
    autoRefresh,
    toggleAutoRefresh,
    fetchDashboard,
    simulateApproval,
    lastSyncedAt,
    error,
    activeView,
    setActiveView,
    envState,
    khConnected,
    khBrief,
    setTourActive,
  } = useHqStore();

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

  const menuActiveLabel = MENU_VIEW_LABELS[activeView];
  const needsEnvDot = Boolean(envState && !envState.exists);

  return (
    <header id="vh-top-nav" className="vo-header-glass sticky top-0 z-30">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-3">
        {/* Left: Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('office')}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0075DE] text-[12px] font-bold tracking-tight text-white">
            VH
          </span>
          <div className="hidden sm:block">
            <span className="vo-display block text-[16px] font-bold tracking-tight text-[#191919]">
              virtual office
            </span>
            <span className="block text-[11px] font-medium text-[#615D59]">
              {menuActiveLabel ? `${menuActiveLabel} · ` : 'HQ Studio'}
              {lastSyncedAt
                ? ` ${new Date(lastSyncedAt).toLocaleTimeString()}`
                : ''}
            </span>
          </div>
        </button>

        {/* Center: Compact 3-Item Airbnb PillBar */}
        <PillBar
          activeId={activePill}
          onChange={(id) => setActiveView(id as HqView)}
          items={[
            { id: 'office', label: 'Office' },
            {
              id: 'mail',
              label: 'Mail',
              dot: unreadMailCount > 0,
            },
            { id: 'sources', label: 'Sources' },
            {
              id: 'operations',
              label: 'Operations',
              dot: Boolean(
                snapshot && snapshot.summary.pendingApprovalsCount > 0,
              ),
            },
            { id: 'knowledge', label: 'Knowledge' },
          ]}
          trailingAction={
            <button
              type="button"
              onClick={() => {
                if (activeView !== 'office' && activeView !== 'operations') {
                  setActiveView('operations');
                }
                void simulateApproval();
              }}
              title="Simulate HITL Action"
              aria-label="Simulate HITL Action"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-[#0075DE] text-white transition-colors hover:bg-[#005BAB] active:scale-[0.96]"
            >
              <Plus className="h-4 w-4" />
            </button>
          }
        />

        {/* Right: KnowledgeHub Pill + Tour + Ctrl+K + Dark Mode + Menu */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveView('knowledge')}
            className="vo-control hidden cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#191919] transition lg:inline-flex"
            title="Open Live KnowledgeHub Work Graph (:4810)"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                khConnected ? 'bg-[#1AAE39]' : 'bg-[#A39E98]'
              }`}
            />
            <span>
              KnowledgeHub
              {khConnected && khBrief ? ` · ${khBrief.clusters.length}` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveView('office');
              setTourActive(true);
            }}
            className="vo-control hidden cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#31302E] transition md:inline-flex"
          >
            ? Tour
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="vo-control hidden cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-[#6A6A6A] transition hover:text-[#191919] md:inline-flex"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Jump...</span>
            <kbd className="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#717171]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#222222] transition"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#F59E0B]" />
            ) : (
              <Moon className="h-4 w-4 text-[#475569]" />
            )}
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Open Studio Menu"
              className="vo-control inline-flex cursor-pointer items-center gap-2 rounded-lg py-1 pr-1.5 pl-2.5 transition"
            >
              <Menu className="h-4 w-4 text-[#222222]" />
              {menuActiveLabel ? (
                <span className="hidden text-xs font-semibold text-[#222222] lg:inline">
                  {menuActiveLabel}
                </span>
              ) : null}
              <span className="relative flex h-6 w-6 items-center justify-center rounded-md bg-[#222222] text-[10px] font-bold text-white">
                HQ
                <span
                  className={`absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full ${
                    error
                      ? 'bg-[#C13515]'
                      : needsEnvDot
                        ? 'bg-[#D97706]'
                        : 'bg-[#008A05]'
                  }`}
                />
              </span>
            </button>

            {menuOpen ? (
              <div className="vo-shadow-float absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl bg-white py-2">
                <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#717171]">
                  System &amp; Docs
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('architecture');
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-sm font-medium text-[#222222] hover:bg-[#F7F7F7]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Network className="h-4 w-4 text-[#008A05]" />
                    Architecture Diagram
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
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-sm font-medium text-[#222222] hover:bg-[#F7F7F7]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Palette className="h-4 w-4 text-[#D97706]" />
                    UI Kit Gallery
                  </span>
                  {activeView === 'uikit' ? (
                    <Badge tone="brand">Active</Badge>
                  ) : null}
                </button>

                <div className="my-1.5" />

                <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#717171]">
                  Configuration
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('settings');
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-sm font-medium text-[#222222] hover:bg-[#F7F7F7]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 text-[#222222]" />
                    Environment (.env)
                  </span>
                  {needsEnvDot ? (
                    <Badge tone="warning">Setup</Badge>
                  ) : activeView === 'settings' ? (
                    <Badge tone="brand">Active</Badge>
                  ) : null}
                </button>

                <div className="my-1.5" />

                <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#717171]">
                  Live Controls
                </div>
                <button
                  type="button"
                  onClick={() => {
                    toggleAutoRefresh();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#222222] hover:bg-[#F7F7F7]"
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
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs font-medium text-[#222222] hover:bg-[#F7F7F7]"
                >
                  <span className="inline-flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 text-[#6A6A6A]" />
                    Refresh SQLite Now
                  </span>
                </button>

                <div className="mt-1.5 flex items-center justify-between bg-[#F5F4F0] px-4 py-2.5">
                  <Badge tone={error ? 'danger' : 'success'} dot>
                    {error ? 'API Offline' : 'SQLite Live'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenCommandPalette();
                    }}
                    className="cursor-pointer font-mono text-[11px] font-semibold text-[#6A6A6A] hover:text-[#222222]"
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
