import { StatusBanner } from '@virtual-office/ui-kit';
import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import {
  Component,
  type ErrorInfo,
  type ReactNode,
  Suspense,
  lazy,
  useEffect,
  useState,
} from 'react';
import { AgentChatSidebar } from './components/AgentChatSidebar.js';
import { AgentDeckSidebar } from './components/AgentDeckSidebar.js';
import { CommandPalette } from './components/CommandPalette.js';
import { HeaderBar } from './components/HeaderBar.js';
import { ToastStack } from './components/ToastStack.js';
import { type HqView, useHqStore } from './store/hqStore.js';

const SummonersRiftCanvas = lazy(() =>
  import('./features/office/SummonersRiftCanvas.js').then((m) => ({
    default: m.SummonersRiftCanvas,
  })),
);
const EnvSettingsView = lazy(() =>
  import('./features/settings/EnvSettingsView.js').then((m) => ({
    default: m.EnvSettingsView,
  })),
);

function ViewFallback({ fullPage = false }: { fullPage?: boolean }) {
  return (
    <div
      className={
        fullPage
          ? 'flex h-full w-full items-center justify-center bg-[var(--vo-bg)]'
          : 'flex items-center justify-center py-20'
      }
    >
      <div className="vo-shadow-pill inline-flex items-center gap-2 rounded-lg border border-[var(--vo-border)] bg-[var(--vo-surface)] px-4 py-2 text-xs font-medium text-[var(--vo-ink)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--vo-brand)]" />
        Loading workspace
      </div>
    </div>
  );
}

class ViewErrorBoundary extends Component<
  { viewKey: string; children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ViewErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: { viewKey: string }) {
    if (prevProps.viewKey !== this.props.viewKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="vo-shadow-float mx-auto my-12 max-w-lg rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--vo-danger-soft)] text-[var(--vo-danger)]">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="vo-display text-base font-bold text-[var(--vo-ink)]">
                Unable to render view
              </h2>
              <p className="break-words text-sm text-[var(--vo-ink-secondary)]">
                {this.state.error.message || 'An unexpected runtime error occurred.'}
              </p>
              <button
                type="button"
                onClick={() => this.setState({ error: null })}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#4156f6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#6172f5]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry view
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const activeView = useHqStore((s) => s.activeView);
  const autoRefresh = useHqStore((s) => s.autoRefresh);
  const realAgents = useHqStore((s) => s.realAgents);
  const chatDrawerOpen = useHqStore((s) => s.chatDrawerOpen);
  const fetchEnv = useHqStore((s) => s.fetchEnv);
  const fetchRealAgents = useHqStore((s) => s.fetchRealAgents);
  const fetchGitStatuses = useHqStore((s) => s.fetchGitStatuses);
  const focusNextAttentionAgent = useHqStore((s) => s.focusNextAttentionAgent);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
  const triggerTranscriptSearch = useHqStore((s) => s.triggerTranscriptSearch);
  const setActiveView = useHqStore((s) => s.setActiveView);
  const toggleDeckSidebar = useHqStore((s) => s.toggleDeckSidebar);
  const toggleChatDrawer = useHqStore((s) => s.toggleChatDrawer);
  const error = useHqStore((s) => s.error);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('virtual-helpers-theme');
    const initial = saved === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = initial;
  }, []);

  useEffect(() => {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (viewParam === 'office' || viewParam === 'settings') {
      setActiveView(viewParam as HqView);
    }
  }, [setActiveView]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('view') !== activeView) {
      url.searchParams.set('view', activeView);
      window.history.replaceState(null, '', url.toString());
    }
  }, [activeView]);

  useEffect(() => {
    void fetchRealAgents();
    void fetchGitStatuses();
    void fetchEnv();
  }, [fetchRealAgents, fetchGitStatuses, fetchEnv]);

  useEffect(() => {
    if (!autoRefresh) return;
    const agentTimer = setInterval(() => {
      void fetchRealAgents();
    }, 5000);
    const gitTimer = setInterval(() => {
      void fetchGitStatuses();
    }, 15000);
    return () => {
      clearInterval(agentTimer);
      clearInterval(gitTimer);
    };
  }, [autoRefresh, fetchRealAgents, fetchGitStatuses]);

  useEffect(() => {
    const attn = realAgents.filter((a) => a.status === 'input' || a.status === 'alert').length;
    const working = realAgents.filter((a) => a.status === 'working').length;
    if (attn > 0) {
      document.title = `(${attn}!) Virtual Helpers`;
    } else if (working > 0) {
      document.title = `(${working}⚡) Virtual Helpers`;
    } else {
      document.title = 'Virtual Helpers';
    }
  }, [realAgents]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (e.key === '?' && !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && shortcutsOpen) {
        setShortcutsOpen(false);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        focusNextAttentionAgent();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        const targetAgent = realAgents[idx];
        if (targetAgent) {
          e.preventDefault();
          void openAgentChat(targetAgent.id);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f') {
        if (chatDrawerOpen) {
          e.preventDefault();
          triggerTranscriptSearch();
        }
        return;
      }
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (isEditable) return;
      if (key === 'b') {
        e.preventDefault();
        toggleDeckSidebar();
      } else if (key === 'j') {
        e.preventDefault();
        toggleChatDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    chatDrawerOpen,
    focusNextAttentionAgent,
    openAgentChat,
    realAgents,
    shortcutsOpen,
    toggleChatDrawer,
    toggleDeckSidebar,
    triggerTranscriptSearch,
  ]);

  return (
    <div className="vo-borderless flex h-screen flex-col overflow-hidden bg-[var(--vo-bg,#0b1b32)] text-[var(--vo-ink,#f9fafb)]">
      <HeaderBar
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <ToastStack />

      {shortcutsOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071122]/65 px-4 backdrop-blur-sm"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard Shortcuts"
            className="vo-shadow-float w-full max-w-md rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-5 text-[var(--vo-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="vo-display text-base font-bold text-[var(--vo-ink)]">
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="vo-control cursor-pointer rounded-md px-2 py-1 text-xs text-[var(--vo-ink-muted)] hover:text-[var(--vo-ink)]"
              >
                Esc
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ['Ctrl + K', 'Open Command Palette (sessions, VS Code, actions)'],
                ['Alt + N', 'Jump to next session needing attention'],
                ['Alt + 1–9', 'Jump directly to live session #1–#9'],
                ['Ctrl + B', 'Toggle Sessions sidebar'],
                ['Ctrl + J', 'Toggle Agent Chat terminal'],
                ['Ctrl + Shift + F', 'Search active session transcript'],
                ['?', 'Toggle this shortcuts modal'],
              ].map(([keys, desc]) => (
                <div
                  key={keys}
                  className="flex items-center justify-between gap-3 rounded-lg bg-[var(--vo-surface-inset)] px-3 py-2"
                >
                  <span className="text-[var(--vo-ink-secondary)]">{desc}</span>
                  <kbd className="shrink-0 rounded bg-[var(--vo-brand-soft)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--vo-brand)]">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <AgentDeckSidebar />

        <div className="min-w-0 flex-1 overflow-y-auto">
          {activeView === 'office' ? (
            <div className="relative h-full">
              {error ? (
                <div className="absolute top-16 left-1/2 z-20 -translate-x-1/2">
                  <StatusBanner tone="danger">
                    {error}: Ensure <code>pnpm dev:hq-api</code> is running.
                  </StatusBanner>
                </div>
              ) : null}
              <ViewErrorBoundary viewKey={activeView}>
                <Suspense fallback={<ViewFallback fullPage />}>
                  <SummonersRiftCanvas />
                </Suspense>
              </ViewErrorBoundary>
            </div>
          ) : (
            <main className="mx-auto max-w-[1440px] space-y-6 px-6 py-8">
              <ViewErrorBoundary viewKey={activeView}>
                <Suspense fallback={<ViewFallback />}>
                  <EnvSettingsView />
                </Suspense>
              </ViewErrorBoundary>
            </main>
          )}
        </div>

        <AgentChatSidebar />
      </div>
    </div>
  );
}
