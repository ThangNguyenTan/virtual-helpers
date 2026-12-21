import {
  Badge,
  Button,
  CategoryTabs,
  SecretField,
  SelectField,
  StatusBanner,
  SurfaceCard,
  TextField,
} from '@virtual-office/ui-kit';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  ExternalLink,
  FolderCheck,
  Layers,
  Loader2,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useHqStore } from '../../store/hqStore.js';

function generateHexToken(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

const PORTALS = [
  { id: 'omniroute', label: 'OmniRoute' },
  { id: 'telegram-botfather', label: 'BotFather' },
  { id: 'bitbucket-tokens', label: 'Bitbucket Tokens' },
  { id: 'atlassian-tokens', label: 'Atlassian Tokens' },
  { id: 'outlook-webmail', label: 'Outlook Webmail' },
] as const;

export function EnvSettingsView() {
  const envState = useHqStore((s) => s.envState);
  const envSaving = useHqStore((s) => s.envSaving);
  const fetchEnv = useHqStore((s) => s.fetchEnv);
  const saveEnv = useHqStore((s) => s.saveEnv);
  const fetchOmniRouteStatus = useHqStore((s) => s.fetchOmniRouteStatus);
  const pushToast = useHqStore((s) => s.pushToast);

  const [draft, setDraft] = useState<Record<string, string>>({});
  const [phaseFilter, setPhaseFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [search, setSearch] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [detectBusy, setDetectBusy] = useState(false);
  const [detectChecks, setDetectChecks] = useState<
    Array<{ id: string; label: string; ok: boolean; detail: string }>
  >([]);
  const [verifyMsg, setVerifyMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [verifyBusy, setVerifyBusy] = useState<string | null>(null);
  const [tgChats, setTgChats] = useState<
    Array<{ chatId: string; userId: string | null; name: string }>
  >([]);

  useEffect(() => {
    if (!envState) void fetchEnv();
  }, [envState, fetchEnv]);

  useEffect(() => {
    if (envState) {
      setDraft({ ...envState.values });
      if (!envState.exists) setQuickOpen(true);
    }
  }, [envState]);

  const dirtyKeys = useMemo(() => {
    if (!envState) return [];
    return Object.keys(draft).filter(
      (k) => (draft[k] ?? '') !== (envState.values[k] ?? ''),
    );
  }, [draft, envState]);

  const filteredGroups = useMemo(() => {
    if (!envState) return [];
    const q = search.trim().toLowerCase();
    return envState.groups
      .filter((g) => phaseFilter === 'all' || String(g.phase) === phaseFilter)
      .map((group) => ({
        group,
        fields: envState.fields.filter((f) => {
          if (f.group !== group.id) return false;
          if (!q) return true;
          return (
            f.key.toLowerCase().includes(q) ||
            f.label.toLowerCase().includes(q) ||
            f.description.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((entry) => entry.fields.length > 0);
  }, [envState, phaseFilter, search]);

  if (!envState) {
    return (
      <SurfaceCard
        elevation="subtle"
        padding="lg"
        className="flex items-center justify-center py-16 text-sm text-[#6A6A6A]"
      >
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading environment configuration...
      </SurfaceCard>
    );
  }

  const applyAbsolutePaths = () => {
    const root = envState.workspaceRoot.replaceAll('\\', '/').replace(/\/+$/, '');
    setDraft((prev) => ({
      ...prev,
      VIRTUAL_OFFICE_DB_PATH: `${root}/data/virtual-office.db`,
      VIRTUAL_OFFICE_DATA_DIR: `${root}/data`,
      WORKTREE_BASE_DIR: `${root}/.worktrees`,
      MEDIA_INBOX_DIR: `${root}/media/inbox`,
      MEDIA_OUTPUT_DIR: `${root}/media/output`,
    }));
    setSaveFeedback(null);
    pushToast('Applied workspace-relative absolute paths to draft', 'info');
  };

  const handleSave = async () => {
    setSaveFeedback(null);
    const result = await saveEnv(draft);
    if (!result.ok) {
      setSaveFeedback({
        type: 'error',
        message: result.error ?? 'Failed to save .env file.',
      });
      return;
    }
    setSaveFeedback({
      type: 'success',
      message:
        result.updatedKeys.length > 0
          ? `Updated ${result.updatedKeys.length} variable(s): ${result.updatedKeys.join(', ')}. Restart background services to apply.`
          : 'Saved .env file (no changes).',
    });
    void fetchOmniRouteStatus();
  };

  const handleAutoDetect = async () => {
    setDetectBusy(true);
    setVerifyMsg(null);
    try {
      const res = await fetch('/api/env/auto-detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applyAndSave: false }),
      });
      const data = (await res.json()) as {
        checks?: Array<{ id: string; label: string; ok: boolean; detail: string }>;
        suggestedValues?: Record<string, string>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? 'Auto-detect failed');
      setDetectChecks(data.checks ?? []);
      if (data.suggestedValues && Object.keys(data.suggestedValues).length > 0) {
        setDraft((prev) => ({ ...prev, ...data.suggestedValues }));
        pushToast(
          `Detected ${Object.keys(data.suggestedValues).length} local setting(s)`,
          'success',
        );
      }
    } catch (err) {
      setVerifyMsg({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setDetectBusy(false);
    }
  };

  const handleOpenPortal = async (portalId: string) => {
    try {
      const res = await fetch('/api/env/open-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portalId }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        pushToast(data.error ?? 'Unable to launch portal', 'danger');
      } else {
        pushToast(`Opened ${portalId} in browser`, 'info');
      }
    } catch {
      pushToast('Failed to open portal', 'danger');
    }
  };

  const runVerifier = async (kind: 'omniroute' | 'telegram' | 'bitbucket' | 'atlassian') => {
    setVerifyBusy(kind);
    setVerifyMsg(null);
    try {
      if (kind === 'omniroute') {
        const res = await fetch('/api/omniroute/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            baseUrl: draft['OMNIROUTE_BASE_URL'] ?? '',
            apiKey: draft['OMNIROUTE_API_KEY'] ?? '',
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          models?: Array<{ id: string }>;
          latencyMs?: number | null;
          error?: string;
        };
        setVerifyMsg({
          ok: Boolean(data.ok),
          text: data.ok
            ? `OmniRoute OK (${data.models?.length ?? 0} models, ${data.latencyMs ?? 0}ms)`
            : data.error ?? 'OmniRoute connection failed',
        });
      } else if (kind === 'telegram') {
        const res = await fetch('/api/env/test-telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            botToken: draft['TELEGRAM_BOT_TOKEN'] ?? '',
            waitSeconds: 0,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          botUsername?: string;
          detectedChats?: Array<{ chatId: string; userId: string | null; name: string }>;
          error?: string;
        };
        setTgChats(data.detectedChats ?? []);
        setVerifyMsg({
          ok: Boolean(data.ok),
          text: data.ok
            ? `Telegram @${data.botUsername ?? 'bot'} verified (${data.detectedChats?.length ?? 0} recent chat(s))`
            : data.error ?? 'Telegram verification failed',
        });
      } else if (kind === 'bitbucket') {
        const res = await fetch('/api/env/test-bitbucket', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: draft['BITBUCKET_URL'] ?? '',
            accessToken: draft['BITBUCKET_ACCESS_TOKEN'] ?? '',
            username: draft['BITBUCKET_USERNAME'] ?? '',
            appPassword: draft['BITBUCKET_APP_PASSWORD'] ?? '',
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          username?: string;
          error?: string;
        };
        setVerifyMsg({
          ok: Boolean(data.ok),
          text: data.ok
            ? `Bitbucket verified (${data.username ?? 'authenticated'})`
            : data.error ?? 'Bitbucket verification failed',
        });
      } else {
        const res = await fetch('/api/env/test-atlassian', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: draft['JIRA_URL'] ?? '',
            username: draft['JIRA_USERNAME'] ?? '',
            apiToken: draft['JIRA_API_TOKEN'] ?? '',
            personalToken: draft['JIRA_PERSONAL_TOKEN'] ?? '',
            product: 'jira',
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          accountName?: string;
          error?: string;
        };
        setVerifyMsg({
          ok: Boolean(data.ok),
          text: data.ok
            ? `Jira verified (${data.accountName ?? 'connected'})`
            : data.error ?? 'Atlassian verification failed',
        });
      }
    } catch (err) {
      setVerifyMsg({
        ok: false,
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setVerifyBusy(null);
    }
  };

  return (
    <div className="vo-fade-up space-y-6">
      {/* Top Header & Save Bar */}
      <SurfaceCard elevation="floating" padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="vo-display text-2xl font-bold text-[#222222]">
                Environment &amp; Integrations (.env)
              </h1>
              <Badge tone={envState.exists ? 'success' : 'warning'} dot>
                {envState.exists ? '.env Active' : '.env Not Created'}
              </Badge>
              {dirtyKeys.length > 0 ? (
                <Badge tone="brand">{dirtyKeys.length} unsaved</Badge>
              ) : null}
            </div>
            <p className="mt-1 font-mono text-xs text-[#717171]">
              {envState.envFilePath}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="subtle"
              size="sm"
              leftIcon={<Wand2 className="h-3.5 w-3.5" />}
              onClick={() => setQuickOpen((v) => !v)}
            >
              Quick Setup &amp; Verify
            </Button>
            <Button
              variant="subtle"
              size="sm"
              leftIcon={<FolderCheck className="h-3.5 w-3.5" />}
              onClick={applyAbsolutePaths}
            >
              Absolute Paths
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={dirtyKeys.length === 0 || envSaving}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => setDraft({ ...envState.values })}
            >
              Reset
            </Button>
            <Button
              variant="brand"
              size="sm"
              loading={envSaving}
              leftIcon={<Save className="h-3.5 w-3.5" />}
              onClick={() => void handleSave()}
            >
              Save .env
            </Button>
          </div>
        </div>

        {saveFeedback ? (
          <StatusBanner tone={saveFeedback.type === 'success' ? 'success' : 'danger'}>
            {saveFeedback.message}
          </StatusBanner>
        ) : null}

        {/* Collapsible Inline Quick Setup & Connection Verifiers */}
        <div className="rounded-xl bg-[#F4F4F5] p-3">
          <button
            type="button"
            onClick={() => setQuickOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-left text-xs font-semibold text-[#171717]"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#2563eb]" />
              Local Auto-Detect, Token Portals &amp; Connection Verifiers
            </span>
            {quickOpen ? (
              <ChevronDown className="h-4 w-4 text-[#737373]" />
            ) : (
              <ChevronRight className="h-4 w-4 text-[#737373]" />
            )}
          </button>

          {quickOpen ? (
            <div className="mt-3 space-y-3 border-t border-black/[0.06] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  loading={detectBusy}
                  leftIcon={<Zap className="h-3.5 w-3.5" />}
                  onClick={() => void handleAutoDetect()}
                >
                  Auto-Detect Local Paths &amp; Secrets
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={verifyBusy === 'omniroute'}
                  leftIcon={<Cpu className="h-3.5 w-3.5" />}
                  onClick={() => void runVerifier('omniroute')}
                >
                  Test OmniRoute
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={verifyBusy === 'telegram'}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                  onClick={() => void runVerifier('telegram')}
                >
                  Test Telegram
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={verifyBusy === 'bitbucket'}
                  leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                  onClick={() => void runVerifier('bitbucket')}
                >
                  Test Bitbucket
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={verifyBusy === 'atlassian'}
                  leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                  onClick={() => void runVerifier('atlassian')}
                >
                  Test Jira
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#737373]">
                  Open token portal:
                </span>
                {PORTALS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void handleOpenPortal(p.id)}
                    className="vo-control inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#171717]"
                  >
                    {p.label}
                    <ExternalLink className="h-3 w-3 text-[#737373]" />
                  </button>
                ))}
              </div>

              {verifyMsg ? (
                <StatusBanner tone={verifyMsg.ok ? 'success' : 'danger'}>
                  {verifyMsg.text}
                </StatusBanner>
              ) : null}

              {tgChats.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-[#525252]">Detected Telegram chats:</span>
                  {tgChats.map((c) => (
                    <button
                      key={c.chatId}
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({
                          ...prev,
                          TELEGRAM_CHAT_ID: c.chatId,
                          ...(c.userId ? { TELEGRAM_ALLOWED_USER_IDS: c.userId } : {}),
                        }));
                        pushToast(`Filled chat ID ${c.chatId}`, 'info');
                      }}
                      className="vo-control cursor-pointer rounded-md px-2 py-1 font-mono text-[11px] text-[#171717]"
                    >
                      {c.name} ({c.chatId})
                    </button>
                  ))}
                </div>
              ) : null}

              {detectChecks.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {detectChecks.map((chk) => (
                    <div
                      key={chk.id}
                      className="rounded-lg bg-white px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#171717]">{chk.label}</span>
                        <Badge tone={chk.ok ? 'success' : 'neutral'}>
                          {chk.ok ? 'Found' : 'Missing'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-[#737373]">
                        {chk.detail}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </SurfaceCard>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CategoryTabs
          activeId={phaseFilter}
          onChange={(id) => setPhaseFilter(id as 'all' | '1' | '2' | '3')}
          items={[
            { id: 'all', label: 'All Phases', icon: <Layers className="h-4 w-4" /> },
            { id: '1', label: 'Phase 1 · Core' },
            { id: '2', label: 'Phase 2 · Workers' },
            { id: '3', label: 'Phase 3 · Media' },
          ]}
        />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter .env keys..."
            className="h-9 w-full rounded-lg bg-black/[0.05] pr-3 pl-9 text-xs text-[#171717] outline-none"
          />
        </div>
      </div>

      {/* Grouped Field Editors */}
      <div className="space-y-6">
        {filteredGroups.map(({ group, fields }) => (
          <SurfaceCard key={group.id} elevation="subtle" padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="vo-display text-base font-bold text-[#171717]">
                  {group.title}
                </h2>
                <p className="text-xs text-[#737373]">{group.description}</p>
              </div>
              <Badge tone="neutral">Phase {group.phase}</Badge>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {fields.map((field) => {
                const value = draft[field.key] ?? '';
                const isDirty = value !== (envState.values[field.key] ?? '');
                const label = isDirty ? `${field.label} (modified)` : field.label;
                const onVal = (next: string) =>
                  setDraft((prev) => ({ ...prev, [field.key]: next }));

                if (field.options && field.options.length > 0) {
                  return (
                    <SelectField
                      key={field.key}
                      label={label}
                      hint={`${field.key} — ${field.description}`}
                      value={value}
                      options={field.options.map((opt) => ({ value: opt, label: opt }))}
                      onChange={(e) => onVal(e.target.value)}
                    />
                  );
                }

                if (field.secret) {
                  return (
                    <div key={field.key} className="space-y-1.5">
                      <SecretField
                        label={label}
                        hint={`${field.key} — ${field.howToGet}`}
                        placeholder={field.placeholder}
                        value={value}
                        onChange={(e) => onVal(e.target.value)}
                      />
                      {field.generatable ? (
                        <button
                          type="button"
                          onClick={() => onVal(generateHexToken(24))}
                          className="cursor-pointer text-[11px] font-medium text-[#2563eb] hover:underline"
                        >
                          Generate random secret
                        </button>
                      ) : null}
                    </div>
                  );
                }

                return (
                  <TextField
                    key={field.key}
                    label={label}
                    hint={`${field.key} — ${field.description}`}
                    placeholder={field.placeholder}
                    value={value}
                    onChange={(e) => onVal(e.target.value)}
                  />
                );
              })}
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}
