import { Badge } from '@virtual-office/ui-kit';
import {
  Compass,
  Keyboard,
  Menu,
  Moon,
  PanelLeft,
  PanelRight,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useHqStore } from '../store/hqStore.js';

export function HeaderBar({
  onOpenCommandPalette,
  onOpenShortcuts,
}: {
  onOpenCommandPalette: () => void;
  onOpenShortcuts?: () => void;
}) {
  const realAgents = useHqStore((s) => s.realAgents);
  const autoRefresh = useHqStore((s) => s.autoRefresh);
  const toggleAutoRefresh = useHqStore((s) => s.toggleAutoRefresh);
  const soundAlertsEnabled = useHqStore((s) => s.soundAlertsEnabled);
  const toggleSoundAlerts = useHqStore((s) => s.toggleSoundAlerts);
  const fetchRealAgents = useHqStore((s) => s.fetchRealAgents);
  const fetchGitStatuses = useHqStore((s) => s.fetchGitStatuses);
  const focusNextAttentionAgent = useHqStore((s) => s.focusNextAttentionAgent);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
  const lastSyncedAt = useHqStore((s) => s.lastSyncedAt);
  const error = useHqStore((s) => s.error);
  const activeView = useHqStore((s) => s.activeView);
  const setActiveView = useHqStore((s) => s.setActiveView);
  const envState = useHqStore((s) => s.envState);
  const setTourActive = useHqStore((s) => s.setTourActive);
  const deckSidebarOpen = useHqStore((s) => s.deckSidebarOpen);
  const toggleDeckSidebar = useHqStore((s) => s.toggleDeckSidebar);
  const chatDrawerOpen = useHqStore((s) => s.chatDrawerOpen);
  const toggleChatDrawer = useHqStore((s) => s.toggleChatDrawer);

  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
      ? 'light'
      : 'dark',
  );
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (current === 'dark' || current === 'light') setTheme(current);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem('virtual-helpers-theme', next);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const workingAgents = realAgents.filter((a) => a.status === 'working');
  const attentionAgents = realAgents.filter((a) => a.status === 'input' || a.status === 'alert');
  const idleAgents = realAgents.filter((a) => a.status === 'idle' || a.status === 'setup');

  const syncedLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;
  const needsEnvDot = Boolean(envState && !envState.exists);

  return (
    <header id="vh-top-nav" className="vo-header-glass sticky top-0 z-30 h-14">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-5">
        {/* Left: Sessions Toggle + Wordmark */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleDeckSidebar}
            aria-label={deckSidebarOpen ? 'Hide sessions sidebar' : 'Show sessions sidebar'}
            aria-pressed={deckSidebarOpen}
            title="Toggle sessions sidebar (Ctrl+B)"
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
              deckSidebarOpen
                ? 'vo-hud-active'
                : 'vo-control text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]'
            }`}
          >
            <PanelLeft className="h-4 w-4 stroke-[1.75]" />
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
            <span className="vo-display text-base font-bold tracking-wide text-[var(--vo-ink)]">
              Virtual Helpers
            </span>
          </button>
        </div>

        {/* Center: Live Squad Telemetry Pill (Office) OR Back to Office (Settings) */}
        {activeView === 'office' ? (
          <div className="hidden items-center overflow-hidden rounded-lg border border-[var(--vo-border)] bg-[var(--vo-surface-inset)] p-1 sm:inline-flex">
            <button
              type="button"
              onClick={() => {
                if (workingAgents[0]) void openAgentChat(workingAgents[0].id);
              }}
              disabled={workingAgents.length === 0}
              title="Jump to a working champion"
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-s-md px-3 text-[11px] font-semibold tracking-wider text-[var(--vo-success)] uppercase transition hover:bg-[var(--vo-control-hover)] disabled:cursor-default disabled:opacity-60"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full bg-[var(--vo-success)] ${
                  workingAgents.length > 0 ? 'animate-pulse' : ''
                }`}
              />
              <span>Working</span>
              <span className="font-mono text-[var(--vo-ink)] tabular-nums">
                {workingAgents.length}
              </span>
            </button>
            <span className="h-4 w-px bg-[var(--vo-border)]" />
            <button
              type="button"
              onClick={focusNextAttentionAgent}
              disabled={attentionAgents.length === 0}
              title="Jump to next session needing input or fixing error (Alt+N)"
              className={`inline-flex h-7 cursor-pointer items-center gap-1.5 px-3 text-[11px] font-semibold tracking-wider uppercase transition hover:bg-[var(--vo-control-hover)] disabled:cursor-default disabled:opacity-60 ${
                attentionAgents.length > 0
                  ? 'text-[var(--vo-warning)]'
                  : 'text-[var(--vo-ink-muted)]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  attentionAgents.length > 0
                    ? 'animate-pulse bg-[var(--vo-warning)]'
                    : 'bg-[var(--vo-ink-faint)]'
                }`}
              />
              <span>Needs Input</span>
              <span className="font-mono text-[var(--vo-ink)] tabular-nums">
                {attentionAgents.length}
              </span>
            </button>
            <span className="h-4 w-px bg-[var(--vo-border)]" />
            <span className="inline-flex h-7 items-center gap-1.5 rounded-e-md px-3 text-[11px] font-semibold tracking-wider text-[var(--vo-ink-muted)] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4156f6]" />
              <span>Idle</span>
              <span className="font-mono text-[var(--vo-ink)] tabular-nums">
                {idleAgents.length}
              </span>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActiveView('office')}
            className="vo-control cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[var(--vo-ink)] uppercase transition hover:bg-[var(--vo-control-hover)]"
          >
            Back to Office
          </button>
        )}

        {/* Right: Quick Developer Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="vo-control hidden h-8 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-medium text-[var(--vo-ink-secondary)] transition hover:text-[var(--vo-ink)] md:inline-flex"
          >
            <Search className="h-3.5 w-3.5 stroke-[1.75] text-[var(--vo-brand)]" />
            <span>Search</span>
            <kbd className="rounded bg-[var(--vo-surface-inset)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--vo-ink-muted)]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setActiveView(activeView === 'settings' ? 'office' : 'settings')}
            aria-label={activeView === 'settings' ? 'Back to Office' : 'Open Environment Settings'}
            title={activeView === 'settings' ? 'Back to Office' : 'Environment (.env) Settings'}
            className={`relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
              activeView === 'settings'
                ? 'vo-hud-active'
                : 'vo-control text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 stroke-[1.75]" />
            {needsEnvDot ? (
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--vo-warning)]" />
            ) : null}
          </button>

          <button
            type="button"
            onClick={toggleSoundAlerts}
            aria-label={soundAlertsEnabled ? 'Mute completion chimes' : 'Enable completion chimes'}
            title={soundAlertsEnabled ? 'Mute chime alerts' : 'Enable chime alerts'}
            className={`vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition ${
              soundAlertsEnabled
                ? 'text-[var(--vo-brand)]'
                : 'text-[var(--vo-ink-faint)] hover:text-[var(--vo-ink)]'
            }`}
          >
            {soundAlertsEnabled ? (
              <Volume2 className="h-4 w-4 stroke-[1.75]" />
            ) : (
              <VolumeX className="h-4 w-4 stroke-[1.75]" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="vo-control inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--vo-ink-muted)] transition hover:text-[var(--vo-ink)]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 stroke-[1.75]" />
            ) : (
              <Moon className="h-4 w-4 stroke-[1.75]" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleChatDrawer}
            aria-label={chatDrawerOpen ? 'Hide agent chat sidebar' : 'Show agent chat sidebar'}
            aria-pressed={chatDrawerOpen}
            title="Toggle agent chat sidebar (Ctrl+J)"
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
              chatDrawerOpen
                ? 'vo-hud-active'
                : 'vo-control text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]'
            }`}
          >
            <PanelRight className="h-4 w-4 stroke-[1.75]" />
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Open Studio Menu"
              className="vo-control inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-[var(--vo-ink-secondary)] transition hover:text-[var(--vo-ink)]"
            >
              <Menu className="h-4 w-4 stroke-[1.75] text-[var(--vo-ink-muted)]" />
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  error
                    ? 'bg-[var(--vo-danger)]'
                    : needsEnvDot
                      ? 'bg-[var(--vo-warning)]'
                      : 'bg-[var(--vo-success)]'
                }`}
              />
            </button>

            {menuOpen ? (
              <div className="vo-shadow-float absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] py-2 text-[var(--vo-ink)]">
                <div className="px-4 py-1.5 text-[11px] font-semibold tracking-wider text-[var(--vo-ink-faint)] uppercase">
                  Configuration
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('settings');
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-sm text-[var(--vo-ink)] hover:bg-[var(--vo-control-hover)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 stroke-[1.5] text-[var(--vo-brand)]" />
                    Environment (.env)
                  </span>
                  {needsEnvDot ? (
                    <Badge tone="warning">Setup</Badge>
                  ) : activeView === 'settings' ? (
                    <Badge tone="brand">Active</Badge>
                  ) : null}
                </button>

                <div className="my-1.5 border-t border-[var(--vo-border)]" />

                <div className="px-4 py-1.5 text-[11px] font-semibold tracking-wider text-[var(--vo-ink-faint)] uppercase">
                  Controls
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('office');
                    setTourActive(true);
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs text-[var(--vo-ink)] hover:bg-[var(--vo-control-hover)]"
                >
                  <Compass className="h-4 w-4 stroke-[1.5] text-[var(--vo-ink-muted)]" />
                  Guided Tour
                </button>
                <button
                  type="button"
                  onClick={toggleAutoRefresh}
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs text-[var(--vo-ink)] hover:bg-[var(--vo-control-hover)]"
                >
                  <span>Auto-Poll (5s)</span>
                  <Badge tone={autoRefresh ? 'success' : 'neutral'}>
                    {autoRefresh ? 'On' : 'Off'}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void fetchRealAgents();
                    void fetchGitStatuses();
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs text-[var(--vo-ink)] hover:bg-[var(--vo-control-hover)]"
                >
                  <RefreshCw className="h-4 w-4 stroke-[1.5] text-[var(--vo-ink-muted)]" />
                  Refresh Sessions &amp; Git
                </button>
                {onOpenShortcuts ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenShortcuts();
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-xs text-[var(--vo-ink)] hover:bg-[var(--vo-control-hover)]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Keyboard className="h-4 w-4 stroke-[1.5] text-[var(--vo-ink-muted)]" />
                      Keyboard Shortcuts
                    </span>
                    <kbd className="rounded bg-[var(--vo-surface-inset)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--vo-brand)]">
                      ?
                    </kbd>
                  </button>
                ) : null}

                <div className="mt-1.5 flex items-center justify-between bg-[var(--vo-surface-inset)] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Badge tone={error ? 'danger' : 'success'} dot>
                      {error ? 'Offline' : 'Live'}
                    </Badge>
                    {syncedLabel ? (
                      <span className="font-mono text-[10px] text-[var(--vo-ink-muted)] tabular-nums">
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
                    className="cursor-pointer font-mono text-[11px] font-medium text-[var(--vo-brand)] hover:text-[var(--vo-ink)]"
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
