import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { testOmniRouteConnection } from './omniroute.js';

export const SETUP_PORTAL_IDS = [
  'hq-settings',
  'omniroute',
  'telegram-botfather',
  'telegram-my-apps',
  'bitbucket-tokens',
  'atlassian-tokens',
  'outlook-webmail',
  'zalo-developers',
  'meta-developers',
] as const;

export type SetupPortalId = (typeof SETUP_PORTAL_IDS)[number];

export const SETUP_PORTALS: Record<SetupPortalId, string> = {
  'hq-settings': 'http://127.0.0.1:5173/?view=settings',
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

function resolveChromeBinary(): { bin: string; label: string } {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(
        process.env.PROGRAMFILES ?? 'C:\\Program Files',
        'Google\\Chrome\\Application\\chrome.exe',
      ),
      path.join(
        process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)',
        'Google\\Chrome\\Application\\chrome.exe',
      ),
      path.join(
        process.env.LOCALAPPDATA ?? '',
        'Google\\Chrome\\Application\\chrome.exe',
      ),
      path.join(
        process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)',
        'Microsoft\\Edge\\Application\\msedge.exe',
      ),
    ];
    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        return {
          bin: candidate,
          label: candidate.toLowerCase().includes('chrome') ? 'Chrome' : 'Edge',
        };
      }
    }
    return { bin: 'explorer.exe', label: 'System Browser' };
  }
  if (process.platform === 'darwin') {
    return { bin: 'open', label: 'Default Browser' };
  }
  return { bin: 'xdg-open', label: 'Default Browser' };
}

export function resolvePortalUrl(
  portalId: SetupPortalId,
  customOmniRouteUrl?: string,
  customUiPort?: string,
  customJiraUrl?: string,
  customBitbucketUrl?: string,
  customWebmailUrl?: string,
): string {
  let targetUrl = SETUP_PORTALS[portalId];
  if (portalId === 'hq-settings' && customUiPort?.trim()) {
    const p = Number(customUiPort.trim());
    if (Number.isFinite(p) && p > 0) {
      return `http://127.0.0.1:${p}/?view=settings`;
    }
  }
  if (portalId === 'bitbucket-tokens' && customBitbucketUrl?.trim()) {
    const raw = customBitbucketUrl.trim().replace(/\/+$/, '');
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(withProto);
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        !/bitbucket\.org$/i.test(parsed.hostname)
      ) {
        return `${parsed.origin}/plugins/servlet/access-tokens/manage`;
      }
    } catch {
      // fallback to Cloud portal
    }
  }
  if (portalId === 'atlassian-tokens' && customJiraUrl?.trim()) {
    const raw = customJiraUrl.trim().replace(/\/+$/, '');
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(withProto);
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        !/atlassian\.net$/i.test(parsed.hostname)
      ) {
        return `${parsed.origin}/secure/ViewProfile.jspa?selectedTab=com.atlassian.pats.pats-plugin:jira-user-personal-access-tokens`;
      }
    } catch {
      // fallback to Cloud portal
    }
  }
  if (portalId === 'outlook-webmail' && customWebmailUrl?.trim()) {
    const raw = customWebmailUrl.trim().replace(/\/+$/, '');
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(withProto);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString().replace(/\/+$/, '');
      }
    } catch {
      // fallback to default webmail URL
    }
  }
  if (portalId === 'omniroute' && customOmniRouteUrl?.trim()) {
    try {
      const parsed = new URL(customOmniRouteUrl.trim());
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
      ) {
        targetUrl = parsed.toString().replace(/\/+$/, '');
      }
    } catch {
      // keep default allowlisted URL
    }
  }
  return targetUrl;
}

export function openPortalsInChrome(
  portalIds: SetupPortalId[],
  customOmniRouteUrl?: string,
  customUiPort?: string,
  customJiraUrl?: string,
  customBitbucketUrl?: string,
  customWebmailUrl?: string,
): { ok: boolean; browser: string; urls: string[]; url: string; error?: string } {
  const urls = Array.from(
    new Set(
      portalIds.map((id) =>
        resolvePortalUrl(
          id,
          customOmniRouteUrl,
          customUiPort,
          customJiraUrl,
          customBitbucketUrl,
          customWebmailUrl,
        ),
      ),
    ),
  );
  const { bin, label } = resolveChromeBinary();
  const isChromium = label === 'Chrome' || label === 'Edge';
  const args = isChromium ? ['--new-window', ...urls] : urls.slice(0, 1);

  try {
    if (isChromium) {
      const child = spawn(bin, args, {
        detached: true,
        stdio: 'ignore',
        shell: false,
      });
      child.unref();
    } else {
      for (const u of urls) {
        const child = spawn(bin, [u], {
          detached: true,
          stdio: 'ignore',
          shell: false,
        });
        child.unref();
      }
    }
    return { ok: true, browser: label, urls, url: urls[0] ?? '' };
  } catch (err) {
    return {
      ok: false,
      browser: label,
      urls,
      url: urls[0] ?? '',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function openPortalInChrome(
  portalId: SetupPortalId,
  customOmniRouteUrl?: string,
): { ok: boolean; browser: string; url: string; error?: string } {
  const res = openPortalsInChrome([portalId], customOmniRouteUrl);
  return {
    ok: res.ok,
    browser: res.browser,
    url: res.url,
    error: res.error,
  };
}

function probeBinary(name: string): string | null {
  try {
    const cmd = process.platform === 'win32' ? 'where.exe' : 'which';
    const out = execFileSync(cmd, [name], {
      encoding: 'utf8',
      timeout: 1500,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const first = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    return first ?? null;
  } catch {
    return null;
  }
}

function probeGitBitbucketWorkspace(workspaceRoot: string): string | null {
  try {
    const out = execFileSync('git', ['remote', '-v'], {
      cwd: workspaceRoot,
      encoding: 'utf8',
      timeout: 1500,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const match = out.match(/bitbucket\.org[:/]([^/\s]+)\//i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function probeTcpPort(
  host: string,
  port: number,
  timeoutMs = 1000,
): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok: boolean) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(ok);
      }
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

export interface AutoDetectCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface AutoDetectEnvResult {
  suggestedValues: Record<string, string>;
  checks: AutoDetectCheck[];
  filledKeys: string[];
}

export async function autoDetectLocalEnv(
  workspaceRoot: string,
  currentValues: Record<string, string>,
): Promise<AutoDetectEnvResult> {
  const root = workspaceRoot.replaceAll('\\', '/').replace(/\/+$/, '');
  const suggestedValues: Record<string, string> = {};
  const checks: AutoDetectCheck[] = [];

  const setIfEmptyOrDifferent = (key: string, val: string) => {
    suggestedValues[key] = val;
  };

  // 1. Absolute Workspace Paths
  setIfEmptyOrDifferent(
    'VIRTUAL_OFFICE_DB_PATH',
    `${root}/data/virtual-office.db`,
  );
  setIfEmptyOrDifferent('VIRTUAL_OFFICE_DATA_DIR', `${root}/data`);
  setIfEmptyOrDifferent('WORKTREE_BASE_DIR', `${root}/.worktrees`);
  setIfEmptyOrDifferent('MEDIA_INBOX_DIR', `${root}/media/inbox`);
  setIfEmptyOrDifferent('MEDIA_OUTPUT_DIR', `${root}/media/output`);
  checks.push({
    id: 'paths',
    label: 'Workspace Absolute Paths',
    ok: true,
    detail: `Resolved DB, Data, Worktree & Media paths under ${root}`,
  });

  // 2. Local CLI Binaries
  const claudeBin = probeBinary('claude');
  const ffmpegBin = probeBinary('ffmpeg');
  const autoEditorBin = probeBinary('auto-editor');
  const omniRouteBin = probeBinary('omniroute');

  if (claudeBin) setIfEmptyOrDifferent('CLAUDE_CLI_BIN', claudeBin);
  if (ffmpegBin) setIfEmptyOrDifferent('FFMPEG_BIN', ffmpegBin);
  if (autoEditorBin) setIfEmptyOrDifferent('AUTO_EDITOR_BIN', autoEditorBin);

  checks.push({
    id: 'binaries',
    label: 'Local CLI Tools',
    ok: Boolean(claudeBin || ffmpegBin || omniRouteBin),
    detail: [
      `claude: ${claudeBin ? 'found' : 'missing'}`,
      `ffmpeg: ${ffmpegBin ? 'found' : 'missing'}`,
      `auto-editor: ${autoEditorBin ? 'found' : 'missing'}`,
      `omniroute: ${omniRouteBin ? 'found' : 'missing'}`,
    ].join(' · '),
  });

  // 3. Git Remote Bitbucket Workspace
  const bbWorkspace = probeGitBitbucketWorkspace(workspaceRoot);
  if (bbWorkspace && !(currentValues['BITBUCKET_WORKSPACE'] ?? '').trim()) {
    setIfEmptyOrDifferent('BITBUCKET_WORKSPACE', bbWorkspace);
  }
  checks.push({
    id: 'git',
    label: 'Git Remote (Bitbucket)',
    ok: Boolean(bbWorkspace),
    detail: bbWorkspace
      ? `Detected workspace "${bbWorkspace}" from git remote`
      : 'No bitbucket.org remote in workspace (set manually in wizard)',
  });

  // 4. Redis TCP Check
  const redisUp = await probeTcpPort('127.0.0.1', 6379, 900);
  if (redisUp && !(currentValues['REDIS_URL'] ?? '').trim()) {
    setIfEmptyOrDifferent('REDIS_URL', 'redis://127.0.0.1:6379');
  }
  checks.push({
    id: 'redis',
    label: 'Local Redis (127.0.0.1:6379)',
    ok: redisUp,
    detail: redisUp
      ? 'Reachable on 127.0.0.1:6379'
      : 'Offline (optional until Phase 2 workers)',
  });

  // 5. OmniRoute Gateway Probe
  const omniProbe = await testOmniRouteConnection({
    baseUrl:
      currentValues['OMNIROUTE_BASE_URL']?.trim() ||
      'http://127.0.0.1:20128/v1',
    apiKey: currentValues['OMNIROUTE_API_KEY']?.trim() || '',
    timeoutMs: 2000,
    dashboardUrl:
      currentValues['OMNIROUTE_DASHBOARD_URL']?.trim() ||
      'http://127.0.0.1:20128',
    defaultModel: currentValues['OMNIROUTE_DEFAULT_MODEL']?.trim() || 'auto',
  });
  if (omniProbe.ok) {
    setIfEmptyOrDifferent('OMNIROUTE_BASE_URL', omniProbe.baseUrl);
    setIfEmptyOrDifferent('OMNIROUTE_DASHBOARD_URL', omniProbe.dashboardUrl);
    const hasAuto = omniProbe.models.some((m) => m.id === 'auto');
    if (hasAuto) {
      setIfEmptyOrDifferent('OMNIROUTE_DEFAULT_MODEL', 'auto');
    } else if (omniProbe.models[0]?.id) {
      setIfEmptyOrDifferent('OMNIROUTE_DEFAULT_MODEL', omniProbe.models[0].id);
    }
  }
  checks.push({
    id: 'omniroute',
    label: 'OmniRoute Gateway (20128)',
    ok: omniProbe.ok,
    detail: omniProbe.ok
      ? `Online (${omniProbe.models.length} model(s), ${omniProbe.latencyMs ?? 0}ms)`
      : omniProbe.error ?? 'Not running on 127.0.0.1:20128',
  });

  // 6. Generate Random Webhook Secrets (only when blank)
  let generatedCount = 0;
  for (const secretKey of [
    'ZALO_WEBHOOK_SECRET',
    'MESSENGER_VERIFY_TOKEN',
    'MESSENGER_APP_SECRET',
  ]) {
    if (!(currentValues[secretKey] ?? '').trim()) {
      setIfEmptyOrDifferent(secretKey, crypto.randomBytes(24).toString('hex'));
      generatedCount += 1;
    }
  }
  checks.push({
    id: 'secrets',
    label: 'Local Webhook Secrets',
    ok: true,
    detail:
      generatedCount > 0
        ? `Generated ${generatedCount} random 48-char hex secret(s)`
        : 'All webhook secrets already configured',
  });

  const filledKeys = Object.keys(suggestedValues).filter(
    (k) => (suggestedValues[k] ?? '') !== (currentValues[k] ?? ''),
  );

  return {
    suggestedValues,
    checks,
    filledKeys,
  };
}

export interface VerifyBitbucketResult {
  ok: boolean;
  deployment: 'cloud' | 'datacenter';
  normalizedUrl: string;
  username: string | null;
  displayName: string | null;
  workspaces: Array<{ slug: string; name: string }>;
  error: string | null;
}

export async function verifyBitbucketCredentials(
  params: {
    url?: string;
    accessToken?: string;
    username?: string;
    appPassword?: string;
  },
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<VerifyBitbucketResult> {
  const rawUrl = (params.url ?? '').trim().replace(/\/+$/, '');
  const normalizedUrl = rawUrl
    ? /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`
    : 'https://api.bitbucket.org/2.0';
  const isCloud = /bitbucket\.org/i.test(normalizedUrl);
  const deployment: 'cloud' | 'datacenter' = isCloud ? 'cloud' : 'datacenter';

  const token = params.accessToken?.trim() ?? '';
  const username = params.username?.trim() ?? '';
  const appPassword = params.appPassword?.trim() ?? '';

  let authHeader = '';
  if (token) {
    authHeader = `Bearer ${token}`;
  } else if (username && appPassword) {
    const encoded = Buffer.from(`${username}:${appPassword}`, 'utf8').toString(
      'base64',
    );
    authHeader = `Basic ${encoded}`;
  } else {
    return {
      ok: false,
      deployment,
      normalizedUrl,
      username: null,
      displayName: null,
      workspaces: [],
      error: isCloud
        ? 'Provide either BITBUCKET_ACCESS_TOKEN or both BITBUCKET_USERNAME and BITBUCKET_APP_PASSWORD.'
        : 'Provide BITBUCKET_ACCESS_TOKEN (HTTP Access Token / PAT) from your Bitbucket Server profile.',
    };
  }

  const headers = {
    Authorization: authHeader,
    Accept: 'application/json',
  };

  try {
    if (!isCloud) {
      const origin = new URL(normalizedUrl).origin;
      const projRes = await fetchImpl(
        `${origin}/rest/api/1.0/projects?limit=25`,
        { headers, signal: AbortSignal.timeout(8000) },
      );
      if (!projRes.ok) {
        return {
          ok: false,
          deployment,
          normalizedUrl: origin,
          username: null,
          displayName: null,
          workspaces: [],
          error: `Bitbucket Server API HTTP ${projRes.status}`,
        };
      }
      const projJson = (await projRes.json()) as {
        values?: Array<{ key?: string; name?: string }>;
      };
      const workspaces = (projJson.values ?? [])
        .filter((p): p is { key: string; name?: string } => Boolean(p.key))
        .map((p) => ({ slug: p.key, name: p.name ?? p.key }));

      return {
        ok: true,
        deployment,
        normalizedUrl: origin,
        username: username || null,
        displayName: null,
        workspaces,
        error: null,
      };
    }

    const wsRes = await fetchImpl(
      'https://api.bitbucket.org/2.0/workspaces?pagelen=20',
      { headers, signal: AbortSignal.timeout(8000) },
    );
    if (!wsRes.ok) {
      return {
        ok: false,
        deployment,
        normalizedUrl,
        username: null,
        displayName: null,
        workspaces: [],
        error: `Bitbucket API HTTP ${wsRes.status}`,
      };
    }

    const wsJson = (await wsRes.json()) as {
      values?: Array<{ slug?: string; name?: string }>;
    };
    const workspaces = (wsJson.values ?? [])
      .filter((w): w is { slug: string; name?: string } => Boolean(w.slug))
      .map((w) => ({ slug: w.slug, name: w.name ?? w.slug }));

    let resolvedUsername: string | null = username || null;
    let displayName: string | null = null;
    try {
      const userRes = await fetchImpl('https://api.bitbucket.org/2.0/user', {
        headers,
        signal: AbortSignal.timeout(5000),
      });
      if (userRes.ok) {
        const uJson = (await userRes.json()) as {
          username?: string;
          nickname?: string;
          display_name?: string;
        };
        resolvedUsername = uJson.username ?? uJson.nickname ?? resolvedUsername;
        displayName = uJson.display_name ?? null;
      }
    } catch {
      // Repository/Workspace access tokens may not have account scope; workspaces still succeeded
    }

    return {
      ok: true,
      deployment,
      normalizedUrl,
      username: resolvedUsername,
      displayName,
      workspaces,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      deployment,
      normalizedUrl,
      username: null,
      displayName: null,
      workspaces: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface VerifyAtlassianResult {
  ok: boolean;
  deployment: 'cloud' | 'datacenter';
  accountName: string | null;
  username: string | null;
  email: string | null;
  normalizedUrl: string;
  error: string | null;
}

export async function verifyAtlassianCredentials(
  params: {
    url: string;
    username?: string;
    apiToken?: string;
    personalToken?: string;
    product?: 'jira' | 'confluence';
  },
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<VerifyAtlassianResult> {
  const rawUrl = params.url.trim().replace(/\/+$/, '');
  const username = (params.username ?? '').trim();
  const apiToken = (params.apiToken ?? '').trim();
  const personalToken = (params.personalToken ?? '').trim();
  const product = params.product ?? 'jira';

  const normalizedUrl = rawUrl
    ? /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`
    : '';

  let isCloud = true;
  if (normalizedUrl) {
    try {
      isCloud = /\.atlassian\.net$/i.test(new URL(normalizedUrl).hostname);
    } catch {
      isCloud = false;
    }
  }
  const deployment: 'cloud' | 'datacenter' = isCloud ? 'cloud' : 'datacenter';

  const bearerToken = personalToken || (!isCloud && !username ? apiToken : '');
  if (!normalizedUrl || (!bearerToken && (!username || !apiToken))) {
    return {
      ok: false,
      deployment,
      accountName: null,
      username: null,
      email: null,
      normalizedUrl,
      error: isCloud
        ? 'Enter URL, email/username, and Atlassian Cloud API token first.'
        : 'Enter Jira Server URL and Personal Access Token (PAT) first.',
    };
  }

  const authHeader = bearerToken
    ? `Bearer ${bearerToken}`
    : `Basic ${Buffer.from(`${username}:${apiToken}`, 'utf8').toString('base64')}`;

  const endpoint =
    product === 'confluence'
      ? isCloud
        ? normalizedUrl.endsWith('/wiki')
          ? `${normalizedUrl}/rest/api/user/current`
          : `${normalizedUrl}/wiki/rest/api/user/current`
        : `${normalizedUrl}/rest/api/user/current`
      : isCloud
        ? `${normalizedUrl}/rest/api/3/myself`
        : `${normalizedUrl}/rest/api/2/myself`;

  try {
    const res = await fetchImpl(endpoint, {
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return {
        ok: false,
        deployment,
        accountName: null,
        username: null,
        email: null,
        normalizedUrl,
        error: `Atlassian API HTTP ${res.status}`,
      };
    }
    const payload = (await res.json()) as {
      displayName?: string;
      publicName?: string;
      name?: string;
      username?: string;
      emailAddress?: string;
    };
    const resolvedUser = payload.name ?? payload.username ?? (username || null);
    return {
      ok: true,
      deployment,
      accountName:
        payload.displayName ?? payload.publicName ?? resolvedUser ?? 'Verified',
      username: resolvedUser,
      email: payload.emailAddress ?? (username || null),
      normalizedUrl,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      deployment,
      accountName: null,
      username: null,
      email: null,
      normalizedUrl,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
