import fs from 'node:fs';
import path from 'node:path';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import { Bot } from 'grammy';
import cron, { type ScheduledTask } from 'node-cron';
import type { TelegramHubConfig } from './config.js';
import {
  buildApprovalKeyboard,
  escapeHtml,
  formatApprovalCard,
  formatDailyBriefing,
  formatStatusReport,
} from './formatters.js';
import { createSimulatedApproval, handleApprovalDecision } from './hitl.js';

export interface TelegramHubRuntime {
  bot: Bot;
  startSchedulers(): void;
  stopSchedulers(): void;
}

export function createTelegramHubBot(
  db: VirtualOfficeDb,
  config: TelegramHubConfig,
): TelegramHubRuntime {
  const bot = new Bot(config.botToken);

  if (config.allowedUserIds.length > 0) {
    bot.use(async (ctx, next) => {
      const userId = ctx.from?.id ? String(ctx.from.id) : null;
      if (!userId || !config.allowedUserIds.includes(userId)) {
        if (ctx.callbackQuery) {
          await ctx.answerCallbackQuery({
            text: 'Unauthorized Telegram user.',
            show_alert: true,
          });
        } else {
          await ctx.reply('Unauthorized user for AI Virtual Office.');
        }
        return;
      }
      await next();
    });
  }

  bot.command(['start', 'help'], async (ctx) => {
    await ctx.reply(
      [
        '<b>🏢 AI Virtual Office — Telegram Hub</b>',
        '',
        '/status — Active workers and today’s token spend',
        '/pending — List pending HITL approvals with inline buttons',
        '/simulate_approval — Queue a simulated HITL approval card',
        'Send a voice note — Stored in inbox_messages for triage',
      ].join('\n'),
      { parse_mode: 'HTML' },
    );
  });

  bot.command('status', async (ctx) => {
    const summary = db.telemetry.getTodaySummary();
    const activeRuns = db.agentRuns.listActive();
    await ctx.reply(formatStatusReport(summary, activeRuns), {
      parse_mode: 'HTML',
    });
  });

  bot.command('pending', async (ctx) => {
    const pending = db.pendingActions.list({ status: 'pending', limit: 10 });
    if (pending.length === 0) {
      await ctx.reply('No pending HITL approvals right now.');
      return;
    }

    for (const action of pending) {
      const sent = await ctx.reply(formatApprovalCard(action), {
        parse_mode: 'HTML',
        reply_markup: buildApprovalKeyboard(action.id),
      });
      db.pendingActions.attachTelegramMessage(
        action.id,
        String(sent.chat.id),
        sent.message_id,
      );
    }
  });

  bot.command('simulate_approval', async (ctx) => {
    const action = createSimulatedApproval(db, config.approvalWebhookUrl);
    const sent = await ctx.reply(formatApprovalCard(action), {
      parse_mode: 'HTML',
      reply_markup: buildApprovalKeyboard(action.id),
    });
    db.pendingActions.attachTelegramMessage(
      action.id,
      String(sent.chat.id),
      sent.message_id,
    );
  });

  bot.callbackQuery(/^(approve|reject):(.+)$/, async (ctx) => {
    const match = ctx.match;
    const rawDecision = match[1];
    const actionId = match[2];
    if (!rawDecision || !actionId) {
      await ctx.answerCallbackQuery({ text: 'Malformed callback payload.' });
      return;
    }

    const decision = rawDecision === 'approve' ? 'approved' : 'rejected';
    const decidedBy = ctx.from?.id ? `telegram:${ctx.from.id}` : 'telegram';

    const result = await handleApprovalDecision(db, {
      actionId,
      decision,
      decidedBy,
      webhookUrl: config.approvalWebhookUrl,
    });

    if (!result.action) {
      await ctx.answerCallbackQuery({
        text: 'Pending action not found in database.',
        show_alert: true,
      });
      return;
    }

    if (!result.updated) {
      await ctx.answerCallbackQuery({
        text: `Already decided (${result.action.status}).`,
        show_alert: true,
      });
      try {
        await ctx.editMessageReplyMarkup({ reply_markup: undefined });
      } catch {
        // Ignore if message cannot be edited
      }
      return;
    }

    const statusBadge =
      decision === 'approved' ? '✅ APPROVED' : '❌ REJECTED';
    const webhookStatus = result.webhookResult?.attempted
      ? result.webhookResult.delivered
        ? `delivered (${result.webhookResult.statusCode})`
        : `failed (${result.webhookResult.error ?? 'unknown error'})`
      : 'not configured';

    const updatedText = [
      formatApprovalCard(result.action),
      '',
      `<b>Decision:</b> ${statusBadge} by <code>${escapeHtml(decidedBy)}</code>`,
      `<b>Decided At:</b> <code>${escapeHtml(result.action.decidedAt ?? '')}</code>`,
      `<b>Webhook:</b> ${escapeHtml(webhookStatus)}`,
    ].join('\n');

    await ctx.editMessageText(updatedText, { parse_mode: 'HTML' });
    await ctx.answerCallbackQuery({
      text: `Action ${decision}.`,
    });
  });

  bot.on('message:voice', async (ctx) => {
    const voice = ctx.message.voice;
    const senderName =
      [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ') ||
      ctx.from?.username ||
      'Telegram User';

    let savedMediaPath: string | null = null;
    try {
      const file = await ctx.getFile();
      if (file.file_path) {
        const voiceDir = path.join(config.dataDir, 'voice-notes');
        fs.mkdirSync(voiceDir, { recursive: true });
        const targetPath = path.join(
          voiceDir,
          `${ctx.chat.id}_${ctx.message.message_id}.ogg`,
        );
        const fileUrl = `https://api.telegram.org/file/bot${config.botToken}/${file.file_path}`;
        const response = await fetch(fileUrl, {
          signal: AbortSignal.timeout(15000),
        });
        if (response.ok) {
          const buffer = Buffer.from(await response.arrayBuffer());
          fs.writeFileSync(targetPath, buffer);
          savedMediaPath = targetPath;
        }
      }
    } catch (err) {
      console.error('Failed to download Telegram voice note:', err);
    }

    const stored = db.inboxMessages.upsert({
      platform: 'telegram',
      externalId: `${ctx.chat.id}:${ctx.message.message_id}`,
      threadId: String(ctx.chat.id),
      senderId: String(ctx.from?.id ?? ctx.chat.id),
      senderName,
      direction: 'inbound',
      contentType: 'voice',
      body: `Voice note (${voice.duration}s)`,
      mediaPath: savedMediaPath,
      triageStatus: 'unread',
      priority: 'normal',
      raw: {
        fileId: voice.file_id,
        fileUniqueId: voice.file_unique_id,
        duration: voice.duration,
        mimeType: voice.mime_type,
      },
    });

    await ctx.reply(
      `🎙️ Voice note saved to triage inbox (<code>${escapeHtml(stored.id)}</code>, ${voice.duration}s).`,
      { parse_mode: 'HTML' },
    );
  });

  let dailyTask: ScheduledTask | null = null;
  let pendingTimer: NodeJS.Timeout | null = null;
  const dispatchingIds = new Set<string>();

  async function pushNewPendingActions(): Promise<void> {
    if (!config.adminChatId) {
      return;
    }
    const unsent = db.pendingActions.listPendingWithoutTelegramMessage(10);
    for (const action of unsent) {
      if (dispatchingIds.has(action.id)) {
        continue;
      }
      dispatchingIds.add(action.id);
      try {
        const sent = await bot.api.sendMessage(
          config.adminChatId,
          formatApprovalCard(action),
          {
            parse_mode: 'HTML',
            reply_markup: buildApprovalKeyboard(action.id),
          },
        );
        db.pendingActions.attachTelegramMessage(
          action.id,
          String(sent.chat.id),
          sent.message_id,
        );
      } catch (err) {
        console.error(
          `Failed to push pending action ${action.id} to Telegram:`,
          err,
        );
      } finally {
        dispatchingIds.delete(action.id);
      }
    }
  }

  return {
    bot,
    startSchedulers() {
      if (config.adminChatId && cron.validate(config.dailyBriefingCron)) {
        dailyTask = cron.schedule(config.dailyBriefingCron, async () => {
          if (!config.adminChatId) {
            return;
          }
          try {
            const summary = db.telemetry.getTodaySummary();
            const pending = db.pendingActions.list({
              status: 'pending',
              limit: 10,
            });
            await bot.api.sendMessage(
              config.adminChatId,
              formatDailyBriefing(summary, pending, summary.unreadInboxCount),
              { parse_mode: 'HTML' },
            );
          } catch (err) {
            console.error('Failed to send daily briefing:', err);
          }
        });
      }

      if (config.adminChatId) {
        pendingTimer = setInterval(() => {
          void pushNewPendingActions();
        }, config.pendingPollMs);
        void pushNewPendingActions();
      }
    },
    stopSchedulers() {
      if (dailyTask) {
        dailyTask.stop();
        dailyTask = null;
      }
      if (pendingTimer) {
        clearInterval(pendingTimer);
        pendingTimer = null;
      }
    },
  };
}
