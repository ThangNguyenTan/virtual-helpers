import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import { KnowledgeCategorySchema } from '@virtual-office/shared-types';
import { z } from 'zod';
import type { BitbucketClient } from './bitbucket-client.js';

export interface BitbucketMcpServerOptions {
  db: VirtualOfficeDb;
  client: BitbucketClient;
  defaultWorkspace?: string;
  approvalWebhookUrl?: string;
}

const SERVICE_NAME = 'vcs-bitbucket-mcp';

function resolveWorkspace(
  explicit: string | undefined,
  defaultWorkspace: string | undefined,
): string {
  const ws = explicit?.trim() || defaultWorkspace?.trim();
  if (!ws) {
    throw new Error(
      'Bitbucket workspace is required (pass workspace or set BITBUCKET_WORKSPACE).',
    );
  }
  return ws;
}

export function createBitbucketMcpServer(
  options: BitbucketMcpServerOptions,
): McpServer {
  const { db, client, defaultWorkspace, approvalWebhookUrl } = options;

  const server = new McpServer({
    name: 'virtual-office-bitbucket',
    version: '0.1.0',
  });

  server.registerTool(
    'list_prs',
    {
      description: 'List pull requests for a Bitbucket Cloud repository.',
      inputSchema: {
        workspace: z.string().optional(),
        repoSlug: z.string().min(1),
        state: z
          .enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'])
          .default('OPEN'),
        limit: z.number().int().min(1).max(50).default(20),
      },
    },
    async (args) => {
      const started = Date.now();
      const workspace = resolveWorkspace(args.workspace, defaultWorkspace);
      const prs = await client.listPrs({
        workspace,
        repoSlug: args.repoSlug,
        state: args.state,
        limit: args.limit,
      });

      db.telemetry.record({
        serviceName: SERVICE_NAME,
        eventType: 'mcp.tool_call',
        latencyMs: Date.now() - started,
        payload: {
          tool: 'list_prs',
          workspace,
          repoSlug: args.repoSlug,
          count: prs.length,
        },
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ workspace, repoSlug: args.repoSlug, prs }, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    'get_diff',
    {
      description: 'Fetch the unified diff of a Bitbucket pull request.',
      inputSchema: {
        workspace: z.string().optional(),
        repoSlug: z.string().min(1),
        prId: z.number().int().positive(),
        maxChars: z.number().int().min(1000).max(120000).default(30000),
      },
    },
    async (args) => {
      const started = Date.now();
      const workspace = resolveWorkspace(args.workspace, defaultWorkspace);
      const result = await client.getDiff({
        workspace,
        repoSlug: args.repoSlug,
        prId: args.prId,
        maxChars: args.maxChars,
      });

      db.telemetry.record({
        serviceName: SERVICE_NAME,
        eventType: 'mcp.tool_call',
        latencyMs: Date.now() - started,
        payload: {
          tool: 'get_diff',
          workspace,
          repoSlug: args.repoSlug,
          prId: args.prId,
          totalChars: result.totalChars,
          truncated: result.truncated,
        },
      });

      const header = result.truncated
        ? `[Diff truncated at ${args.maxChars} of ${result.totalChars} characters]\n\n`
        : '';

      return {
        content: [
          {
            type: 'text',
            text: `${header}${result.diff}`,
          },
        ],
      };
    },
  );

  server.registerTool(
    'get_comments',
    {
      description: 'Fetch comments on a Bitbucket pull request.',
      inputSchema: {
        workspace: z.string().optional(),
        repoSlug: z.string().min(1),
        prId: z.number().int().positive(),
        limit: z.number().int().min(1).max(100).default(50),
      },
    },
    async (args) => {
      const started = Date.now();
      const workspace = resolveWorkspace(args.workspace, defaultWorkspace);
      const comments = await client.getComments({
        workspace,
        repoSlug: args.repoSlug,
        prId: args.prId,
        limit: args.limit,
      });

      db.telemetry.record({
        serviceName: SERVICE_NAME,
        eventType: 'mcp.tool_call',
        latencyMs: Date.now() - started,
        payload: {
          tool: 'get_comments',
          workspace,
          repoSlug: args.repoSlug,
          prId: args.prId,
          count: comments.length,
        },
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              { workspace, repoSlug: args.repoSlug, prId: args.prId, comments },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    'post_comment',
    {
      description:
        'HITL-gated: queues a Bitbucket PR comment in pending_actions for Telegram or HQ Dashboard approval. Never posts directly without human approval.',
      inputSchema: {
        workspace: z.string().optional(),
        repoSlug: z.string().min(1),
        prId: z.number().int().positive(),
        content: z.string().min(1),
        inlinePath: z.string().optional(),
        inlineLine: z.number().int().positive().optional(),
      },
    },
    async (args) => {
      const workspace = resolveWorkspace(args.workspace, defaultWorkspace);
      const inline = args.inlinePath
        ? {
            path: args.inlinePath,
            ...(args.inlineLine ? { to: args.inlineLine } : {}),
          }
        : undefined;

      const previewLines = [
        `Repository: ${workspace}/${args.repoSlug} (PR #${args.prId})`,
        inline
          ? `Inline: ${inline.path}${inline.to ? `:${inline.to}` : ''}`
          : 'Scope: General PR comment',
        '',
        args.content,
      ];

      const pendingAction = db.pendingActions.create({
        actionType: 'bitbucket.post_comment',
        sourceService: SERVICE_NAME,
        title: `Post comment on ${workspace}/${args.repoSlug} PR #${args.prId}`,
        summary: args.content.slice(0, 160),
        payload: {
          workspace,
          repoSlug: args.repoSlug,
          prId: args.prId,
          content: args.content,
          ...(inline ? { inline } : {}),
        },
        previewType: 'markdown',
        previewContent: previewLines.join('\n'),
        riskLevel: 'medium',
        callbackUrl: approvalWebhookUrl ?? null,
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                status: 'pending_approval',
                pendingActionId: pendingAction.id,
                instructions:
                  'Action queued in SQLite pending_actions. Approve via Telegram Hub or HQ Control Room UI, then call execute_approved_comment.',
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    'execute_approved_comment',
    {
      description:
        'Executes a previously queued Bitbucket PR comment ONLY if its pending_actions record is approved.',
      inputSchema: {
        pendingActionId: z.string().min(1),
      },
    },
    async (args) => {
      const action = db.pendingActions.getById(args.pendingActionId);
      if (!action) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Pending action ${args.pendingActionId} was not found.`,
            },
          ],
        };
      }

      if (action.actionType !== 'bitbucket.post_comment') {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Action ${action.id} has unsupported actionType "${action.actionType}".`,
            },
          ],
        };
      }

      if (action.status !== 'approved') {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `HITL Gate Refusal: Action ${action.id} has status "${action.status}". Only "approved" actions may execute.`,
            },
          ],
        };
      }

      const PayloadSchema = z.object({
        workspace: z.string().min(1),
        repoSlug: z.string().min(1),
        prId: z.number().int().positive(),
        content: z.string().min(1),
        inline: z
          .object({
            path: z.string().min(1),
            to: z.number().int().positive().optional(),
            from: z.number().int().positive().optional(),
          })
          .optional(),
      });

      const payload = PayloadSchema.parse(action.payload);

      try {
        const created = await client.postComment(payload);
        db.pendingActions.markExecuted(action.id, created);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  status: 'executed',
                  pendingActionId: action.id,
                  comment: created,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        db.pendingActions.markFailed(action.id, message);
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Failed to post Bitbucket comment for ${action.id}: ${message}`,
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    'get_approval_status',
    {
      description: 'Checks the current HITL status of a pending action by ID.',
      inputSchema: {
        pendingActionId: z.string().min(1),
      },
    },
    async (args) => {
      const action = db.pendingActions.getById(args.pendingActionId);
      if (!action) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Pending action ${args.pendingActionId} was not found.`,
            },
          ],
        };
      }
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(action, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    'rag_search_knowledge',
    {
      description:
        'Retrieve grounded chunks from uploaded Knowledge Hub documents (PDF, DOCX, XLSX, PPTX, Markdown, Code) using Hybrid FTS5 BM25 + Vector RRF.',
      inputSchema: {
        query: z.string().min(1),
        topK: z.number().int().min(1).max(12).default(5),
        category: z.union([KnowledgeCategorySchema, z.literal('all')]).default('all'),
        serviceName: z.string().optional(),
      },
    },
    async (args) => {
      db.knowledge.seedDefaultsIfEmpty();
      const result = db.knowledge.ragSearch({
        query: args.query,
        topK: args.topK,
        category: args.category,
        serviceName: args.serviceName,
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    },
  );

  return server;
}
