import path from 'node:path';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import type { PendingAction } from '@virtual-office/shared-types';
import { z } from 'zod';

export const CodeRunnerTaskSchema = z.object({
  repoPath: z.string().min(1),
  branchName: z.string().min(1),
  taskTitle: z.string().min(1),
  prompt: z.string().min(1),
  agentName: z.string().default('claude-code-worker'),
  model: z.string().default('auto'),
  gatewayBaseUrl: z.string().optional(),
});
export type CodeRunnerTask = z.infer<typeof CodeRunnerTaskSchema>;

export function buildOmniRouteChildEnv(overrides?: {
  baseUrl?: string;
  apiKey?: string;
  defaultModel?: string;
}): Record<string, string> {
  const rawBase = (
    overrides?.baseUrl ??
    process.env.OMNIROUTE_BASE_URL ??
    'http://127.0.0.1:20128/v1'
  )
    .trim()
    .replace(/\/+$/, '');
  const openAiBase = rawBase.endsWith('/v1') ? rawBase : `${rawBase}/v1`;
  const anthropicBase = openAiBase.replace(/\/v1$/, '');
  const apiKey = (overrides?.apiKey ?? process.env.OMNIROUTE_API_KEY ?? '').trim();
  const defaultModel = (
    overrides?.defaultModel ??
    process.env.OMNIROUTE_DEFAULT_MODEL ??
    'auto'
  ).trim();

  return {
    OPENAI_BASE_URL: openAiBase,
    OPENAI_API_KEY: apiKey,
    ANTHROPIC_BASE_URL: anthropicBase,
    ANTHROPIC_AUTH_TOKEN: apiKey,
    OMNIROUTE_BASE_URL: openAiBase,
    OMNIROUTE_API_KEY: apiKey,
    OMNIROUTE_DEFAULT_MODEL: defaultModel,
  };
}

export function resolveWorktreePath(
  baseDir: string,
  branchName: string,
): string {
  const safeSlug = branchName.replace(/[^a-zA-Z0-9_-]+/g, '-');
  return path.resolve(baseDir, safeSlug);
}

export function queueDraftPrApproval(
  db: VirtualOfficeDb,
  task: CodeRunnerTask,
  diffSummary: string,
  webhookUrl?: string,
): PendingAction {
  return db.pendingActions.create({
    actionType: 'bitbucket.create_draft_pr',
    sourceService: 'code-runner-worker',
    title: `Open Draft PR for ${task.branchName}: ${task.taskTitle}`,
    summary: 'Autonomous code-runner task finished verification; awaiting HITL approval to push & open PR.',
    payload: {
      repoPath: task.repoPath,
      branchName: task.branchName,
      taskTitle: task.taskTitle,
    },
    previewType: 'diff',
    previewContent: diffSummary,
    riskLevel: 'high',
    callbackUrl: webhookUrl ?? null,
  });
}
