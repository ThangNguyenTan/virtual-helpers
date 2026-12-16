import type {
  AgentRun,
  PendingAction,
  TelemetrySummary,
} from '@virtual-office/shared-types';
import { InlineKeyboard } from 'grammy';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) {
    return text;
  }
  return `${text.slice(0, maxLen - 3)}...`;
}

export function formatStatusReport(
  summary: TelemetrySummary,
  activeRuns: AgentRun[],
): string {
  const lines: string[] = [
    `<b>🏢 AI Virtual Office — Status (${escapeHtml(summary.dateUtc)})</b>`,
    '',
    `<b>Active Workers:</b> ${activeRuns.length}`,
    `<b>Pending Approvals:</b> ${summary.pendingApprovalsCount}`,
    `<b>Unread Inbox:</b> ${summary.unreadInboxCount}`,
    `<b>Completed Today:</b> ${summary.completedRunsToday} | <b>Failed:</b> ${summary.failedRunsToday}`,
    `<b>Today's Tokens:</b> ${summary.totalTokens.toLocaleString('en-US')} (in: ${summary.inputTokens.toLocaleString('en-US')}, out: ${summary.outputTokens.toLocaleString('en-US')})`,
    `<b>Today's Spend:</b> $${summary.costUsd.toFixed(4)}`,
  ];

  if (activeRuns.length > 0) {
    lines.push('', '<b>Active Agent Runs:</b>');
    for (const run of activeRuns.slice(0, 8)) {
      lines.push(
        `• <code>${escapeHtml(run.agentName)}</code> [${escapeHtml(run.status)}] — ${escapeHtml(truncate(run.taskTitle, 70))}`,
      );
    }
  }

  if (summary.byService.length > 0) {
    lines.push('', '<b>Usage by Service:</b>');
    for (const svc of summary.byService.slice(0, 8)) {
      const tokens = svc.inputTokens + svc.outputTokens;
      lines.push(
        `• <code>${escapeHtml(svc.serviceName)}</code>: ${tokens.toLocaleString('en-US')} tok | $${svc.costUsd.toFixed(4)} (${svc.eventCount} events)`,
      );
    }
  }

  return lines.join('\n');
}

export function formatApprovalCard(action: PendingAction): string {
  const riskBadge =
    action.riskLevel === 'high'
      ? '🔴 HIGH'
      : action.riskLevel === 'medium'
        ? '🟡 MEDIUM'
        : '🟢 LOW';

  const lines: string[] = [
    `<b>🛡️ HITL Approval Required</b> [${riskBadge}]`,
    `<b>Title:</b> ${escapeHtml(action.title)}`,
    `<b>Service:</b> <code>${escapeHtml(action.sourceService)}</code>`,
    `<b>Action:</b> <code>${escapeHtml(action.actionType)}</code>`,
    `<b>Summary:</b> ${escapeHtml(action.summary)}`,
  ];

  if (action.previewContent) {
    const snippet = truncate(action.previewContent, 1200);
    lines.push('', `<pre>${escapeHtml(snippet)}</pre>`);
  }

  lines.push('', `<b>ID:</b> <code>${escapeHtml(action.id)}</code>`);
  return lines.join('\n');
}

export function buildApprovalKeyboard(actionId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text('✅ Approve', `approve:${actionId}`)
    .text('❌ Reject', `reject:${actionId}`);
}

export function formatDailyBriefing(
  summary: TelemetrySummary,
  pendingActions: PendingAction[],
  unreadInboxCount: number,
): string {
  const lines: string[] = [
    `<b>☀️ Morning Virtual Office Briefing (${escapeHtml(summary.dateUtc)})</b>`,
    '',
    `• Pending HITL approvals: <b>${pendingActions.length}</b>`,
    `• Unread inbox messages: <b>${unreadInboxCount}</b>`,
    `• Active workers: <b>${summary.activeRunsCount}</b>`,
    `• Spend today: <b>$${summary.costUsd.toFixed(4)}</b>`,
  ];

  if (pendingActions.length > 0) {
    lines.push('', '<b>Top Pending Approvals:</b>');
    for (const item of pendingActions.slice(0, 5)) {
      lines.push(
        `• <code>${escapeHtml(item.id)}</code> — ${escapeHtml(truncate(item.title, 70))}`,
      );
    }
    lines.push('', 'Run /pending to review and approve/reject.');
  }

  return lines.join('\n');
}
