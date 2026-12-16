import {
  Badge,
  Button,
  SecretField,
  StatusBanner,
  SurfaceCard,
  TextField,
} from '@virtual-office/ui-kit';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Globe,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';

type WizardStepId =
  | 'local'
  | 'omniroute'
  | 'telegram'
  | 'bitbucket'
  | 'atlassian'
  | 'comms-media';

type PortalId =
  | 'omniroute'
  | 'telegram-botfather'
  | 'telegram-my-apps'
  | 'bitbucket-tokens'
  | 'atlassian-tokens'
  | 'outlook-webmail'
  | 'zalo-developers'
  | 'meta-developers';

const PORTAL_URLS: Record<PortalId, string> = {
  omniroute: 'http://127.0.0.1:20128',
  'telegram-botfather': 'https://t.me/BotFather',
  'telegram-my-apps': 'https://my.telegram.org/apps',
  'bitbucket-tokens': 'https://bitbucket.org/account/settings/app-passwords/',
  'atlassian-tokens':
    'https://id.atlassian.com/manage-profile/security/api-tokens',
  'outlook-webmail': 'https://webmail.mgm-tp.com',
  'zalo-developers': 'https://developers.zalo.me/',
  'meta-developers': 'https://developers.facebook.com/apps/',
};

interface AutoDetectCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface EnvSetupWizardProps {
  draft: Record<string, string>;
  onPatchDraft: (patch: Record<string, string>) => void;
  onSaveDraft: () => Promise<void>;
  onReloadEnv: () => Promise<void>;
  saving: boolean;
  onClose: () => void;
}

const STEPS: Array<{ id: WizardStepId; label: string }> = [
  { id: 'local', label: '1. Local Auto-Detect' },
  { id: 'omniroute', label: '2. OmniRoute' },
  { id: 'telegram', label: '3. Telegram' },
  { id: 'bitbucket', label: '4. Bitbucket' },
  { id: 'atlassian', label: '5. Jira & Confluence' },
  { id: 'comms-media', label: '6. Comms & Media' },
];

export function EnvSetupWizard({
  draft,
  onPatchDraft,
  onSaveDraft,
  onReloadEnv,
  saving,
  onClose,
}: EnvSetupWizardProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [detectBusy, setDetectBusy] = useState(false);
  const [detectChecks, setDetectChecks] = useState<AutoDetectCheck[]>([]);
  const [detectMsg, setDetectMsg] = useState<string | null>(null);
  const [portalMsg, setPortalMsg] = useState<string | null>(null);
  const [openedUrls, setOpenedUrls] = useState<string[]>([]);

  const [omniResult, setOmniResult] = useState<{
    busy: boolean;
    ok: boolean | null;
    models: Array<{ id: string }>;
    latencyMs: number | null;
    error: string | null;
  }>({ busy: false, ok: null, models: [], latencyMs: null, error: null });

  const [tgResult, setTgResult] = useState<{
    busy: boolean;
    listening: boolean;
    ok: boolean | null;
    botUsername: string | null;
    chats: Array<{ chatId: string; userId: string | null; name: string }>;
    error: string | null;
    warning: string | null;
  }>({
    busy: false,
    listening: false,
    ok: null,
    botUsername: null,
    chats: [],
    error: null,
    warning: null,
  });

  const [bbResult, setBbResult] = useState<{
    busy: boolean;
    ok: boolean | null;
    username: string | null;
    workspaces: Array<{ slug: string; name: string }>;
    error: string | null;
  }>({ busy: false, ok: null, username: null, workspaces: [], error: null });

  const [atlResult, setAtlResult] = useState<{
    busy: boolean;
    ok: boolean | null;
    accountName: string | null;
    normalizedUrl: string | null;
    error: string | null;
  }>({ busy: false, ok: null, accountName: null, normalizedUrl: null, error: null });

  const currentStep = STEPS[stepIndex]!;

  const isStepComplete = (id: WizardStepId): boolean => {
    switch (id) {
      case 'local':
        return Boolean(
          draft['VIRTUAL_OFFICE_DB_PATH']?.trim() &&
            draft['VIRTUAL_OFFICE_DATA_DIR']?.trim(),
        );
      case 'omniroute':
        return Boolean(draft['OMNIROUTE_BASE_URL']?.trim());
      case 'telegram':
        return Boolean(
          draft['TELEGRAM_BOT_TOKEN']?.trim() &&
            draft['TELEGRAM_ADMIN_CHAT_ID']?.trim(),
        );
      case 'bitbucket':
        return Boolean(
          draft['BITBUCKET_WORKSPACE']?.trim() &&
            (draft['BITBUCKET_ACCESS_TOKEN']?.trim() ||
              (draft['BITBUCKET_USERNAME']?.trim() &&
                draft['BITBUCKET_APP_PASSWORD']?.trim())),
        );
      case 'atlassian':
        return Boolean(
          draft['JIRA_URL']?.trim() &&
            (draft['JIRA_PERSONAL_TOKEN']?.trim() ||
              (draft['JIRA_USERNAME']?.trim() &&
                draft['JIRA_API_TOKEN']?.trim())),
        );
      case 'comms-media':
        return Boolean(
          draft['ZALO_WEBHOOK_SECRET']?.trim() &&
            draft['MESSENGER_VERIFY_TOKEN']?.trim(),
        );
    }
  };

  const getJiraPortalUrl = () => {
    const raw = (draft['JIRA_URL'] ?? '').trim().replace(/\/+$/, '');
    if (raw && !/atlassian\.net/i.test(raw)) {
      const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      return `${withProto}/secure/ViewProfile.jspa?selectedTab=com.atlassian.pats.pats-plugin:jira-user-personal-access-tokens`;
    }
    return PORTAL_URLS['atlassian-tokens'];
  };

  const getBitbucketPortalUrl = () => {
    const raw = (draft['BITBUCKET_URL'] ?? '').trim().replace(/\/+$/, '');
    if (raw && !/bitbucket\.org/i.test(raw)) {
      const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      return `${withProto}/plugins/servlet/access-tokens/manage`;
    }
    return PORTAL_URLS['bitbucket-tokens'];
  };

  const openPortal = async (portalId: PortalId) => {
    setPortalMsg(null);
    const directUrl =
      portalId === 'omniroute'
        ? draft['OMNIROUTE_DASHBOARD_URL']?.trim() || PORTAL_URLS.omniroute
        : portalId === 'atlassian-tokens'
          ? getJiraPortalUrl()
          : portalId === 'bitbucket-tokens'
            ? getBitbucketPortalUrl()
            : PORTAL_URLS[portalId];
    window.open(directUrl, '_blank', 'noopener,noreferrer');
    setOpenedUrls([directUrl]);
    setPortalMsg(`Opened ${directUrl} in a new browser tab.`);
  };

  const openPendingPortals = async () => {
    const portals: PortalId[] = [];
    if (!isStepComplete('omniroute') || !omniResult.ok) {
      portals.push('omniroute');
    }
    if (!isStepComplete('telegram')) {
      portals.push('telegram-botfather');
    }
    if (!isStepComplete('bitbucket')) {
      portals.push('bitbucket-tokens');
    }
    if (!isStepComplete('atlassian')) {
      portals.push('atlassian-tokens');
    }
    if (!(draft['TELEGRAM_API_ID'] ?? '').trim()) {
      portals.push('telegram-my-apps');
    }
    if (portals.length === 0) {
      setOpenedUrls([]);
      setPortalMsg('All primary portals already have credentials set!');
      return;
    }
    setPortalMsg(null);
    try {
      const res = await fetch('/api/env/open-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portalIds: portals }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        browser?: string;
        urls?: string[];
        error?: string;
      };
      const urls = data.urls ?? portals.map((p) => PORTAL_URLS[p]);
      setOpenedUrls(urls);
      if (data.ok) {
        setPortalMsg(
          `Launched ${urls.length} tab(s) in a new ${data.browser ?? 'Chrome'} window. Sign in, copy tokens, and click Verify below.`,
        );
      } else {
        setPortalMsg(
          data.error ?? 'Could not spawn Chrome automatically. Click any link below:',
        );
      }
    } catch (err) {
      setOpenedUrls(portals.map((p) => PORTAL_URLS[p]));
      setPortalMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const runAutoDetect = async () => {
    setDetectBusy(true);
    setDetectMsg(null);
    try {
      const res = await fetch('/api/env/auto-detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applyAndSave: true }),
      });
      const data = (await res.json()) as {
        suggestedValues?: Record<string, string>;
        checks?: AutoDetectCheck[];
        filledKeys?: string[];
        saved?: boolean;
      };
      if (data.suggestedValues) {
        onPatchDraft(data.suggestedValues);
      }
      setDetectChecks(data.checks ?? []);
      await onReloadEnv();
      setDetectMsg(
        `Auto-detected & saved ${Object.keys(data.suggestedValues ?? {}).length} local environment values (paths, tools, OmniRoute, secrets).`,
      );
    } finally {
      setDetectBusy(false);
    }
  };

  const testOmniRoute = async () => {
    setOmniResult({
      busy: true,
      ok: null,
      models: [],
      latencyMs: null,
      error: null,
    });
    try {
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
        error?: string | null;
      };
      setOmniResult({
        busy: false,
        ok: Boolean(data.ok),
        models: data.models ?? [],
        latencyMs: data.latencyMs ?? null,
        error: data.error ?? null,
      });
    } catch (err) {
      setOmniResult({
        busy: false,
        ok: false,
        models: [],
        latencyMs: null,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const testTelegram = async (waitSeconds = 0) => {
    setTgResult({
      busy: true,
      listening: waitSeconds > 0,
      ok: null,
      botUsername: null,
      chats: [],
      error: null,
      warning: null,
    });
    try {
      const res = await fetch('/api/env/test-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: draft['TELEGRAM_BOT_TOKEN'] ?? '',
          waitSeconds,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        botUsername?: string | null;
        detectedChats?: Array<{
          chatId: string;
          userId: string | null;
          name: string;
        }>;
        error?: string | null;
        warning?: string | null;
      };
      const chats = data.detectedChats ?? [];
      if (data.ok && chats[0] && !(draft['TELEGRAM_ADMIN_CHAT_ID'] ?? '').trim()) {
        onPatchDraft({
          TELEGRAM_ADMIN_CHAT_ID: chats[0].chatId,
          TELEGRAM_ALLOWED_USER_IDS: chats[0].userId ?? chats[0].chatId,
        });
      }
      setTgResult({
        busy: false,
        listening: false,
        ok: Boolean(data.ok),
        botUsername: data.botUsername ?? null,
        chats,
        error: data.error ?? null,
        warning: data.warning ?? null,
      });
    } catch (err) {
      setTgResult({
        busy: false,
        listening: false,
        ok: false,
        botUsername: null,
        chats: [],
        error: err instanceof Error ? err.message : String(err),
        warning: null,
      });
    }
  };

  const testBitbucket = async () => {
    setBbResult({
      busy: true,
      ok: null,
      username: null,
      workspaces: [],
      error: null,
    });
    try {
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
        normalizedUrl?: string;
        username?: string | null;
        workspaces?: Array<{ slug: string; name: string }>;
        error?: string | null;
      };
      const patch: Record<string, string> = {};
      if (data.ok && data.normalizedUrl && (draft['BITBUCKET_URL'] ?? '').trim()) {
        patch['BITBUCKET_URL'] = data.normalizedUrl;
      }
      if (data.username && !(draft['BITBUCKET_USERNAME'] ?? '').trim()) {
        patch['BITBUCKET_USERNAME'] = data.username;
      }
      if (
        data.workspaces?.[0]?.slug &&
        !(draft['BITBUCKET_WORKSPACE'] ?? '').trim()
      ) {
        patch['BITBUCKET_WORKSPACE'] = data.workspaces[0].slug;
      }
      if (Object.keys(patch).length > 0) {
        onPatchDraft(patch);
      }
      setBbResult({
        busy: false,
        ok: Boolean(data.ok),
        username: data.username ?? null,
        workspaces: data.workspaces ?? [],
        error: data.error ?? null,
      });
    } catch (err) {
      setBbResult({
        busy: false,
        ok: false,
        username: null,
        workspaces: [],
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const testAtlassian = async () => {
    setAtlResult({
      busy: true,
      ok: null,
      accountName: null,
      normalizedUrl: null,
      error: null,
    });
    try {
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
        accountName?: string | null;
        username?: string | null;
        normalizedUrl?: string | null;
        error?: string | null;
      };
      if (data.ok && data.normalizedUrl) {
        onPatchDraft({
          JIRA_URL: data.normalizedUrl,
          ...(data.username && !(draft['JIRA_USERNAME'] ?? '').trim()
            ? { JIRA_USERNAME: data.username }
            : {}),
          ...(!(draft['CONFLUENCE_URL'] ?? '').trim()
            ? {
                CONFLUENCE_URL: data.normalizedUrl,
                CONFLUENCE_USERNAME:
                  data.username ?? draft['JIRA_USERNAME'] ?? '',
                CONFLUENCE_API_TOKEN: draft['JIRA_API_TOKEN'] ?? '',
                CONFLUENCE_PERSONAL_TOKEN:
                  draft['JIRA_PERSONAL_TOKEN'] ?? '',
              }
            : {}),
        });
      }
      setAtlResult({
        busy: false,
        ok: Boolean(data.ok),
        accountName: data.accountName ?? null,
        normalizedUrl: data.normalizedUrl ?? null,
        error: data.error ?? null,
      });
    } catch (err) {
      setAtlResult({
        busy: false,
        ok: false,
        accountName: null,
        normalizedUrl: null,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <SurfaceCard elevation="floating" padding="lg" className="space-y-5 border-[#222222]/15">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBEBEB] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="vo-brand-gradient flex h-7 w-7 items-center justify-center rounded-lg text-white">
              <Wand2 className="h-4 w-4" />
            </span>
            <h2 className="vo-display text-lg font-bold text-[#222222]">
              Auto-Setup &amp; Chrome Guided Wizard
            </h2>
            <Badge tone="brand">All 6 Integrations</Badge>
          </div>
          <p className="mt-1 text-xs text-[#6A6A6A]">
            Auto-detects local paths, tools, OmniRoute, and webhook secrets,
            then opens Chrome to each login portal and verifies &amp; auto-fills
            your tokens.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="brand"
            size="sm"
            pill
            loading={detectBusy}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() => void runAutoDetect()}
          >
            1-Click Auto-Detect Local &amp; Save
          </Button>
          <Button
            variant="subtle"
            size="sm"
            pill
            leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
            onClick={() => void openPendingPortals()}
          >
            Open Pending Portals in Chrome
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wizard"
            className="cursor-pointer rounded-full p-1.5 text-[#6A6A6A] hover:bg-[#F7F7F7] hover:text-[#222222]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {portalMsg ? (
        <StatusBanner tone="info">
          <p>{portalMsg}</p>
          {openedUrls.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {openedUrls.map((u) => (
                <a
                  key={u}
                  href={u}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-[#BFDBFE] bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0055B3] underline underline-offset-2 hover:bg-[#EFF6FF]"
                >
                  {u}
                </a>
              ))}
            </div>
          ) : null}
        </StatusBanner>
      ) : null}

      {/* Step Pills */}
      <div className="flex flex-wrap gap-1.5">
        {STEPS.map((step, idx) => {
          const active = idx === stepIndex;
          const done = isStepComplete(step.id);
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-[#222222] bg-[#222222] text-white'
                  : done
                    ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                    : 'border-[#DDDDDD] bg-white text-[#6A6A6A] hover:border-[#222222] hover:text-[#222222]'
              }`}
            >
              {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
              {step.label}
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="rounded-2xl border border-[#EBEBEB] bg-[#FAF8F5] p-5">
        {currentStep.id === 'local' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#222222]">
                  Local Paths, CLI Tools, Redis &amp; Webhook Secrets
                </h3>
                <p className="text-xs text-[#6A6A6A]">
                  Click <strong>1-Click Auto-Detect Local &amp; Save</strong> above to
                  populate absolute SQLite/Media/Worktree paths, probe local
                  binaries, check OmniRoute &amp; Redis, and generate random
                  webhook secrets automatically.
                </p>
              </div>
            </div>

            {detectMsg ? (
              <StatusBanner tone="success">{detectMsg}</StatusBanner>
            ) : null}

            {detectChecks.length > 0 ? (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {detectChecks.map((chk) => (
                  <div
                    key={chk.id}
                    className="flex items-start gap-2.5 rounded-xl border border-[#EBEBEB] bg-white p-3"
                  >
                    <Badge tone={chk.ok ? 'success' : 'warning'} dot>
                      {chk.ok ? 'OK' : 'Check'}
                    </Badge>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#222222]">
                        {chk.label}
                      </p>
                      <p className="text-[11px] text-[#6A6A6A]">{chk.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {currentStep.id === 'omniroute' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#222222]">
                  OmniRoute AI API Gateway
                </h3>
                <p className="text-xs text-[#6A6A6A]">
                  Open OmniRoute in Chrome to connect OpenAI / Anthropic /
                  Gemini providers &amp; create an endpoint key, then test below.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('omniroute')}
                >
                  Open OmniRoute in Chrome
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  pill
                  loading={omniResult.busy}
                  leftIcon={<Zap className="h-3.5 w-3.5 text-[#22D43B]" />}
                  onClick={() => void testOmniRoute()}
                >
                  Verify &amp; Fetch Models
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <TextField
                label="OMNIROUTE_BASE_URL"
                monospace
                value={draft['OMNIROUTE_BASE_URL'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ OMNIROUTE_BASE_URL: e.target.value })
                }
                placeholder="http://127.0.0.1:20128/v1"
              />
              <SecretField
                label="OMNIROUTE_API_KEY"
                value={draft['OMNIROUTE_API_KEY'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ OMNIROUTE_API_KEY: e.target.value })
                }
                placeholder="or-..."
              />
              <TextField
                label="OMNIROUTE_DEFAULT_MODEL"
                monospace
                value={draft['OMNIROUTE_DEFAULT_MODEL'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ OMNIROUTE_DEFAULT_MODEL: e.target.value })
                }
                placeholder="auto"
              />
            </div>

            {omniResult.ok === true ? (
              <StatusBanner tone="success">
                <p>
                  OmniRoute connected ({omniResult.latencyMs ?? 0}ms). Click a
                  model to select:
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {omniResult.models.slice(0, 10).map((m) => (
                    <Button
                      key={m.id}
                      variant="subtle"
                      size="sm"
                      pill
                      onClick={() =>
                        onPatchDraft({ OMNIROUTE_DEFAULT_MODEL: m.id })
                      }
                    >
                      {m.id}
                    </Button>
                  ))}
                </div>
              </StatusBanner>
            ) : omniResult.ok === false && omniResult.error ? (
              <StatusBanner tone="danger">{omniResult.error}</StatusBanner>
            ) : null}
          </div>
        ) : null}

        {currentStep.id === 'telegram' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#222222]">
                  Telegram HITL Bot (@BotFather)
                </h3>
                <p className="text-xs text-[#6A6A6A]">
                  Create a bot in @BotFather, send <code>/start</code> to your
                  bot, paste the token, and click Verify to auto-fill your Chat
                  ID &amp; User ID.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('telegram-botfather')}
                >
                  Open @BotFather in Chrome
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  loading={tgResult.busy && tgResult.listening}
                  disabled={tgResult.busy && !tgResult.listening}
                  leftIcon={<Zap className="h-3.5 w-3.5 text-[#D97706]" />}
                  onClick={() => void testTelegram(15)}
                >
                  Listen 15s for /start
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  pill
                  loading={tgResult.busy && !tgResult.listening}
                  disabled={tgResult.busy && tgResult.listening}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                  onClick={() => void testTelegram(0)}
                >
                  Verify &amp; Auto-Fill Chat ID
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <SecretField
                label="TELEGRAM_BOT_TOKEN"
                value={draft['TELEGRAM_BOT_TOKEN'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ TELEGRAM_BOT_TOKEN: e.target.value })
                }
                placeholder="7123456789:AAH..."
              />
              <TextField
                label="TELEGRAM_ADMIN_CHAT_ID"
                monospace
                value={draft['TELEGRAM_ADMIN_CHAT_ID'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ TELEGRAM_ADMIN_CHAT_ID: e.target.value })
                }
                placeholder="123456789"
              />
              <TextField
                label="TELEGRAM_ALLOWED_USER_IDS"
                monospace
                value={draft['TELEGRAM_ALLOWED_USER_IDS'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ TELEGRAM_ALLOWED_USER_IDS: e.target.value })
                }
                placeholder="123456789"
              />
            </div>

            {tgResult.ok === true ? (
              <StatusBanner tone={tgResult.warning ? 'warning' : 'success'}>
                Connected to @{tgResult.botUsername ?? 'bot'}.{' '}
                {tgResult.chats.length > 0 ? (
                  'Detected chat(s). Click to fill:'
                ) : tgResult.warning ? (
                  tgResult.warning
                ) : (
                  <>
                    No messages received yet. Open{' '}
                    {tgResult.botUsername ? (
                      <a
                        href={`https://t.me/${tgResult.botUsername}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline"
                      >
                        https://t.me/{tgResult.botUsername}
                      </a>
                    ) : (
                      'your bot'
                    )}
                    , tap <strong>Start</strong> (or send <code>hi</code>), then
                    click <strong>Verify</strong> (or click{' '}
                    <strong>Listen 15s for /start</strong> first).
                  </>
                )}
                {tgResult.chats.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {tgResult.chats.map((c) => (
                      <Button
                        key={c.chatId}
                        variant="subtle"
                        size="sm"
                        pill
                        onClick={() =>
                          onPatchDraft({
                            TELEGRAM_ADMIN_CHAT_ID: c.chatId,
                            TELEGRAM_ALLOWED_USER_IDS: c.userId ?? c.chatId,
                          })
                        }
                      >
                        {c.name} ({c.chatId})
                      </Button>
                    ))}
                  </div>
                ) : null}
              </StatusBanner>
            ) : tgResult.ok === false && tgResult.error ? (
              <StatusBanner tone="danger">{tgResult.error}</StatusBanner>
            ) : null}
          </div>
        ) : null}

        {currentStep.id === 'bitbucket' ? (() => {
          const isBbServer = Boolean(
            draft['BITBUCKET_URL']?.trim() &&
              !/bitbucket\.org/i.test(draft['BITBUCKET_URL']),
          );
          return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#222222]">
                    Bitbucket (PRs, Diffs &amp; HITL Comments)
                  </h3>
                  <Badge tone={isBbServer ? 'info' : 'neutral'}>
                    {isBbServer
                      ? 'Bitbucket Server / Data Center (PAT)'
                      : 'Bitbucket Cloud'}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-[#6A6A6A]">
                  {isBbServer
                    ? 'Open your Bitbucket Server HTTP Access Tokens page in Chrome, create a PAT, paste it below, and click Verify.'
                    : 'Create a Bitbucket Access Token or App Password in Chrome, paste it below, and click Verify to auto-fill Workspace & Username.'}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('bitbucket-tokens')}
                >
                  {isBbServer ? 'Open Bitbucket PAT Page' : 'Open Bitbucket in Chrome'}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  pill
                  loading={bbResult.busy}
                  leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                  onClick={() => void testBitbucket()}
                >
                  Verify &amp; Auto-Fill Project
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <TextField
                label="BITBUCKET_URL (blank for Cloud)"
                monospace
                value={draft['BITBUCKET_URL'] ?? ''}
                onChange={(e) => onPatchDraft({ BITBUCKET_URL: e.target.value })}
                placeholder="https://bitbucket.mgm-tp.com"
              />
              <SecretField
                label="BITBUCKET_ACCESS_TOKEN (HTTP Access Token / PAT)"
                value={draft['BITBUCKET_ACCESS_TOKEN'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ BITBUCKET_ACCESS_TOKEN: e.target.value })
                }
                placeholder="ATCTT3x... or Bitbucket Server PAT"
              />
              <TextField
                label="BITBUCKET_WORKSPACE (or Server Project Key)"
                monospace
                value={draft['BITBUCKET_WORKSPACE'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ BITBUCKET_WORKSPACE: e.target.value })
                }
                placeholder="my-project"
              />
              <TextField
                label="BITBUCKET_USERNAME (optional for PAT)"
                monospace
                value={draft['BITBUCKET_USERNAME'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ BITBUCKET_USERNAME: e.target.value })
                }
                placeholder="your-username"
              />
            </div>

            {bbResult.ok === true ? (
              <StatusBanner tone="success">
                <p>
                  Bitbucket authenticated
                  {bbResult.username ? ` as ${bbResult.username}` : ''}. Click a
                  {isBbServer ? ' project' : ' workspace'} to select:
                </p>
                {bbResult.workspaces.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {bbResult.workspaces.map((ws) => (
                      <Button
                        key={ws.slug}
                        variant="subtle"
                        size="sm"
                        pill
                        onClick={() =>
                          onPatchDraft({ BITBUCKET_WORKSPACE: ws.slug })
                        }
                      >
                        {ws.name} ({ws.slug})
                      </Button>
                    ))}
                  </div>
                ) : null}
              </StatusBanner>
            ) : bbResult.ok === false && bbResult.error ? (
              <StatusBanner tone="danger">{bbResult.error}</StatusBanner>
            ) : null}
          </div>
          );
        })() : null}

        {currentStep.id === 'atlassian' ? (() => {
          const isJiraServer = Boolean(
            draft['JIRA_URL']?.trim() &&
              !/atlassian\.net/i.test(draft['JIRA_URL']),
          );
          return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#222222]">
                    Jira &amp; Confluence (Atlassian MCP)
                  </h3>
                  <Badge tone={isJiraServer ? 'info' : 'neutral'}>
                    {isJiraServer
                      ? 'Jira Server / Data Center (PAT)'
                      : 'Atlassian Cloud'}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-[#6A6A6A]">
                  {isJiraServer
                    ? 'Open your Jira Profile PAT page in Chrome, create a Personal Access Token, paste it below, and click Verify Jira.'
                    : 'Create an Atlassian API Token in Chrome, verify Jira below, and auto-copy credentials to Confluence.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('atlassian-tokens')}
                >
                  {isJiraServer ? 'Open Jira PAT Page' : 'Open Atlassian Tokens'}
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() =>
                    onPatchDraft({
                      CONFLUENCE_URL: draft['JIRA_URL'] ?? '',
                      CONFLUENCE_USERNAME: draft['JIRA_USERNAME'] ?? '',
                      CONFLUENCE_API_TOKEN: draft['JIRA_API_TOKEN'] ?? '',
                      CONFLUENCE_PERSONAL_TOKEN:
                        draft['JIRA_PERSONAL_TOKEN'] ?? '',
                    })
                  }
                >
                  Copy Jira -&gt; Confluence
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  pill
                  loading={atlResult.busy}
                  leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                  onClick={() => void testAtlassian()}
                >
                  Verify Jira
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <TextField
                label="JIRA_URL"
                monospace
                value={draft['JIRA_URL'] ?? ''}
                onChange={(e) => onPatchDraft({ JIRA_URL: e.target.value })}
                placeholder="https://jira.schwarz"
              />
              <SecretField
                label="JIRA_PERSONAL_TOKEN (Jira Server / DC PAT)"
                value={draft['JIRA_PERSONAL_TOKEN'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ JIRA_PERSONAL_TOKEN: e.target.value })
                }
                placeholder="Personal Access Token from Profile -> PATs"
              />
              <TextField
                label="JIRA_USERNAME (optional for PAT)"
                monospace
                value={draft['JIRA_USERNAME'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ JIRA_USERNAME: e.target.value })
                }
                placeholder="auto-filled on verify"
              />
              <SecretField
                label="JIRA_API_TOKEN (Atlassian Cloud only)"
                value={draft['JIRA_API_TOKEN'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ JIRA_API_TOKEN: e.target.value })
                }
                placeholder="ATATT3x..."
              />
            </div>

            {atlResult.ok === true ? (
              <StatusBanner tone="success">
                Verified Jira account: {atlResult.accountName} (
                {atlResult.normalizedUrl}).
              </StatusBanner>
            ) : atlResult.ok === false && atlResult.error ? (
              <StatusBanner tone="danger">{atlResult.error}</StatusBanner>
            ) : null}
          </div>
          );
        })() : null}

        {currentStep.id === 'comms-media' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#222222]">
                  Phase 2 &amp; 3: Comms Bridge (Telegram MTProto, Zalo,
                  Messenger) &amp; Media
                </h3>
                <p className="text-xs text-[#6A6A6A]">
                  Local webhook secrets are auto-generated. Open developer
                  portals in Chrome if you want live Telegram Userbot, Zalo OA,
                  or Messenger webhooks.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('outlook-webmail')}
                >
                  Open Webmail
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('telegram-my-apps')}
                >
                  my.telegram.org
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('zalo-developers')}
                >
                  Zalo Devs
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  pill
                  leftIcon={<Globe className="h-3.5 w-3.5 text-[#0066CC]" />}
                  onClick={() => void openPortal('meta-developers')}
                >
                  Meta Devs
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <TextField
                label="OUTLOOK_WEBMAIL_URL"
                monospace
                value={draft['OUTLOOK_WEBMAIL_URL'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ OUTLOOK_WEBMAIL_URL: e.target.value })
                }
                placeholder="https://webmail.mgm-tp.com"
              />
              <TextField
                label="OUTLOOK_POLL_INTERVAL_MS"
                monospace
                value={draft['OUTLOOK_POLL_INTERVAL_MS'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ OUTLOOK_POLL_INTERVAL_MS: e.target.value })
                }
                placeholder="300000"
              />
              <TextField
                label="TELEGRAM_API_ID"
                monospace
                value={draft['TELEGRAM_API_ID'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ TELEGRAM_API_ID: e.target.value })
                }
                placeholder="12345678"
              />
              <SecretField
                label="TELEGRAM_API_HASH"
                value={draft['TELEGRAM_API_HASH'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ TELEGRAM_API_HASH: e.target.value })
                }
                placeholder="32-char hex"
              />
              <SecretField
                label="ZALO_WEBHOOK_SECRET"
                value={draft['ZALO_WEBHOOK_SECRET'] ?? ''}
                onChange={(e) =>
                  onPatchDraft({ ZALO_WEBHOOK_SECRET: e.target.value })
                }
                placeholder="auto-generated"
              />
            </div>
          </div>
        ) : null}
      </div>

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex gap-2">
          <Button
            variant="subtle"
            size="sm"
            disabled={stepIndex === 0}
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          >
            Previous
          </Button>
          <Button
            variant="subtle"
            size="sm"
            disabled={stepIndex === STEPS.length - 1}
            onClick={() =>
              setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))
            }
          >
            Next
            <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
          </Button>
        </div>

        <Button
          variant="brand"
          size="md"
          loading={saving}
          leftIcon={<Save className="h-4 w-4" />}
          onClick={() => void onSaveDraft()}
        >
          Save .env
        </Button>
      </div>
    </SurfaceCard>
  );
}
