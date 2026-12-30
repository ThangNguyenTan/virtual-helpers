import { Badge } from '@virtual-office/ui-kit';
import {
  AlertCircle,
  Bot,
  Code2,
  Map as MapIcon,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useHqStore } from '../store/hqStore.js';

interface PaletteItem {
  id: string;
  group: 'Quick Actions' | 'Live Sessions' | 'Open in VS Code';
  label: string;
  hint: string;
  shortcut?: string;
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
  const realAgents = useHqStore((s) => s.realAgents);
  const gitStatuses = useHqStore((s) => s.gitStatuses);
  const soundAlertsEnabled = useHqStore((s) => s.soundAlertsEnabled);
  const autoRefresh = useHqStore((s) => s.autoRefresh);
  const setActiveView = useHqStore((s) => s.setActiveView);
  const openAgentChat = useHqStore((s) => s.openAgentChat);
  const openWorkspaceTool = useHqStore((s) => s.openWorkspaceTool);
  const focusNextAttentionAgent = useHqStore((s) => s.focusNextAttentionAgent);
  const toggleSoundAlerts = useHqStore((s) => s.toggleSoundAlerts);
  const toggleAutoRefresh = useHqStore((s) => s.toggleAutoRefresh);
  const fetchRealAgents = useHqStore((s) => s.fetchRealAgents);
  const fetchGitStatuses = useHqStore((s) => s.fetchGitStatuses);
  const pushToast = useHqStore((s) => s.pushToast);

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
    const actions: PaletteItem[] = [
      {
        id: 'act-next-attn',
        group: 'Quick Actions',
        label: 'Jump to Next Session Needing Attention',
        hint: 'Focuses Input → Alert → Working champions',
        shortcut: 'Alt+N',
        icon: <AlertCircle className="h-4 w-4 text-[#e9c84e]" />,
        run: () => focusNextAttentionAgent(),
      },
      {
        id: 'act-office',
        group: 'Quick Actions',
        label: "Summoner's Rift 3D",
        hint: "Return to 3D Summoner's Rift & live sessions",
        icon: <MapIcon className="h-4 w-4 text-[#0ac8b9]" />,
        run: () => setActiveView('office'),
      },
      {
        id: 'act-refresh',
        group: 'Quick Actions',
        label: 'Refresh Sessions & Git Status',
        hint: 'Re-scan AGY/OpenCode sessions and repo branches',
        icon: <RefreshCw className="h-4 w-4 text-[#a9bddb]" />,
        run: () => {
          void fetchRealAgents();
          void fetchGitStatuses();
          pushToast('Refreshing sessions & git status', 'info');
        },
      },
      {
        id: 'act-sound',
        group: 'Quick Actions',
        label: soundAlertsEnabled ? 'Mute Chime Alerts' : 'Enable Chime Alerts',
        hint: 'Play subtle chime when a session finishes or asks input',
        icon: soundAlertsEnabled ? (
          <VolumeX className="h-4 w-4 text-[#a9bddb]" />
        ) : (
          <Volume2 className="h-4 w-4 text-[#67e97b]" />
        ),
        run: () => toggleSoundAlerts(),
      },
      {
        id: 'act-poll',
        group: 'Quick Actions',
        label: `Turn Auto-Poll ${autoRefresh ? 'Off' : 'On'}`,
        hint: '5s background session & 15s git sync',
        icon: <RefreshCw className="h-4 w-4 text-[#a9bddb]" />,
        run: () => toggleAutoRefresh(),
      },
      {
        id: 'act-env',
        group: 'Quick Actions',
        label: 'Environment (.env)',
        hint: 'Edit ports, keys, and local paths',
        icon: <SlidersHorizontal className="h-4 w-4 text-[#56eaff]" />,
        run: () => setActiveView('settings'),
      },
    ];

    const sessionItems: PaletteItem[] = realAgents.map((a) => {
      const gs = a.workspaceDir ? gitStatuses[a.workspaceDir] : undefined;
      const gitHint = gs
        ? `${gs.branch}${gs.dirtyCount > 0 ? ` (${gs.dirtyCount} dirty)` : ''}`
        : a.zone;
      return {
        id: `sess-${a.id}`,
        group: 'Live Sessions',
        label: a.name,
        hint: `${a.status} · ${gitHint} · ${a.currentTicket}`,
        icon: <Bot className="h-4 w-4 text-[#56eaff]" />,
        run: () => void openAgentChat(a.id),
      };
    });

    const uniqueDirs = Array.from(
      new Set(realAgents.map((a) => a.workspaceDir?.trim()).filter((d): d is string => Boolean(d))),
    );
    const vscodeItems: PaletteItem[] = uniqueDirs.map((dir) => {
      const leaf = dir.split(/[\\/]/).filter(Boolean).pop() ?? dir;
      const gs = gitStatuses[dir];
      return {
        id: `code-${dir}`,
        group: 'Open in VS Code',
        label: `Open ${leaf} in VS Code`,
        hint: gs ? `${gs.branch} · ${dir}` : dir,
        icon: <Code2 className="h-4 w-4 text-[#67e97b]" />,
        run: () => void openWorkspaceTool(dir, 'vscode'),
      };
    });

    const all = [...actions, ...sessionItems, ...vscodeItems];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((item) =>
      `${item.label} ${item.hint} ${item.group}`.toLowerCase().includes(q),
    );
  }, [
    realAgents,
    gitStatuses,
    soundAlertsEnabled,
    autoRefresh,
    query,
    focusNextAttentionAgent,
    setActiveView,
    fetchRealAgents,
    fetchGitStatuses,
    toggleSoundAlerts,
    toggleAutoRefresh,
    openAgentChat,
    openWorkspaceTool,
    pushToast,
  ]);

  if (!open) return null;

  const execute = (item: PaletteItem | undefined) => {
    if (!item) return;
    item.run();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#071122]/65 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        className="vo-shadow-float w-full max-w-xl overflow-hidden rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] text-[var(--vo-ink)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--vo-border)] bg-[var(--vo-surface-inset)] px-4 py-3.5">
          <Search className="h-4 w-4 stroke-[1.75] text-[var(--vo-brand)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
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
            placeholder="Jump to session, VS Code repo, or action..."
            className="w-full bg-transparent text-sm text-[var(--vo-ink)] placeholder-[var(--vo-ink-faint)] focus:outline-none"
          />
          <kbd className="rounded bg-[var(--vo-control-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--vo-ink-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--vo-ink-muted)]">
              No matching sessions or actions.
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
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                    selected ? 'vo-hud-active' : 'hover:bg-[var(--vo-control-hover)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--vo-surface-inset)]">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-medium ${selected ? 'text-white' : 'text-[var(--vo-ink)]'}`}
                      >
                        {item.label}
                      </p>
                      <p
                        className={`truncate text-xs ${selected ? 'text-white/80' : 'text-[var(--vo-ink-muted)]'}`}
                      >
                        {item.hint}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.shortcut ? (
                      <kbd
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-[var(--vo-surface-inset)] text-[var(--vo-brand)]'
                        }`}
                      >
                        {item.shortcut}
                      </kbd>
                    ) : null}
                    <Badge
                      tone="neutral"
                      className={selected ? 'bg-white/20 text-white' : undefined}
                    >
                      {item.group}
                    </Badge>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
