import {
  Badge,
  Button,
  SecretField,
  SelectField,
  StatusBanner,
  SurfaceCard,
  TextField,
} from '@virtual-office/ui-kit';
import { FolderCheck, Loader2, RefreshCw, RotateCcw, Save, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useHqStore } from '../../store/hqStore.js';

interface OmniRouteProbe {
  loading: boolean;
  ok: boolean | null;
  latencyMs: number | null;
  models: Array<{ id: string; ownedBy: string }>;
  error: string | null;
}

export function EnvSettingsView() {
  const envState = useHqStore((s) => s.envState);
  const envSaving = useHqStore((s) => s.envSaving);
  const fetchEnv = useHqStore((s) => s.fetchEnv);
  const saveEnv = useHqStore((s) => s.saveEnv);
  const pushToast = useHqStore((s) => s.pushToast);

  const [draft, setDraft] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [probe, setProbe] = useState<OmniRouteProbe>({
    loading: false,
    ok: null,
    latencyMs: null,
    models: [],
    error: null,
  });
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'danger';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!envState) void fetchEnv();
  }, [envState, fetchEnv]);

  useEffect(() => {
    if (envState) setDraft({ ...envState.values });
  }, [envState]);

  const runOmniRouteProbe = async () => {
    setProbe((p) => ({ ...p, loading: true, error: null }));
    try {
      const res = await fetch('/api/omniroute/status');
      const data = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number | null;
        models?: Array<{ id: string; ownedBy: string }>;
        error?: string | null;
      };
      setProbe({
        loading: false,
        ok: Boolean(data.ok),
        latencyMs: data.latencyMs ?? null,
        models: Array.isArray(data.models) ? data.models : [],
        error: data.error ?? null,
      });
    } catch (err) {
      setProbe({
        loading: false,
        ok: false,
        latencyMs: null,
        models: [],
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const dirtyKeys = useMemo(() => {
    if (!envState) return [];
    return Object.keys(draft).filter((k) => (draft[k] ?? '') !== (envState.values[k] ?? ''));
  }, [draft, envState]);

  const filteredGroups = useMemo(() => {
    if (!envState) return [];
    const q = search.trim().toLowerCase();
    return envState.groups
      .map((group) => ({
        group,
        fields: envState.fields.filter((f) => {
          if (f.group !== group.id) return false;
          if (!q) return true;
          return `${f.key} ${f.label} ${f.description}`.toLowerCase().includes(q);
        }),
      }))
      .filter((entry) => entry.fields.length > 0);
  }, [envState, search]);

  const handleSave = useCallback(async () => {
    if (!envState) return;
    setFeedback(null);
    const res = await saveEnv(draft);
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `Saved ${res.updatedKeys.length} setting(s) to ${envState.envFilePath}.`,
      });
      pushToast('Environment saved', 'success');
    } else {
      setFeedback({
        type: 'danger',
        message: res.error ?? 'Failed to save .env settings.',
      });
    }
  }, [draft, envState, pushToast, saveEnv]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
        if (dirtyKeys.length > 0 && !envSaving) {
          e.preventDefault();
          void handleSave();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dirtyKeys.length, envSaving, handleSave]);

  if (!envState) {
    return (
      <SurfaceCard
        elevation="subtle"
        padding="lg"
        className="flex items-center justify-center py-16 text-sm text-[var(--vo-ink-muted)]"
      >
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--vo-brand)]" />
        Loading environment configuration...
      </SurfaceCard>
    );
  }

  const applyLocalPaths = () => {
    const root = envState.workspaceRoot.replace(/\\/g, '/').replace(/\/+$/, '');
    setDraft((prev) => ({
      ...prev,
      VIRTUAL_OFFICE_DATA_DIR: `${root}/data`,
      VIRTUAL_OFFICE_DB_PATH: `${root}/data/virtual-office.db`,
    }));
    pushToast('Filled local absolute paths', 'info');
  };

  return (
    <div className="vo-fade-up mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] p-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="vo-display text-xl font-bold text-[var(--vo-ink)]">
              Environment (.env)
            </h1>
            <Badge tone={envState.exists ? 'success' : 'warning'} dot>
              {envState.exists ? 'Configured' : 'Missing .env'}
            </Badge>
            {dirtyKeys.length > 0 ? <Badge tone="info">{dirtyKeys.length} unsaved</Badge> : null}
          </div>
          <p className="mt-1 font-mono text-xs text-[var(--vo-ink-muted)]">
            {envState.envFilePath}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={dirtyKeys.length === 0 || envSaving}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => {
              setDraft({ ...envState.values });
              setFeedback(null);
            }}
          >
            Reset
          </Button>
          <Button
            variant="brand"
            size="sm"
            loading={envSaving}
            disabled={dirtyKeys.length === 0}
            leftIcon={<Save className="h-3.5 w-3.5" />}
            onClick={() => void handleSave()}
          >
            Save Changes
          </Button>
        </div>
      </div>

      {feedback ? <StatusBanner tone={feedback.type}>{feedback.message}</StatusBanner> : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[240px] flex-1">
          <TextField
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search env keys or descriptions..."
            leftIcon={<Search className="h-4 w-4 text-[var(--vo-ink-faint)]" />}
          />
        </div>
      </div>

      <div className="space-y-4">
        {filteredGroups.map(({ group, fields }) => (
          <SurfaceCard key={group.id} elevation="subtle" padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vo-border)] pb-3">
              <div>
                <h2 className="vo-display text-sm font-bold text-[var(--vo-ink)]">{group.title}</h2>
                <p className="vo-content-font mt-0.5 text-xs text-[var(--vo-ink-muted)]">
                  {group.description}
                </p>
              </div>
              {group.id === 'core' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<FolderCheck className="h-3.5 w-3.5" />}
                  onClick={applyLocalPaths}
                >
                  Use Local Paths
                </Button>
              ) : null}
              {group.id === 'omniroute' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={probe.loading}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => void runOmniRouteProbe()}
                >
                  Test Gateway
                </Button>
              ) : null}
            </div>

            {group.id === 'omniroute' && probe.ok !== null ? (
              <div className="space-y-2 rounded-lg border border-[var(--vo-border)] bg-[var(--vo-surface-inset)] p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={probe.ok ? 'success' : 'danger'} dot>
                    {probe.ok ? 'Gateway Online' : 'Gateway Offline'}
                  </Badge>
                  {typeof probe.latencyMs === 'number' ? (
                    <span className="font-mono text-[11px] text-[var(--vo-ink-muted)] tabular-nums">
                      {probe.latencyMs}ms
                    </span>
                  ) : null}
                  {probe.error ? (
                    <span className="text-[var(--vo-danger)]">{probe.error}</span>
                  ) : null}
                </div>
                {probe.models.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {probe.models.slice(0, 12).map((m) => {
                      const active = draft['OMNIROUTE_DEFAULT_MODEL'] === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              OMNIROUTE_DEFAULT_MODEL: m.id,
                            }))
                          }
                          className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[11px] transition ${
                            active
                              ? 'bg-[#4156f6] text-white'
                              : 'bg-[var(--vo-control-bg)] text-[var(--vo-ink-secondary)] hover:bg-[var(--vo-control-hover)]'
                          }`}
                        >
                          {m.id}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {fields.map((field) => {
                const value = draft[field.key] ?? '';
                const onChange = (next: string) =>
                  setDraft((prev) => ({ ...prev, [field.key]: next }));
                const hint =
                  field.howToGet && field.howToGet !== field.description
                    ? `${field.description} — ${field.howToGet}`
                    : field.description;
                if (field.options && field.options.length > 0) {
                  return (
                    <SelectField
                      key={field.key}
                      label={`${field.label} (${field.key})`}
                      hint={hint}
                      value={value}
                      options={field.options.map((opt) => ({ value: opt, label: opt }))}
                      onChange={(e) => onChange(e.target.value)}
                    />
                  );
                }
                return field.secret ? (
                  <SecretField
                    key={field.key}
                    label={`${field.label} (${field.key})`}
                    hint={hint}
                    value={value}
                    placeholder={field.placeholder}
                    onChange={(e) => onChange(e.target.value)}
                  />
                ) : (
                  <TextField
                    key={field.key}
                    label={`${field.label} (${field.key})`}
                    hint={hint}
                    value={value}
                    placeholder={field.placeholder}
                    monospace
                    onChange={(e) => onChange(e.target.value)}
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
