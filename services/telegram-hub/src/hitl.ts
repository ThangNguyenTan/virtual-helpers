import {
  dispatchApprovalWebhook,
  type VirtualOfficeDb,
  type WebhookDispatchResult,
} from '@virtual-office/shared-db';
import type { PendingAction } from '@virtual-office/shared-types';

const SIMULATED_DIFF = [
  'diff --git a/src/auth/session.ts b/src/auth/session.ts',
  '--- a/src/auth/session.ts',
  '+++ b/src/auth/session.ts',
  '@@ -18,6 +18,10 @@ export async function verifySession(token: string) {',
  '+  if (!token || token.trim().length === 0) {',
  '+    throw new Error("Missing session token");',
  '+  }',
  '   return decodeJwt(token);',
  ' }',
].join('\n');

export function createSimulatedApproval(
  db: VirtualOfficeDb,
  webhookUrl: string,
): PendingAction {
  return db.pendingActions.create({
    actionType: 'bitbucket.post_comment',
    sourceService: 'telegram-hub-simulator',
    title: 'Post review comment on PR #104 (auth/session.ts)',
    summary:
      'Simulated HITL gate: post defensive empty-token check feedback to Bitbucket PR #104.',
    payload: {
      workspace: process.env.BITBUCKET_WORKSPACE || 'demo-workspace',
      repoSlug: 'virtual-office-core',
      prId: 104,
      content:
        'Please guard against empty/whitespace tokens before calling `decodeJwt(token)`.',
      simulated: true,
    },
    previewType: 'diff',
    previewContent: SIMULATED_DIFF,
    riskLevel: 'medium',
    callbackUrl: webhookUrl,
  });
}

export interface HandleApprovalDecisionInput {
  actionId: string;
  decision: 'approved' | 'rejected';
  decidedBy: string;
  decisionNote?: string;
  webhookUrl: string;
}

export interface HandleApprovalDecisionResult {
  updated: boolean;
  action: PendingAction | null;
  webhookResult: WebhookDispatchResult | null;
}

export async function handleApprovalDecision(
  db: VirtualOfficeDb,
  input: HandleApprovalDecisionInput,
): Promise<HandleApprovalDecisionResult> {
  const result = db.pendingActions.decide(input.actionId, {
    decision: input.decision,
    decidedBy: input.decidedBy,
    decisionNote: input.decisionNote,
  });

  if (!result.updated || !result.action) {
    return {
      updated: false,
      action: result.action,
      webhookResult: null,
    };
  }

  const webhookResult = await dispatchApprovalWebhook(
    result.action,
    input.webhookUrl,
  );

  return {
    updated: true,
    action: result.action,
    webhookResult,
  };
}
