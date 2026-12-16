import type { PendingAction } from '@virtual-office/shared-types';

export interface WebhookDispatchResult {
  attempted: boolean;
  url: string | null;
  delivered: boolean;
  statusCode: number | null;
  error: string | null;
}

export async function dispatchApprovalWebhook(
  action: PendingAction,
  fallbackUrl?: string,
): Promise<WebhookDispatchResult> {
  const targetUrl =
    action.callbackUrl ?? fallbackUrl ?? process.env.APPROVAL_WEBHOOK_URL ?? null;

  if (!targetUrl) {
    return {
      attempted: false,
      url: null,
      delivered: false,
      statusCode: null,
      error: null,
    };
  }

  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event: 'pending_action.decided',
        action,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      return {
        attempted: true,
        url: targetUrl,
        delivered: false,
        statusCode: response.status,
        error: bodyText || `HTTP ${response.status}`,
      };
    }

    return {
      attempted: true,
      url: targetUrl,
      delivered: true,
      statusCode: response.status,
      error: null,
    };
  } catch (err) {
    return {
      attempted: true,
      url: targetUrl,
      delivered: false,
      statusCode: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
