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
  Cpu,
  ExternalLink,
  Film,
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
import { useHqStore } from '@virtual-office/hq-state';
import { EnvSetupWizard } from './EnvSetupWizard.js';

interface TelegramTestState {
  loading: boolean;
  listening?: boolean;
  ok: boolean | null;
  botUsername: string | null;
  botName: string | null;
  detectedChats: Array<{
    chatId: string;
    userId: string | null;
    name: string;
    type: string;
  }>;
  error: string | null;
  warning?: string | null;
}

interface OmniRouteTestState {
  loading: boolean;
  ok: boolean | null;
  baseUrl: string | null;
  latencyMs: number | null;
  models: Array<{ id: string; ownedBy: string }>;
  error: string | null;
}

function generateHexToken(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function EnvSettingsView() {
  const {
    envState,
    envSaving,
    fetchEnv,
    saveEnv,
    fetchOmniRouteStatus,
  } = useHqStore();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [phaseFilter, setPhaseFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [search, setSearch] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardInitialized, setWizardInitialized] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [tgTest, setTgTest] = useState<TelegramTestState>({
    loading: false,
    ok: null,
    botUsername: null,
    botName: null,
    detectedChats: [],
    error: null,
  });
  const [omniTest, setOmniTest] = useState<OmniRouteTestState>({
    loading: false,
    ok: null,
    baseUrl: null,
    latencyMs: null,
    models: [],
    error: null,
  });

  useEffect(() => {
    if (!envState) {
      void fetchEnv();
    }
  }, [envState, fetchEnv]);

  useEffect(() => {
    if (envState) {
      setDraft({ ...envState.values });
      if (!wizardInitialized) {
        setWizardInitialized(true);
        const missingCoreTokens =
          !envState.exists ||
          !(envState.values['TELEGRAM_BOT_TOKEN'] ?? '').trim() ||
          !(envState.values['BITBUCKET_ACCESS_TOKEN'] ?? '').trim() ||
          !(envState.values['JIRA_API_TOKEN'] ?? '').trim();
        if (missingCoreTokens) {
          setWizardOpen(true);
        }
      }
    }
  }, [envState, wizardInitialized]);

  const dirtyKeys = useMemo(() => {
    if (!envState) {
      return [];
    }
    return Object.keys(draft).filter(
      (key) => (draft[key] ?? '') !== (envState.values[key] ?? ''),
    );
  }, [draft, envState]);

  const isDirty = dirtyKeys.length > 0;

  const filteredGroups = useMemo(() => {
    if (!envState) {
      return [];
    }
    const q = search.trim().toLowerCase();

    return envState.groups
      .filter(
        (group) =>
          phaseFilter === 'all' || String(group.phase) === phaseFilter,
      )
      .map((group) => {
        const fields = envState.fields.filter((field) => {
          if (field.group !== group.id) {
            return false;
          }
          if (!q) {
            return true;
          }
          return (
            field.key.toLowerCase().includes(q) ||
            field.label.toLowerCase().includes(q) ||
            field.description.toLowerCase().includes(q)
          );
        });
        return { group, fields };
      })
      .filter((entry) => entry.fields.length > 0);
  }, [envState, phaseFilter, search]);

  if (!envState) {
    return (
      <SurfaceCard elevation="subtle" padding="lg" className="flex items-center justify-center py-16 text-sm text-[#6A6A6A]">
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

    const updatedSummary =
      result.updatedKeys.length > 0
        ? `Updated ${result.updatedKeys.length} variable(s): ${result.updatedKeys.join(', ')}.`
        : 'Saved .env file (no value changes).';

    setSaveFeedback({
      type: 'success',
      message: `${updatedSummary} Restart any running background services (hq-api, telegram-hub, MCP) to pick up new values.`,
    });
    void fetchOmniRouteStatus();
  };

  const handleTestOmniRoute = async () => {
    setOmniTest({
      loading: true,
      ok: null,
      baseUrl: null,
      latencyMs: null,
      models: [],
      error: null,
    });
    try {
      const response = await fetch('/api/omniroute/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: draft['OMNIROUTE_BASE_URL'] ?? '',
          apiKey: draft['OMNIROUTE_API_KEY'] ?? '',
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        baseUrl?: string;
        latencyMs?: number | null;
        models?: OmniRouteTestState['models'];
        error?: string | null;
      };
      setOmniTest({
        loading: false,
        ok: Boolean(data.ok),
        baseUrl: data.baseUrl ?? null,
        latencyMs: data.latencyMs ?? null,
        models: data.models ?? [],
        error: data.error ?? null,
      });
    } catch (err) {
      setOmniTest({
        loading: false,
        ok: false,
        baseUrl: null,
        latencyMs: null,
        models: [],
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleTestTelegram = async (waitSeconds = 0) => {
    setTgTest({
      loading: true,
      listening: waitSeconds > 0,
      ok: null,
      botUsername: null,
      botName: null,
      detectedChats: [],
      error: null,
      warning: null,
    });
    try {
      const response = await fetch('/api/env/test-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: draft['TELEGRAM_BOT_TOKEN'] ?? '',
          waitSeconds,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        botUsername?: string | null;
        botName?: string | null;
        detectedChats?: TelegramTestState['detectedChats'];
        error?: string | null;
        warning?: string | null;
      };
      setTgTest({
        loading: false,
        listening: false,
        ok: Boolean(data.ok),
        botUsername: data.botUsername ?? null,
        botName: data.botName ?? null,
        detectedChats: data.detectedChats ?? [],
        error: data.error ?? null,
        warning: data.warning ?? null,
      });
    } catch (err) {
      setTgTest({
        loading: false,
        listening: false,
        ok: false,
        botUsername: null,
        botName: null,
        detectedChats: [],
        error: err instanceof Error ? err.message : String(err),
        warning: null,
      });
    }
  };

  return (
    <div className="vo-fade-up space-y-6">
      {/* Top Action Header */}
      <SurfaceCard elevation="floating" padding="lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="vo-display text-2xl font-bold text-[#222222]">
                Workspace Environment (.env)
              </h1>
              <Badge tone={envState.exists ? 'success' : 'warning'} dot>
                {envState.exists ? '.env Active' : 'Not Created Yet'}
              </Badge>
              {isDirty ? (
                <Badge tone="brand">
                  {dirtyKeys.length} Unsaved Change{dirtyKeys.length === 1 ? '' : 's'}
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 font-mono text-xs text-[#6A6A6A]">
              {envState.envFilePath}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant={wizardOpen ? 'primary' : 'subtle'}
              size="md"
              leftIcon={<Wand2 className="h-4 w-4 text-[#FF385C]" />}
              onClick={() => setWizardOpen((prev) => !prev)}
            >
              {wizardOpen ? 'Hide Auto-Setup Wizard' : 'Auto-Setup Wizard'}
            </Button>

            <Button
              variant="subtle"
              size="md"
              leftIcon={<FolderCheck className="h-4 w-4 text-[#008A05]" />}
              onClick={applyAbsolutePaths}
            >
              Use Absolute Paths
            </Button>

            <Button
              variant="subtle"
              size="md"
              disabled={!isDirty || envSaving}
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => {
                setDraft({ ...envState.values });
                setSaveFeedback(null);
              }}
            >
              Reset
            </Button>

            <Button
              variant="brand"
              size="md"
              loading={envSaving}
              leftIcon={<Save className="h-4 w-4" />}
              onClick={() => void handleSave()}
            >
              Save .env
            </Button>
          </div>
        </div>
      </SurfaceCard>

      {saveFeedback ? (
        <StatusBanner
          tone={saveFeedback.type === 'success' ? 'success' : 'danger'}
        >
          {saveFeedback.message}
        </StatusBanner>
      ) : null}

      {wizardOpen ? (
        <EnvSetupWizard
          draft={draft}
          onPatchDraft={(patch) => {
            setDraft((prev) => ({ ...prev, ...patch }));
            setSaveFeedback(null);
          }}
          onSaveDraft={handleSave}
          onReloadEnv={fetchEnv}
          saving={envSaving}
          onClose={() => setWizardOpen(false)}
        />
      ) : null}

      {/* Category Filter + Search */}
      <SurfaceCard elevation="subtle" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <CategoryTabs
              activeId={phaseFilter}
              onChange={(id) => setPhaseFilter(id as 'all' | '1' | '2' | '3')}
              items={[
                {
                  id: 'all',
                  label: 'All Variables',
                  icon: <Layers className="h-4 w-4" />,
                  count: envState.fields.length,
                },
                {
                  id: '1',
                  label: 'Phase 1: Core & HITL',
                  icon: <ShieldCheck className="h-4 w-4" />,
                },
                {
                  id: '2',
                  label: 'Phase 2: Workers & Comms',
                  icon: <Cpu className="h-4 w-4" />,
                },
                {
                  id: '3',
                  label: 'Phase 3: Media',
                  icon: <Film className="h-4 w-4" />,
                },
              ]}
            />
          </div>

          <div className="w-full sm:w-72">
            <TextField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search key or description..."
              leftIcon={<Search className="h-3.5 w-3.5" />}
            />
          </div>
        </div>
      </SurfaceCard>

      {/* Grouped Sections */}
      <div className="space-y-5">
        {filteredGroups.map(({ group, fields }) => {
          const configuredCount = fields.filter(
            (f) => (draft[f.key] ?? '').trim().length > 0,
          ).length;

          return (
            <SurfaceCard key={group.id} elevation="subtle" padding="none">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBEB] px-6 py-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="vo-display text-base font-semibold text-[#222222]">
                      {group.title}
                    </h3>
                    <Badge tone="neutral">Phase {group.phase}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-[#6A6A6A]">
                    {group.description}
                  </p>
                </div>

                <span className="font-mono text-xs font-medium text-[#6A6A6A]">
                  {configuredCount} / {fields.length} set
                </span>
              </div>

              {group.id === 'omniroute' ? (
                <div className="border-b border-[#EBEBEB] bg-[#F7F7F7] px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#222222]">
                      Test your local <code className="font-semibold">OmniRoute</code>{' '}
                      gateway (<code className="font-mono">/v1/models</code>) and
                      discover available routed models.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={
                          draft['OMNIROUTE_DASHBOARD_URL'] ||
                          'http://127.0.0.1:20128'
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#DDDDDD] bg-white px-3 py-1.5 text-xs font-semibold text-[#222222] transition hover:border-[#222222]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#6A6A6A]" />
                        Open OmniRoute Dashboard
                      </a>
                      <Button
                        variant="primary"
                        size="sm"
                        pill
                        loading={omniTest.loading}
                        leftIcon={<Zap className="h-3.5 w-3.5 text-[#22D43B]" />}
                        onClick={() => void handleTestOmniRoute()}
                      >
                        Test OmniRoute &amp; Fetch Models
                      </Button>
                    </div>
                  </div>

                  {omniTest.ok === true ? (
                    <StatusBanner tone="success" className="mt-3">
                      <p>
                        Connected to <strong>{omniTest.baseUrl}</strong>
                        {omniTest.latencyMs !== null
                          ? ` (${omniTest.latencyMs}ms)`
                          : ''}
                        .{' '}
                        {omniTest.models.length > 0
                          ? `Discovered ${omniTest.models.length} model(s). Click one to set OMNIROUTE_DEFAULT_MODEL:`
                          : 'Gateway responded cleanly.'}
                      </p>
                      {omniTest.models.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {omniTest.models.slice(0, 14).map((m) => (
                            <Button
                              key={m.id}
                              variant="subtle"
                              size="sm"
                              pill
                              onClick={() => {
                                setDraft((prev) => ({
                                  ...prev,
                                  OMNIROUTE_DEFAULT_MODEL: m.id,
                                }));
                              }}
                            >
                              {m.id}
                            </Button>
                          ))}
                        </div>
                      ) : null}
                    </StatusBanner>
                  ) : null}

                  {omniTest.ok === false && omniTest.error ? (
                    <StatusBanner tone="danger" className="mt-3">
                      OmniRoute check failed: {omniTest.error}. Start OmniRoute
                      with <code>omniroute</code> or Docker on port 20128.
                    </StatusBanner>
                  ) : null}
                </div>
              ) : null}

              {group.id === 'telegram' ? (
                <div className="border-b border-[#EBEBEB] bg-[#F7F7F7] px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#222222]">
                      Verify your Bot Token and auto-detect your{' '}
                      <code className="font-semibold">CHAT_ID</code> (send{' '}
                      <code>/start</code> to your bot first).
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="subtle"
                        size="sm"
                        pill
                        loading={tgTest.loading && Boolean(tgTest.listening)}
                        disabled={tgTest.loading && !tgTest.listening}
                        leftIcon={<Zap className="h-3.5 w-3.5 text-[#D97706]" />}
                        onClick={() => void handleTestTelegram(15)}
                      >
                        Listen 15s for /start
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        pill
                        loading={tgTest.loading && !tgTest.listening}
                        disabled={tgTest.loading && Boolean(tgTest.listening)}
                        leftIcon={<Send className="h-3.5 w-3.5" />}
                        onClick={() => void handleTestTelegram(0)}
                      >
                        Test Bot Token &amp; Detect Chat ID
                      </Button>
                    </div>
                  </div>

                  {tgTest.ok === true ? (
                    <StatusBanner
                      tone={tgTest.warning ? 'warning' : 'success'}
                      className="mt-3"
                    >
                      <p>
                        Connected to{' '}
                        <strong>
                          @{tgTest.botUsername ?? tgTest.botName ?? 'bot'}
                        </strong>
                        .{' '}
                        {tgTest.detectedChats.length > 0 ? (
                          'Click a detected chat to auto-fill TELEGRAM_ADMIN_CHAT_ID & TELEGRAM_ALLOWED_USER_IDS:'
                        ) : tgTest.warning ? (
                          tgTest.warning
                        ) : (
                          <>
                            No recent messages found. Open{' '}
                            {tgTest.botUsername ? (
                              <a
                                href={`https://t.me/${tgTest.botUsername}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold underline"
                              >
                                https://t.me/{tgTest.botUsername}
                              </a>
                            ) : (
                              'your bot'
                            )}
                            , tap <strong>Start</strong>, and click{' '}
                            <strong>Listen 15s for /start</strong> or test again.
                          </>
                        )}
                      </p>
                      {tgTest.detectedChats.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {tgTest.detectedChats.map((chat) => (
                            <Button
                              key={chat.chatId}
                              variant="subtle"
                              size="sm"
                              pill
                              onClick={() => {
                                setDraft((prev) => ({
                                  ...prev,
                                  TELEGRAM_ADMIN_CHAT_ID: chat.chatId,
                                  TELEGRAM_ALLOWED_USER_IDS:
                                    chat.userId ?? chat.chatId,
                                }));
                              }}
                            >
                              Use {chat.name} ({chat.chatId})
                            </Button>
                          ))}
                        </div>
                      ) : null}
                    </StatusBanner>
                  ) : null}

                  {tgTest.ok === false && tgTest.error ? (
                    <StatusBanner tone="danger" className="mt-3">
                      Telegram test failed: {tgTest.error}
                    </StatusBanner>
                  ) : null}
                </div>
              ) : null}

              <div className="divide-y divide-[#EBEBEB]">
                {fields.map((field) => {
                  const value = draft[field.key] ?? '';
                  const isFieldDirty =
                    value !== (envState.values[field.key] ?? '');

                  return (
                    <div
                      key={field.key}
                      className="grid grid-cols-1 gap-4 px-6 py-4 lg:grid-cols-12 lg:items-start"
                    >
                      <div className="lg:col-span-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="text-xs font-semibold text-[#222222]">
                            {field.key}
                          </code>
                          {field.required ? (
                            <Badge tone="warning">Required</Badge>
                          ) : null}
                          {isFieldDirty ? (
                            <Badge tone="brand">Modified</Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs font-semibold text-[#222222]">
                          {field.label}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#6A6A6A]">
                          {field.description}
                        </p>
                        <p className="mt-1 text-[11px] text-[#717171]">
                          <span className="font-semibold text-[#222222]">
                            How to get:
                          </span>{' '}
                          {field.howToGet}
                        </p>
                      </div>

                      <div className="lg:col-span-7">
                        {field.options ? (
                          <SelectField
                            value={value || field.defaultValue}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            options={field.options.map((opt) => ({
                              value: opt,
                              label: opt,
                            }))}
                          />
                        ) : field.secret ? (
                          <SecretField
                            value={value}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            placeholder={field.placeholder}
                            rightAction={
                              field.generatable ? (
                                <Button
                                  variant="subtle"
                                  size="md"
                                  leftIcon={
                                    <Sparkles className="h-3.5 w-3.5 text-[#FF385C]" />
                                  }
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      [field.key]: generateHexToken(16),
                                    }))
                                  }
                                >
                                  Generate
                                </Button>
                              ) : undefined
                            }
                          />
                        ) : (
                          <TextField
                            monospace
                            value={value}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            placeholder={field.placeholder}
                            autoComplete="off"
                            spellCheck={false}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
}
