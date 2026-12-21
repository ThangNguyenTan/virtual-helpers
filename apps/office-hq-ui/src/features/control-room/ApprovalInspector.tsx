import {
  Badge,
  Button,
  CodeDiffView,
  EmptyState,
  MarkdownContent,
  SurfaceCard,
  TextField,
} from '@virtual-office/ui-kit';
import { Check, Code2, Copy, FileText, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { useHqStore } from '../../store/hqStore.js';

export function ApprovalInspector() {
  const { snapshot, selectedActionId, decideAction, actionBusyId, pushToast } =
    useHqStore();
  const [note, setNote] = useState('');
  const [showRawJson, setShowRawJson] = useState(false);

  const action =
    snapshot?.pendingActions.find((item) => item.id === selectedActionId) ??
    null;

  if (!action) {
    return (
      <SurfaceCard elevation="floating" padding="lg" className="lg:sticky lg:top-24">
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="Select an approval to inspect"
          description="Unified diffs, outbound message drafts, and raw JSON payloads appear in this floating review card."
        />
      </SurfaceCard>
    );
  }

  const isPending = action.status === 'pending';
  const isBusy = actionBusyId === action.id;

  return (
    <SurfaceCard
      elevation="floating"
      padding="lg"
      className="vo-fade-up space-y-5 lg:sticky lg:top-24"
    >
      {/* Card Header */}
      <div className="space-y-2 border-b border-[#EBEBEB] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#FF385C]" />
            <span className="font-mono text-xs font-medium text-[#6A6A6A]">
              {action.actionType}
            </span>
          </div>
          <Badge
            tone={
              action.status === 'pending'
                ? 'warning'
                : action.status === 'approved'
                  ? 'success'
                  : action.status === 'executed'
                    ? 'info'
                    : 'danger'
            }
            dot
          >
            {action.status}
          </Badge>
        </div>

        <h2 className="vo-display text-lg font-bold leading-snug text-[#222222]">
          {action.title}
        </h2>
        <p className="text-sm leading-relaxed text-[#6A6A6A]">
          {action.summary}
        </p>
        <p className="font-mono text-[11px] text-[#717171]">
          ID: {action.id} · Source: {action.sourceService}
        </p>
      </div>

      {/* Preview Body */}
      {action.previewContent ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6A6A6A]">
            Preview ({action.previewType})
          </p>
          {action.previewType === 'diff' ? (
            <CodeDiffView content={action.previewContent} />
          ) : action.previewType === 'markdown' ||
            action.previewType === 'message' ? (
            <div className="max-h-72 overflow-auto rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] p-3.5">
              <MarkdownContent
                content={action.previewContent}
                format="auto"
                compact
              />
            </div>
          ) : (
            <pre className="max-h-72 overflow-auto rounded-xl border border-[#EBEBEB] bg-[#F7F7F7] p-3.5 text-xs whitespace-pre-wrap text-[#222222]">
              {action.previewContent}
            </pre>
          )}
        </div>
      ) : null}

      {/* Expandable JSON Payload */}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => setShowRawJson((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#222222] underline decoration-[#DDDDDD] underline-offset-4 hover:decoration-[#222222]"
        >
          <Code2 className="h-3.5 w-3.5" />
          {showRawJson ? 'Hide raw JSON payload' : 'Inspect raw JSON payload'}
        </button>

        <button
          type="button"
          onClick={() => {
            const text =
              action.previewContent?.trim() ||
              JSON.stringify(action.payload, null, 2);
            void navigator.clipboard?.writeText(text);
            pushToast('Copied approval payload', 'info');
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#222222] underline decoration-[#DDDDDD] underline-offset-4 hover:decoration-[#222222]"
        >
          <Copy className="h-3.5 w-3.5" />
          Copy {action.previewContent ? 'Preview' : 'JSON'}
        </button>
      </div>

      {showRawJson ? (
        <pre className="mt-2.5 max-h-56 overflow-auto rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] p-3 text-xs text-[#222222]">
          {JSON.stringify(action.payload, null, 2)}
        </pre>
      ) : null}

      {/* Decision Audit Trail */}
      {action.decidedAt ? (
        <SurfaceCard elevation="tinted" padding="sm" className="text-xs text-[#222222]">
          <p>
            <span className="text-[#6A6A6A]">Decided by </span>
            <code className="font-semibold">{action.decidedBy ?? 'unknown'}</code>
            <span className="text-[#6A6A6A]">
              {' '}
              on {new Date(action.decidedAt).toLocaleString()}
            </span>
          </p>
          {action.decisionNote ? (
            <p className="mt-1 text-[#6A6A6A]">Note: {action.decisionNote}</p>
          ) : null}
        </SurfaceCard>
      ) : null}

      {/* Sticky Action Footer */}
      {isPending ? (
        <div className="space-y-3 border-t border-[#EBEBEB] pt-4">
          <TextField
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add an optional decision note..."
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Button
              variant="brand"
              size="lg"
              fullWidth
              loading={isBusy}
              leftIcon={<Check className="h-4 w-4" />}
              onClick={() => {
                void decideAction(action.id, 'approved', note);
                setNote('');
              }}
            >
              Approve
            </Button>

            <Button
              variant="secondary"
              size="lg"
              fullWidth
              disabled={isBusy}
              leftIcon={<X className="h-4 w-4" />}
              onClick={() => {
                void decideAction(action.id, 'rejected', note);
                setNote('');
              }}
            >
              Reject
            </Button>
          </div>
        </div>
      ) : null}
    </SurfaceCard>
  );
}
