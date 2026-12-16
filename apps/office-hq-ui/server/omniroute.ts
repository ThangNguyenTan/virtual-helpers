import { readEnvState } from './env-store.js';

export interface OmniRouteConfig {
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  dashboardUrl: string;
  timeoutMs: number;
}

export interface OmniRouteModelInfo {
  id: string;
  ownedBy: string;
}

export interface OmniRouteStatusResult {
  ok: boolean;
  configured: boolean;
  baseUrl: string;
  dashboardUrl: string;
  defaultModel: string;
  latencyMs: number | null;
  models: OmniRouteModelInfo[];
  error: string | null;
}

export interface OmniRouteChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OmniRouteChatResult {
  reply: string;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs: number;
}

export function normalizeOmniRouteBaseUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return 'http://127.0.0.1:20128/v1';
  }
  try {
    const parsed = new URL(trimmed);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (!pathname || pathname === '') {
      parsed.pathname = '/v1';
      return parsed.toString().replace(/\/+$/, '');
    }
    return trimmed;
  } catch {
    return trimmed.endsWith('/v1') ? trimmed : `${trimmed}/v1`;
  }
}

export function resolveOmniRouteConfig(envFilePath: string): OmniRouteConfig {
  const env = readEnvState(envFilePath).values;
  const rawBase =
    env['OMNIROUTE_BASE_URL']?.trim() ||
    process.env.OMNIROUTE_BASE_URL?.trim() ||
    'http://127.0.0.1:20128/v1';
  const apiKey =
    env['OMNIROUTE_API_KEY']?.trim() ||
    process.env.OMNIROUTE_API_KEY?.trim() ||
    '';
  const defaultModel =
    env['OMNIROUTE_DEFAULT_MODEL']?.trim() ||
    process.env.OMNIROUTE_DEFAULT_MODEL?.trim() ||
    'auto';
  const dashboardUrl = (
    env['OMNIROUTE_DASHBOARD_URL']?.trim() ||
    process.env.OMNIROUTE_DASHBOARD_URL?.trim() ||
    'http://127.0.0.1:20128'
  ).replace(/\/+$/, '');
  const rawTimeout = Number(
    env['OMNIROUTE_TIMEOUT_MS']?.trim() ||
      process.env.OMNIROUTE_TIMEOUT_MS?.trim() ||
      '30000',
  );
  const timeoutMs =
    Number.isFinite(rawTimeout) && rawTimeout >= 1000 ? rawTimeout : 30000;

  return {
    baseUrl: normalizeOmniRouteBaseUrl(rawBase),
    apiKey,
    defaultModel,
    dashboardUrl,
    timeoutMs,
  };
}

export async function testOmniRouteConnection(
  config: Pick<
    OmniRouteConfig,
    'baseUrl' | 'apiKey' | 'timeoutMs' | 'dashboardUrl' | 'defaultModel'
  >,
): Promise<OmniRouteStatusResult> {
  const baseUrl = normalizeOmniRouteBaseUrl(config.baseUrl);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (config.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }

  const started = Date.now();
  try {
    const response = await fetch(`${baseUrl}/models`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    const latencyMs = Date.now() - started;

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      return {
        ok: false,
        configured: Boolean(config.baseUrl.trim()),
        baseUrl,
        dashboardUrl: config.dashboardUrl,
        defaultModel: config.defaultModel,
        latencyMs,
        models: [],
        error: `HTTP ${response.status}${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`,
      };
    }

    const payload = (await response.json()) as {
      data?: Array<{ id?: string; owned_by?: string }>;
      models?: Array<{ id?: string; owned_by?: string }>;
    };
    const rawList = Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(payload.models)
        ? payload.models
        : [];
    const models: OmniRouteModelInfo[] = rawList
      .filter((m): m is { id: string; owned_by?: string } =>
        Boolean(m && typeof m.id === 'string' && m.id.trim().length > 0),
      )
      .map((m) => ({
        id: m.id,
        ownedBy: m.owned_by ?? 'omniroute',
      }));

    return {
      ok: true,
      configured: true,
      baseUrl,
      dashboardUrl: config.dashboardUrl,
      defaultModel: config.defaultModel,
      latencyMs,
      models,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      configured: Boolean(config.baseUrl.trim()),
      baseUrl,
      dashboardUrl: config.dashboardUrl,
      defaultModel: config.defaultModel,
      latencyMs: Date.now() - started,
      models: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

const PREFERRED_FALLBACK_MODELS = [
  'antigravity/claude-sonnet-5-5-low',
  'antigravity/gemini-3-flash',
  'antigravity/claude-sonnet-5-5-medium',
  'ddgw/gpt-5.4-mini',
];

async function callCompletionOnce(
  baseUrl: string,
  headers: Record<string, string>,
  model: string,
  params: {
    messages: OmniRouteChatMessage[];
    temperature?: number;
    maxTokens?: number;
  },
  timeoutMs: number,
): Promise<OmniRouteChatResult> {
  const started = Date.now();
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      messages: params.messages,
      ...(params.temperature !== undefined
        ? { temperature: params.temperature }
        : {}),
      ...(params.maxTokens !== undefined
        ? { max_tokens: params.maxTokens }
        : {}),
    }),
  });
  const latencyMs = Date.now() - started;

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `OmniRoute returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 220)}` : ''}`,
    );
  }

  const payload = (await response.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };

  const reply = payload.choices?.[0]?.message?.content?.trim() ?? '';
  const promptTokens = payload.usage?.prompt_tokens ?? 0;
  const completionTokens = payload.usage?.completion_tokens ?? 0;
  const totalTokens =
    payload.usage?.total_tokens ?? promptTokens + completionTokens;

  return {
    reply,
    model: payload.model ?? model,
    usage: {
      promptTokens,
      completionTokens,
      totalTokens,
    },
    latencyMs,
  };
}

export async function chatWithOmniRoute(
  config: OmniRouteConfig,
  params: {
    model?: string;
    messages: OmniRouteChatMessage[];
    temperature?: number;
    maxTokens?: number;
  },
): Promise<OmniRouteChatResult> {
  const baseUrl = normalizeOmniRouteBaseUrl(config.baseUrl);
  const targetModel = params.model?.trim() || config.defaultModel || 'auto';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (config.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }

  let primaryError: Error | null = null;
  try {
    const primary = await callCompletionOnce(
      baseUrl,
      headers,
      targetModel,
      params,
      config.timeoutMs,
    );
    if (primary.reply) {
      return primary;
    }
  } catch (err) {
    primaryError = err instanceof Error ? err : new Error(String(err));
  }

  // Self-healing fallback when auto/* or broken providers (e.g. cfp/*) fail
  const shouldFallback =
    targetModel === 'auto' ||
    targetModel.startsWith('auto/') ||
    targetModel.startsWith('cfp/') ||
    primaryError !== null;

  if (shouldFallback) {
    const status = await testOmniRouteConnection(config).catch(() => null);
    const availableIds = new Set((status?.models ?? []).map((m) => m.id));
    const candidates: string[] = [];
    for (const pref of PREFERRED_FALLBACK_MODELS) {
      if (pref !== targetModel && (availableIds.size === 0 || availableIds.has(pref))) {
        candidates.push(pref);
      }
    }
    for (const m of status?.models ?? []) {
      if (
        m.id.startsWith('antigravity/') &&
        !m.id.includes('image') &&
        m.id !== targetModel &&
        !candidates.includes(m.id)
      ) {
        candidates.push(m.id);
        if (candidates.length >= 6) break;
      }
    }

    for (const candidate of candidates) {
      try {
        const res = await callCompletionOnce(
          baseUrl,
          headers,
          candidate,
          params,
          config.timeoutMs,
        );
        if (res.reply) {
          return res;
        }
      } catch {
        // try next fallback candidate
      }
    }
  }

  if (primaryError) {
    throw primaryError;
  }
  throw new Error('OmniRoute returned an empty completion.');
}
