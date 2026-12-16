import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import type { SourcePriority, SourceType } from '@virtual-office/shared-types';
import { readEnvState } from './env-store.js';

export interface KhWorkItemDto {
  id: string;
  canonical_key: string;
  cluster_key: string;
  source: 'jira' | 'bitbucket' | 'outlook';
  type: string;
  title: string;
  url: string;
  status: string;
  priority_label: string | null;
  role: string;
  updated_at: string;
  last_actor: string | null;
  score?: number;
  reasons?: string[];
  display_id?: string;
}

export interface KhSourceEventDto {
  id: string;
  source: 'jira' | 'bitbucket' | 'outlook';
  event_type: string;
  actor: string;
  summary: string;
  excerpt: string;
  url: string;
  occurred_at: string;
}

export interface KhWorkCluster {
  cluster_key: string;
  display_id: string;
  title: string;
  primary_url: string;
  status: string;
  priority_label: string | null;
  issue_type?: string | null;
  is_subtask?: boolean;
  user_state: 'active' | 'in_progress' | 'snoozed' | 'done';
  snoozed_until: string | null;
  score: number;
  reasons: string[];
  bucket: 'must_act_today' | 'prs_and_reviews' | 'waiting_blocked' | 'fyi_signals';
  items: KhWorkItemDto[];
  events: KhSourceEventDto[];
  counts: {
    jira: number;
    bitbucket: number;
    outlook: number;
    events: number;
  };
  updated_at: string;
}

export interface KhTodayBrief {
  generated_at: string;
  date: string;
  mode: string;
  sprint?: { name?: string; goal?: string | null } | null;
  ai_summary?: string | null;
  ai_model?: string | null;
  clusters: KhWorkCluster[];
  buckets: {
    must_act_today: KhWorkCluster[];
    prs_and_reviews: KhWorkCluster[];
    waiting_blocked: KhWorkCluster[];
    fyi_signals: KhWorkCluster[];
  };
  stats?: {
    total_clusters: number;
    must_act_today: number;
    prs_and_reviews: number;
    waiting_blocked: number;
    fyi_signals: number;
  };
}

export interface KhClusterNote {
  cluster_key: string;
  content: string;
  updated_at: string;
}

export function resolveKnowledgeHubUrl(envFilePath?: string): string {
  const saved = envFilePath ? readEnvState(envFilePath).values : {};
  const raw =
    process.env.KNOWLEDGE_HUB_URL?.trim() ||
    saved['KNOWLEDGE_HUB_URL']?.trim() ||
    'http://localhost:4810';
  return raw.replace(/\/+$/, '');
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const text = await res.text();
    let parsed: unknown = {};
    if (text.trim()) {
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error(`Invalid JSON from KnowledgeHub (${res.status}): ${text.slice(0, 180)}`);
      }
    }
    if (!res.ok) {
      const errMsg =
        parsed && typeof parsed === 'object' && 'error' in parsed
          ? String((parsed as { error: unknown }).error)
          : `HTTP ${res.status}`;
      throw new Error(errMsg);
    }
    return parsed as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchKnowledgeHubHealth(baseUrl: string): Promise<{
  ok: boolean;
  service?: string;
  timestamp?: string;
  error?: string;
}> {
  try {
    return await fetchJsonWithTimeout<{ ok: boolean; service?: string; timestamp?: string }>(
      `${baseUrl}/api/health`,
      {},
      2500,
    );
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function fetchKnowledgeHubBrief(baseUrl: string): Promise<{
  brief: KhTodayBrief;
  notes: Record<string, KhClusterNote>;
}> {
  const [brief, notesRes] = await Promise.all([
    fetchJsonWithTimeout<KhTodayBrief>(`${baseUrl}/api/brief`, {}, 8000),
    fetchJsonWithTimeout<{ notes?: Record<string, KhClusterNote> }>(
      `${baseUrl}/api/notes`,
      {},
      5000,
    ).catch(() => ({ notes: {} })),
  ]);
  return {
    brief,
    notes: notesRes.notes ?? {},
  };
}

function mapClusterSourceType(cluster: KhWorkCluster): SourceType {
  if (cluster.counts.jira > 0 || cluster.cluster_key.startsWith('jira:')) {
    return 'jira';
  }
  if (cluster.counts.bitbucket > 0 || cluster.cluster_key.startsWith('bb:')) {
    return 'bitbucket';
  }
  return 'outlook';
}

function mapClusterPriority(cluster: KhWorkCluster): SourcePriority {
  const p = (cluster.priority_label ?? '').toLowerCase();
  if (p.includes('critical') || p.includes('blocker') || cluster.score >= 90) {
    return 'urgent';
  }
  if (p.includes('high') || cluster.score >= 70) {
    return 'high';
  }
  if (p.includes('low') || cluster.score < 30) {
    return 'low';
  }
  return 'normal';
}

export async function syncKnowledgeHubToLocalDb(
  db: VirtualOfficeDb,
  baseUrl: string,
  options: { triggerUpstreamSync?: boolean } = {},
): Promise<{
  ok: boolean;
  baseUrl: string;
  syncedCount: number;
  brief: KhTodayBrief;
  notes: Record<string, KhClusterNote>;
}> {
  if (options.triggerUpstreamSync) {
    await fetchJsonWithTimeout<unknown>(
      `${baseUrl}/api/sync`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      25000,
    );
  }

  const { brief, notes } = await fetchKnowledgeHubBrief(baseUrl);
  const clusters = Array.isArray(brief.clusters) ? brief.clusters : [];

  for (const cluster of clusters) {
    const sourceType = mapClusterSourceType(cluster);
    const itemLines = cluster.items
      .slice(0, 8)
      .map((i) => `- [${i.source.toUpperCase()} · ${i.status}] ${i.title} (${i.url})`);
    const eventLines = cluster.events
      .slice(0, 6)
      .map((e) => `- ${e.actor || e.source}: ${e.summary}${e.excerpt ? ` — ${e.excerpt}` : ''}`);
    const note = notes[cluster.cluster_key]?.content;

    const summary = [
      `[${cluster.bucket}] Score ${cluster.score}`,
      cluster.reasons.length > 0 ? `Reasons: ${cluster.reasons.join(', ')}` : '',
      `Counts: Jira ${cluster.counts.jira}, Bitbucket ${cluster.counts.bitbucket}, Outlook ${cluster.counts.outlook}`,
    ]
      .filter(Boolean)
      .join(' · ');

    const contentText = [
      summary,
      note ? `\nPersonal Note:\n${note}` : '',
      itemLines.length > 0 ? `\nLinked Items:\n${itemLines.join('\n')}` : '',
      eventLines.length > 0 ? `\nRecent Signals:\n${eventLines.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    db.sourceItems.upsert({
      sourceType,
      itemKind: 'knowledge-hub-cluster',
      externalId: `kh:${cluster.cluster_key}`,
      title: `${cluster.display_id}: ${cluster.title}`,
      subtitle: `${cluster.bucket} · ${cluster.user_state} · score ${cluster.score}`,
      status: cluster.status,
      priority: mapClusterPriority(cluster),
      author: cluster.events[0]?.actor ?? '',
      assignee: '',
      projectOrSpace: cluster.display_id.split('-')[0] ?? 'KH',
      sourceUrl: cluster.primary_url,
      summary,
      contentText,
      tags: ['knowledge-hub', cluster.bucket, ...cluster.reasons.slice(0, 5)],
      metadata: {
        origin: 'knowledge-hub',
        clusterKey: cluster.cluster_key,
        displayId: cluster.display_id,
        bucket: cluster.bucket,
        score: cluster.score,
        userState: cluster.user_state,
        counts: cluster.counts,
      },
      sourceUpdatedAt: cluster.updated_at,
    });
  }

  db.sourceItems.recordSyncRun({
    sourceType: 'workspace',
    ok: true,
    itemCount: clusters.length,
    accountLabel: 'KnowledgeHub Bridge',
    sourceBaseUrl: baseUrl,
    lastError: null,
  });

  return {
    ok: true,
    baseUrl,
    syncedCount: clusters.length,
    brief,
    notes,
  };
}

export async function updateKnowledgeHubClusterState(
  baseUrl: string,
  clusterKey: string,
  userState: 'active' | 'in_progress' | 'snoozed' | 'done',
  snoozedUntil?: string | null,
): Promise<KhTodayBrief> {
  return fetchJsonWithTimeout<KhTodayBrief>(
    `${baseUrl}/api/clusters/${encodeURIComponent(clusterKey)}/state`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_state: userState, snoozed_until: snoozedUntil ?? null }),
    },
    8000,
  );
}

export async function saveKnowledgeHubClusterNote(
  baseUrl: string,
  clusterKey: string,
  content: string,
): Promise<{ cluster_key: string; note: KhClusterNote | null }> {
  return fetchJsonWithTimeout<{ cluster_key: string; note: KhClusterNote | null }>(
    `${baseUrl}/api/clusters/${encodeURIComponent(clusterKey)}/note`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    },
    8000,
  );
}

export async function askKnowledgeHubWorkGraph(
  baseUrl: string,
  question: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
): Promise<{ response: string; status?: unknown }> {
  return fetchJsonWithTimeout<{ response: string; status?: unknown }>(
    `${baseUrl}/api/ai/ask`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history }),
    },
    30000,
  );
}

export async function generateKnowledgeHubRequirementMd(
  baseUrl: string,
  clusterKey: string,
  useAi = false,
): Promise<{ requirement: { markdown?: string; title?: string; [key: string]: unknown } }> {
  return fetchJsonWithTimeout<{
    requirement: { markdown?: string; title?: string; [key: string]: unknown };
  }>(
    `${baseUrl}/api/ai/requirement-md`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cluster_key: clusterKey, use_ai: useAi }),
    },
    30000,
  );
}

export async function syncKnowledgeHubSingleTicket(
  baseUrl: string,
  ticketId: string,
): Promise<{ brief?: KhTodayBrief; [key: string]: unknown }> {
  return fetchJsonWithTimeout<{ brief?: KhTodayBrief; [key: string]: unknown }>(
    `${baseUrl}/api/sync/ticket`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket_id: ticketId }),
    },
    20000,
  );
}
