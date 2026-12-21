import { type HqView, useHqStore } from './store/hqStore.js';
import { StatusBanner } from '@virtual-office/ui-kit';
import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import {
  Component,
  type ErrorInfo,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useState,
} from 'react';
import { AgentChatSidebar } from './components/AgentChatSidebar.js';
import { AgentDeckSidebar } from './components/AgentDeckSidebar.js';
import { CommandPalette } from './components/CommandPalette.js';
import { HeaderBar } from './components/HeaderBar.js';
import { ToastStack } from './components/ToastStack.js';

const StardewVillageCanvas = lazy(() =>
  import('./features/office/StardewVillageCanvas.js').then((m) => ({
    default: m.StardewVillageCanvas,
  })),
);
const KnowledgeHubView = lazy(() =>
  import('./features/knowledge/KnowledgeHubView.js').then((m) => ({
    default: m.KnowledgeHubView,
  })),
);
const ArchitectureView = lazy(() =>
  import('./features/architecture/ArchitectureView.js').then((m) => ({
    default: m.ArchitectureView,
  })),
);
const ControlRoomView = lazy(() =>
  import('./features/control-room/ControlRoomView.js').then((m) => ({
    default: m.ControlRoomView,
  })),
);
const MailView = lazy(() =>
  import('./features/control-room/MailView.js').then((m) => ({
    default: m.MailView,
  })),
);
const SourcesHubView = lazy(() =>
  import('./features/control-room/SourcesHubView.js').then((m) => ({
    default: m.SourcesHubView,
  })),
);
const EnvSettingsView = lazy(() =>
  import('./features/settings/EnvSettingsView.js').then((m) => ({
    default: m.EnvSettingsView,
  })),
);
const UiKitGalleryView = lazy(() =>
  import('./features/settings/UiKitGalleryView.js').then((m) => ({
    default: m.UiKitGalleryView,
  })),
);

function MfeLoadingFallback({ fullPage = false }: { fullPage?: boolean }) {
  return (
    <div
      className={
        fullPage
          ? 'flex h-[calc(100vh-56px)] w-full items-center justify-center bg-[var(--vo-bg,#FAFAFA)]'
          : 'flex items-center justify-center py-20'
      }
    >
      <div className="vo-shadow-pill inline-flex items-center gap-2 rounded-lg bg-[var(--vo-surface,#ffffff)] px-4 py-2 text-xs font-medium text-[var(--vo-ink,#171717)]">
        <Loader2 className="h-4 w-4 animate-spin text-[#737373]" />
        Loading workspace
      </div>
    </div>
  );
}

interface MfeErrorBoundaryProps {
  viewKey: string;
  children: ReactNode;
}

interface MfeErrorBoundaryState {
  error: Error | null;
}

class MfeErrorBoundary extends Component<
  MfeErrorBoundaryProps,
  MfeErrorBoundaryState
> {
  state: MfeErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): MfeErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MfeErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: MfeErrorBoundaryProps) {
    if (prevProps.viewKey !== this.props.viewKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="vo-shadow-float mx-auto my-12 max-w-lg rounded-2xl bg-white p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF0F3] text-[#C13515]">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-base font-bold text-[#222222]">
                Unable to render this view
              </h2>
              <p className="break-words text-sm text-[#6A6A6A]">
                {this.state.error.message || 'An unexpected runtime error occurred.'}
              </p>
              <button
                type="button"
                onClick={() => this.setState({ error: null })}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#222222] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#3A3A3A]"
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
  const fetchDashboard = useHqStore((s) => s.fetchDashboard);
  const fetchEnv = useHqStore((s) => s.fetchEnv);
  const fetchKnowledge = useHqStore((s) => s.fetchKnowledge);
  const fetchKnowledgeHubBrief = useHqStore((s) => s.fetchKnowledgeHubBrief);
  const fetchOmniRouteStatus = useHqStore((s) => s.fetchOmniRouteStatus);
  const fetchRealAgents = useHqStore((s) => s.fetchRealAgents);
  const fetchSources = useHqStore((s) => s.fetchSources);
  const setActiveView = useHqStore((s) => s.setActiveView);
  const toggleDeckSidebar = useHqStore((s) => s.toggleDeckSidebar);
  const toggleChatDrawer = useHqStore((s) => s.toggleChatDrawer);
  const error = useHqStore((s) => s.error);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('virtual-helpers-theme');
    const initial = saved === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = initial;
  }, []);

  useEffect(() => {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    const validViews: HqView[] = [
      'office',
      'mail',
      'sources',
      'operations',
      'knowledge',
      'architecture',
      'settings',
      'uikit',
    ];
    if (viewParam && validViews.includes(viewParam as HqView)) {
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
    void fetchDashboard();
    void fetchEnv();
    void fetchKnowledge();
    void fetchKnowledgeHubBrief();
    void fetchOmniRouteStatus();
    void fetchRealAgents();
    void fetchSources();
  }, [
    fetchDashboard,
    fetchEnv,
    fetchKnowledge,
    fetchKnowledgeHubBrief,
    fetchOmniRouteStatus,
    fetchRealAgents,
    fetchSources,
  ]);

  useEffect(() => {
    if (!autoRefresh) {
      return;
    }
    const timer = setInterval(() => {
      void fetchDashboard();
      void fetchRealAgents();
    }, 5000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchDashboard, fetchRealAgents]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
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
      } else if (key >= '1' && key <= '5') {
        e.preventDefault();
        const views: HqView[] = ['office', 'mail', 'sources', 'operations', 'knowledge'];
        const nextView = views[Number(key) - 1];
        if (nextView) setActiveView(nextView);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveView, shortcutsOpen, toggleChatDrawer, toggleDeckSidebar]);

  return (
    <div className="vo-borderless flex h-screen flex-col overflow-hidden bg-[var(--vo-bg,#FAFAFA)] text-[var(--vo-ink,#171717)]">
      <HeaderBar
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
      <ToastStack />
      {shortcutsOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4 backdrop-blur-xs"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="vo-shadow-float w-full max-w-md rounded-2xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="vo-display text-base font-bold text-[#171717]">
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="vo-control cursor-pointer rounded-md px-2 py-1 text-xs text-[#737373]"
              >
                Esc
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ['Ctrl + K', 'Open Command Palette (views, sessions, approvals)'],
                ['Ctrl + 1..5', 'Jump to Office, Mail, Sources, Operations, Knowledge'],
                ['Ctrl + B', 'Toggle Sessions sidebar'],
                ['Ctrl + J', 'Toggle Agent Chat terminal'],
                ['j / k', 'Next / Previous approval in Operations'],
                ['?', 'Toggle this shortcuts modal'],
              ].map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between gap-3 rounded-lg bg-[#F4F4F5] px-3 py-2">
                  <span className="text-[#525252]">{desc}</span>
                  <kbd className="shrink-0 rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#171717]">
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
                <div className="absolute top-3 left-1/2 z-20 -translate-x-1/2">
                  <StatusBanner tone="danger">
                    {error}: Ensure <code>pnpm dev:hq-api</code> is running.
                  </StatusBanner>
                </div>
              ) : null}
              <MfeErrorBoundary viewKey={activeView}>
                <Suspense fallback={<MfeLoadingFallback fullPage />}>
                  <StardewVillageCanvas />
                </Suspense>
              </MfeErrorBoundary>
            </div>
          ) : (
            <main className="mx-auto max-w-[1440px] space-y-8 px-6 py-8">
              {error ? (
                <StatusBanner tone="danger">
                  {error}: Ensure the local HQ API server is running (
                  <code>pnpm dev:hq-api</code>).
                </StatusBanner>
              ) : null}

              <MfeErrorBoundary viewKey={activeView}>
                <Suspense fallback={<MfeLoadingFallback />}>
                  {activeView === 'mail' ? (
                    <MailView />
                  ) : activeView === 'sources' ? (
                    <SourcesHubView />
                  ) : activeView === 'knowledge' ? (
                    <KnowledgeHubView />
                  ) : activeView === 'architecture' ? (
                    <ArchitectureView />
                  ) : activeView === 'settings' ? (
                    <EnvSettingsView />
                  ) : activeView === 'uikit' ? (
                    <UiKitGalleryView />
                  ) : (
                    <ControlRoomView />
                  )}
                </Suspense>
              </MfeErrorBoundary>
            </main>
          )}
        </div>

        <AgentChatSidebar />
      </div>
    </div>
  );
}
