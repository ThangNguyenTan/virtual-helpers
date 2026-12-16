import {
  type AgyChecklistStepDto,
  type AgyToolCallDto,
  type AgyTranscriptDto,
  type AgyTranscriptEntryDto,
  useHqStore,
} from '@virtual-office/hq-state';
import { MarkdownContent } from '@virtual-office/ui-kit';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Globe,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  RefreshCw,
  Send,
  Square,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

function formatTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function ToolIcon({ name }: { name: string }) {
  if (name === 'run_command' || name === 'manage_task') {
    return <Terminal className="h-3.5 w-3.5 shrink-0 text-[#0075DE]" />;
  }
  if (name === 'read_file') {
    return <FileText className="h-3.5 w-3.5 shrink-0 text-[#615D59]" />;
  }
  if (name === 'edit_file' || name === 'write_file') {
    return <Pencil className="h-3.5 w-3.5 shrink-0 text-[#DD5B00]" />;
  }
  if (name === 'update_steps') {
    return <ListChecks className="h-3.5 w-3.5 shrink-0 text-[#1AAE39]" />;
  }
  if (name === 'search_web') {
    return <Globe className="h-3.5 w-3.5 shrink-0 text-[#0075DE]" />;
  }
  return <Wrench className="h-3.5 w-3.5 shrink-0 text-[#615D59]" />;
}

function ChecklistView({ steps }: { steps: AgyChecklistStepDto[] }) {
  return (
    <div className="space-y-1">
      {steps.map((s, idx) => (
        <div
          key={`${idx}-${s.title}`}
          className="flex items-center gap-2 text-[11px] leading-snug"
        >
          {s.status === 'done' ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1AAE39]" />
          ) : s.status === 'in_progress' ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#0075DE]" />
          ) : s.status === 'failed' ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#C13515]" />
          ) : (
            <Circle className="h-3.5 w-3.5 shrink-0 text-[#A39E98]" />
          )}
          <span
            className={
              s.status === 'done'
                ? 'text-[#615D59] line-through'
                : s.status === 'in_progress'
                  ? 'font-semibold text-[#191919]'
                  : 'text-[#31302E]'
            }
          >
            {s.title}
          </span>
        </div>
      ))}
    </div>
  );
}

function ToolCallCard({ call }: { call: AgyToolCallDto }) {
  const [open, setOpen] = useState(false);
  const argEntries = Object.entries(call.args).filter(
    ([, val]) => val !== undefined && val !== '',
  );
  const hasDetails = Boolean(call.output) || argEntries.length > 0;

  return (
    <div className="overflow-hidden rounded-xl bg-[#EFEDE8]">
      <button
        type="button"
        onClick={() => hasDetails && setOpen((v) => !v)}
        disabled={!hasDetails}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-[11px] transition hover:bg-black/[0.04] disabled:cursor-default"
      >
        <div className="flex min-w-0 items-center gap-2">
          <ToolIcon name={call.name} />
          <span className="shrink-0 font-mono font-semibold text-[#191919]">
            {call.name}
          </span>
          <span className="truncate font-mono text-[#615D59]">
            {call.summary}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {call.status === 'RUNNING' ? (
            <Loader2 className="h-3 w-3 animate-spin text-[#0075DE]" />
          ) : call.status === 'ERROR' ? (
            <span className="h-2 w-2 rounded-full bg-[#C13515]" title="Error" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-[#1AAE39]" title="Done" />
          )}
          {hasDetails ? (
            open ? (
              <ChevronDown className="h-3.5 w-3.5 text-[#615D59]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-[#615D59]" />
            )
          ) : null}
        </div>
      </button>

      {open && hasDetails ? (
        <div className="space-y-2 bg-black/[0.03] px-3 py-2.5 text-[11px]">
          {argEntries.length > 0 ? (
            <div className="space-y-1">
              {argEntries.map(([k, v]) => (
                <div key={k} className="font-mono leading-relaxed">
                  <span className="font-semibold text-[#615D59]">{k}: </span>
                  <span className="break-all whitespace-pre-wrap text-[#191919]">
                    {v.length > 600 ? `${v.slice(0, 600)}...` : v}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {call.output ? (
            <pre className="max-h-64 overflow-auto rounded-lg bg-[#191919] p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-[#F6F5F4]">
              {call.output}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ThinkingBlock({ thinking }: { thinking: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="overflow-hidden rounded-xl bg-[#EFEDE8]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-[11px] font-medium text-[#615D59] transition hover:bg-black/[0.04] hover:text-[#191919]"
      >
        <span className="inline-flex items-center gap-1.5">
          <Brain className="h-3.5 w-3.5 text-[#615D59]" />
          <span>Thinking · {thinking.length.toLocaleString('en-US')} chars</span>
        </span>
        {open ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
      </button>
      {open ? (
        <div className="px-3 pb-2.5 text-[11px] leading-relaxed whitespace-pre-wrap text-[#31302E]">
          {thinking}
        </div>
      ) : null}
    </div>
  );
}

function SystemEventRow({ entry }: { entry: AgyTranscriptEntryDto }) {
  const [open, setOpen] = useState(false);

  if (entry.kind === 'error') {
    return (
      <div className="rounded-xl bg-[#FFF1F2] px-3 py-2 text-xs text-[#C13515]">
        <div className="flex items-center justify-between gap-2 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            Step {entry.stepIndex} Error
          </span>
          <span className="font-mono text-[10px]">
            {formatTime(entry.createdAt)}
          </span>
        </div>
        <p className="mt-1 whitespace-pre-wrap">{entry.content}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg bg-black/[0.04]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] text-[#615D59] hover:text-[#191919]"
      >
        <span className="truncate font-mono">
          {entry.systemLabel ?? 'System event'} · #{entry.stepIndex}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px]">
          {formatTime(entry.createdAt)}
          {open ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
        </span>
      </button>
      {open ? (
        <pre className="max-h-52 overflow-auto px-2.5 pb-2 font-mono text-[10px] leading-relaxed whitespace-pre-wrap text-[#31302E]">
          {entry.content}
        </pre>
      ) : null}
    </div>
  );
}

export function AgentChatSidebar() {
  const {
    realAgents,
    selectedVillageAgentId,
    chatDrawerOpen,
    agentChatMessages,
    agentChatSending,
    agentChatError,
    agyTranscripts,
    agyTranscriptLoading,
    agyTranscriptLimits,
    agyActiveTurns,
    agyPendingPrompts,
    agyStreamConnected,
    closeAgentChat,
    sendVillageAgentMessage,
    cancelAgyTurn,
    fetchAgyTranscript,
    applyAgyTranscriptStream,
    setAgyTurnState,
    setAgyStreamConnected,
  } = useHqStore();

  const [draft, setDraft] = useState('');
  const [expandedWidth, setExpandedWidth] = useState(false);
  const [showToolsAndThinking, setShowToolsAndThinking] = useState(true);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollBottomRef = useRef(true);

  const agent =
    realAgents.find((a) => a.id === selectedVillageAgentId) ?? null;
  const convId = agent?.conversationId;
  const transcript = convId ? agyTranscripts[convId] : undefined;
  const activeTurn = convId ? agyActiveTurns[convId] ?? null : null;
  const pendingPrompt = convId ? agyPendingPrompts[convId] ?? null : null;
  const streamConnected = convId ? Boolean(agyStreamConnected[convId]) : false;
  const currentLimit = convId ? agyTranscriptLimits[convId] ?? 80 : 80;
  const sqliteMessages = agent ? agentChatMessages[agent.id] ?? [] : [];
  const workspaceDir = transcript?.workspaceDir ?? agent?.workspaceDir;
  const workspaceName = workspaceDir
    ? workspaceDir.split(/[\\/]/).filter(Boolean).pop() ?? workspaceDir
    : null;

  // Use transcript.jsonl as the single authoritative 2-way timeline when available
  const fallbackLocalMessages = useMemo(() => {
    if (transcript?.exists) return [];
    return sqliteMessages;
  }, [sqliteMessages, transcript?.exists]);

  // Reset scroll flag when switching agents
  useEffect(() => {
    shouldScrollBottomRef.current = true;
  }, [agent?.id]);

  // Real-time 2-way SSE stream (fs.watch + turn state events)
  useEffect(() => {
    if (!chatDrawerOpen || !convId) return;
    const url = `/api/agy/transcript/${encodeURIComponent(convId)}/stream?limit=${currentLimit}`;
    const es = new EventSource(url);

    es.onopen = () => {
      setAgyStreamConnected(convId, true);
    };
    es.onerror = () => {
      setAgyStreamConnected(convId, false);
    };
    es.addEventListener('transcript', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as AgyTranscriptDto;
        applyAgyTranscriptStream(convId, data);
      } catch {
        // Ignore malformed SSE event
      }
    });
    es.addEventListener('turn', (ev) => {
      try {
        const turn = JSON.parse((ev as MessageEvent).data);
        setAgyTurnState(convId, turn);
      } catch {
        // Ignore malformed SSE event
      }
    });

    return () => {
      setAgyStreamConnected(convId, false);
      es.close();
    };
  }, [
    chatDrawerOpen,
    convId,
    currentLimit,
    applyAgyTranscriptStream,
    setAgyTurnState,
    setAgyStreamConnected,
  ]);

  // Smart auto-scroll to bottom
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    if (shouldScrollBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      shouldScrollBottomRef.current = false;
    }
  }, [
    transcript?.entries.length,
    transcript?.totalSteps,
    fallbackLocalMessages.length,
    pendingPrompt?.sentAtMs,
    activeTurn?.running,
    agentChatSending,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && chatDrawerOpen) {
        closeAgentChat();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatDrawerOpen, closeAgentChat]);

  if (!chatDrawerOpen || !agent) {
    return null;
  }

  const handleScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldScrollBottomRef.current = distanceFromBottom < 120;
  };

  const handleSend = async (text = draft) => {
    const trimmed = text.trim();
    if (!trimmed || agentChatSending) return;
    if (text === draft) setDraft('');
    shouldScrollBottomRef.current = true;
    await sendVillageAgentMessage(agent.id, trimmed);
  };

  const checklist = transcript?.latestChecklist ?? [];
  const doneChecklistCount = checklist.filter((s) => s.status === 'done').length;

  return (
    <aside
      className={`vo-rail flex h-[calc(100vh-61px)] shrink-0 flex-col transition-all duration-150 ${
        expandedWidth ? 'w-[680px]' : 'w-[480px]'
      }`}
      aria-label="Antigravity Session Terminal"
    >
      {/* Header */}
      <div className="p-3.5 pb-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/[0.05] p-0.5">
              <img
                src={`/assets/stardew-villagers/portraits/${agent.spriteId}-portrait.png`}
                alt={agent.name}
                width={36}
                height={36}
                className="h-full w-full object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-[13px] font-bold text-[#191919]">
                  {agent.name}
                </h2>
                {(() => {
                  const isWorking =
                    agentChatSending ||
                    Boolean(activeTurn?.running) ||
                    Boolean(transcript?.isRunning) ||
                    agent.status === 'working';
                  const badgeCls = isWorking
                    ? 'bg-[#1AAE39]/15 text-[#137A29]'
                    : agent.status === 'input'
                      ? 'bg-[#F59E0B]/18 text-[#92400E]'
                      : agent.status === 'alert'
                        ? 'bg-[#C13515]/15 text-[#C13515]'
                        : 'bg-[#62AEF0]/18 text-[#005BAB]';
                  const dotCls = isWorking
                    ? 'animate-pulse bg-[#1AAE39]'
                    : agent.status === 'input'
                      ? 'animate-pulse bg-[#F59E0B]'
                      : agent.status === 'alert'
                        ? 'bg-[#C13515]'
                        : 'bg-[#0075DE]';
                  const label = isWorking
                    ? 'Working'
                    : agent.status === 'input'
                      ? 'Ask Question'
                      : agent.status === 'alert'
                        ? 'Error'
                        : 'Active';
                  return (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${badgeCls}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
                      {label}
                    </span>
                  );
                })()}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#615D59]">
                {convId ? <span>{convId.slice(0, 8)}</span> : null}
                {workspaceName ? (
                  <>
                    <span>·</span>
                    <span
                      title={workspaceDir}
                      className="inline-flex items-center gap-1"
                    >
                      <FolderOpen className="h-3 w-3" />
                      {workspaceName}
                    </span>
                  </>
                ) : null}
                {transcript?.latestModel ? (
                  <>
                    <span>·</span>
                    <span>{transcript.latestModel}</span>
                  </>
                ) : null}
                {transcript?.totalSteps ? (
                  <>
                    <span>·</span>
                    <span>{transcript.totalSteps} steps</span>
                  </>
                ) : null}
                {streamConnected ? (
                  <>
                    <span>·</span>
                    <span className="text-[#137A29]">2-Way Live</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setShowToolsAndThinking((v) => !v)}
              aria-label={
                showToolsAndThinking
                  ? 'Hide tool calls and thinking'
                  : 'Show tool calls and thinking'
              }
              title={
                showToolsAndThinking
                  ? 'Hide tool calls & thinking'
                  : 'Show tool calls & thinking'
              }
              className={`vo-control cursor-pointer rounded-lg p-1.5 ${
                showToolsAndThinking ? 'text-[#0075DE]' : 'text-[#615D59]'
              }`}
            >
              {showToolsAndThinking ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setExpandedWidth((v) => !v)}
              aria-label={expandedWidth ? 'Compact width' : 'Expand width'}
              title={expandedWidth ? 'Compact width' : 'Expand width'}
              className="vo-control cursor-pointer rounded-lg p-1.5 text-[#615D59] hover:text-[#191919]"
            >
              {expandedWidth ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                convId &&
                void fetchAgyTranscript(convId, { limit: currentLimit })
              }
              aria-label="Refresh transcript"
              title="Refresh transcript"
              className="vo-control cursor-pointer rounded-lg p-1.5 text-[#615D59] hover:text-[#191919]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${agyTranscriptLoading ? 'animate-spin' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={closeAgentChat}
              aria-label="Close terminal chatbox"
              className="vo-control cursor-pointer rounded-lg p-1.5 text-[#615D59] hover:text-[#191919]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Live Checklist */}
        {checklist.length > 0 ? (
          <div className="mt-2.5 overflow-hidden rounded-xl bg-white">
            <button
              type="button"
              onClick={() => setChecklistOpen((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left text-[11px] font-semibold text-[#191919]"
            >
              <span className="inline-flex items-center gap-1.5">
                <ListChecks className="h-3.5 w-3.5 text-[#1AAE39]" />
                Task Checklist ({doneChecklistCount}/{checklist.length})
              </span>
              {checklistOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-[#615D59]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[#615D59]" />
              )}
            </button>
            {checklistOpen ? (
              <div className="px-3 pb-2.5">
                <ChecklistView steps={checklist} />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Live Terminal Feed */}
      <div
        ref={feedRef}
        onScroll={handleScroll}
        className="flex-1 space-y-3 overflow-y-auto px-3.5 py-2"
      >
        {transcript?.hasMore && convId ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                void fetchAgyTranscript(convId, {
                  limit: currentLimit + 120,
                })
              }
              className="vo-control cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-medium text-[#31302E]"
            >
              Load earlier steps (showing last {transcript.entries.length} of{' '}
              {transcript.totalEntries})
            </button>
          </div>
        ) : null}

        {agyTranscriptLoading && !transcript ? (
          <div className="vo-shadow-card flex items-center gap-2 rounded-2xl bg-white p-4 text-xs text-[#615D59]">
            <Loader2 className="h-4 w-4 animate-spin text-[#0075DE]" />
            Loading live Antigravity transcript...
          </div>
        ) : null}

        {transcript?.entries.map((entry) => {
          if (entry.kind === 'user') {
            return (
              <div key={entry.id} className="flex flex-col items-end gap-1">
                <div className="max-w-[92%] rounded-2xl rounded-br-sm bg-[#0075DE] px-3.5 py-2.5 text-xs leading-relaxed text-white">
                  <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] text-white/80">
                    <span>&gt;</span>
                    <span>Step #{entry.stepIndex}</span>
                    <span>·</span>
                    <span>{formatTime(entry.createdAt)}</span>
                  </div>
                  <div className="whitespace-pre-wrap">{entry.content}</div>
                </div>
              </div>
            );
          }

          if (
            entry.kind === 'system' ||
            entry.kind === 'checkpoint' ||
            entry.kind === 'error'
          ) {
            if (!showToolsAndThinking && entry.kind !== 'error') {
              return null;
            }
            return <SystemEventRow key={entry.id} entry={entry} />;
          }

          // Assistant turn (may have thinking, toolCalls, checklist, and/or final content)
          const hasTools = Boolean(entry.toolCalls && entry.toolCalls.length > 0);
          const hasThinking = Boolean(entry.thinking);
          const hasContent = Boolean(entry.content);
          if (
            !hasContent &&
            (!showToolsAndThinking || (!hasTools && !hasThinking))
          ) {
            return null;
          }

          return (
            <div key={entry.id} className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5 px-1 font-mono text-[10px] text-[#615D59]">
                <Terminal className="h-3 w-3 text-[#0075DE]" />
                <span>{entry.model ?? 'agy'}</span>
                <span>·</span>
                <span>#{entry.stepIndex}</span>
                {typeof entry.outputTokens === 'number' &&
                entry.outputTokens > 0 ? (
                  <>
                    <span>·</span>
                    <span>
                      {entry.outputTokens.toLocaleString('en-US')} out
                    </span>
                  </>
                ) : null}
                <span>·</span>
                <span>{formatTime(entry.createdAt)}</span>
              </div>

              {showToolsAndThinking && entry.thinking ? (
                <ThinkingBlock thinking={entry.thinking} />
              ) : null}

              {showToolsAndThinking &&
              entry.toolCalls &&
              entry.toolCalls.length > 0 ? (
                <div className="space-y-1.5">
                  {entry.toolCalls.map((tc, tcIdx) => (
                    <ToolCallCard key={`${entry.id}-tc-${tcIdx}`} call={tc} />
                  ))}
                </div>
              ) : null}

              {showToolsAndThinking &&
              entry.checklist &&
              entry.checklist.length > 0 ? (
                <div className="rounded-xl bg-white p-3">
                  <ChecklistView steps={entry.checklist} />
                </div>
              ) : null}

              {entry.content ? (
                <div className="vo-shadow-card rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-xs text-[#191919]">
                  <MarkdownContent content={entry.content} />
                </div>
              ) : null}
            </div>
          );
        })}

        {/* Fallback local messages only when no transcript exists */}
        {fallbackLocalMessages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col gap-1 ${
              m.sender === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'rounded-br-sm bg-[#0075DE] text-white'
                  : 'vo-shadow-card rounded-bl-sm bg-white text-[#191919]'
              }`}
            >
              {m.sender === 'user' ? (
                <span className="whitespace-pre-wrap">{m.content}</span>
              ) : (
                <MarkdownContent content={m.content} />
              )}
            </div>
            <span className="font-mono text-[10px] text-[#615D59]">
              {m.sender === 'user'
                ? 'You'
                : `${agent.name} (${m.model ?? 'agy'})`}{' '}
              · {formatTime(m.createdAt)}
            </span>
          </div>
        ))}

        {/* Optimistic prompt while syncing into transcript.jsonl */}
        {pendingPrompt ? (
          <div className="flex flex-col items-end gap-1">
            <div className="max-w-[92%] rounded-2xl rounded-br-sm bg-[#0075DE] px-3.5 py-2.5 text-xs leading-relaxed text-white">
              <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] text-white/80">
                <span>&gt;</span>
                <span>Syncing to terminal...</span>
              </div>
              <div className="whitespace-pre-wrap">{pendingPrompt.text}</div>
            </div>
          </div>
        ) : null}

        {transcript &&
        transcript.exists &&
        transcript.entries.length === 0 &&
        fallbackLocalMessages.length === 0 &&
        !pendingPrompt ? (
          <div className="vo-shadow-card rounded-2xl bg-white p-4 text-xs text-[#615D59]">
            This Antigravity session has no steps yet. Send a message below to
            run in this session.
          </div>
        ) : null}

        {agentChatSending || activeTurn?.running || transcript?.isRunning ? (
          <div className="vo-shadow-card inline-flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2 text-xs text-[#615D59]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0075DE]" />
            {activeTurn?.running || agentChatSending
              ? `Running in ${workspaceName ?? 'session'}...`
              : 'AGY session is currently running...'}
          </div>
        ) : null}

        {agentChatError ? (
          <div className="rounded-xl bg-[#FFF1F2] p-3 text-xs text-[#C13515]">
            {agentChatError}
          </div>
        ) : null}
      </div>

      {/* Composer */}
      <div className="vo-shadow-card mx-3 mt-2 mb-3 flex items-end gap-2 rounded-xl bg-white p-2">
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder={`Message ${agent.name}${workspaceName ? ` (${workspaceName})` : ''}...`}
          className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-1.5 text-xs text-[#191919] outline-none"
        />
        {activeTurn?.running && convId ? (
          <button
            type="button"
            onClick={() => void cancelAgyTurn(convId)}
            aria-label="Stop running AGY turn"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#C13515]/15 px-3 py-2 text-xs font-semibold text-[#C13515] transition hover:bg-[#C13515]/25"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={
            agentChatSending || Boolean(activeTurn?.running) || !draft.trim()
          }
          aria-label="Send message to AGY session"
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0075DE] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#005BAB] disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          Send
        </button>
      </div>
    </aside>
  );
}
