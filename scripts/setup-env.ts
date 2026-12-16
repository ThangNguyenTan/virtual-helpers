import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import {
  findWorkspaceRoot,
  readEnvState,
  saveEnvValues,
  verifyTelegramToken,
} from '../apps/office-hq-ui/server/env-store.js';
import {
  autoDetectLocalEnv,
  openPortalInChrome,
  verifyAtlassianCredentials,
  verifyBitbucketCredentials,
} from '../apps/office-hq-ui/server/env-wizard.js';
import {
  normalizeOmniRouteBaseUrl,
  testOmniRouteConnection,
} from '../apps/office-hq-ui/server/omniroute.js';

function printSummary(values: Record<string, string>): void {
  const isSet = (key: string) => Boolean((values[key] ?? '').trim());
  const rows: Array<{ name: string; ready: boolean; detail: string }> = [
    {
      name: 'Core SQLite & Paths',
      ready: isSet('VIRTUAL_OFFICE_DB_PATH') && isSet('VIRTUAL_OFFICE_DATA_DIR'),
      detail: values['VIRTUAL_OFFICE_DB_PATH'] ?? '',
    },
    {
      name: 'OmniRoute Gateway',
      ready: isSet('OMNIROUTE_BASE_URL'),
      detail: `${values['OMNIROUTE_BASE_URL'] ?? ''} (model: ${values['OMNIROUTE_DEFAULT_MODEL'] || 'auto'}${isSet('OMNIROUTE_API_KEY') ? ', key set' : ', no key yet'})`,
    },
    {
      name: 'Telegram Hub (HITL)',
      ready: isSet('TELEGRAM_BOT_TOKEN') && isSet('TELEGRAM_ADMIN_CHAT_ID'),
      detail: isSet('TELEGRAM_BOT_TOKEN')
        ? `chatId=${values['TELEGRAM_ADMIN_CHAT_ID'] || 'pending'}`
        : 'Missing TELEGRAM_BOT_TOKEN',
    },
    {
      name: 'Bitbucket Cloud',
      ready:
        isSet('BITBUCKET_WORKSPACE') &&
        (isSet('BITBUCKET_ACCESS_TOKEN') ||
          (isSet('BITBUCKET_USERNAME') && isSet('BITBUCKET_APP_PASSWORD'))),
      detail: isSet('BITBUCKET_WORKSPACE')
        ? `workspace=${values['BITBUCKET_WORKSPACE']}`
        : 'Missing BITBUCKET_ACCESS_TOKEN / workspace',
    },
    {
      name: 'Jira & Confluence',
      ready:
        isSet('JIRA_URL') &&
        (isSet('JIRA_PERSONAL_TOKEN') ||
          (isSet('JIRA_USERNAME') && isSet('JIRA_API_TOKEN'))),
      detail: isSet('JIRA_URL') ? values['JIRA_URL']! : 'Optional (not set)',
    },
    {
      name: 'Comms & Media Secrets',
      ready:
        isSet('ZALO_WEBHOOK_SECRET') && isSet('MESSENGER_VERIFY_TOKEN'),
      detail: 'Webhook secrets & local media directories ready',
    },
  ];

  console.log('\n=== AI Virtual Office .env Readiness ===');
  for (const row of rows) {
    const tag = row.ready ? '[READY]' : '[NEEDS TOKEN]';
    console.log(`${tag.padEnd(14)} ${row.name.padEnd(24)} ${row.detail}`);
  }
}

async function main(): Promise<void> {
  const autoOnly = process.argv.includes('--auto');
  const workspaceRoot = findWorkspaceRoot();
  const envFilePath = path.join(workspaceRoot, '.env');

  console.log(`Workspace: ${workspaceRoot}`);
  console.log(`Target .env: ${envFilePath}`);

  // Ensure local directories exist
  for (const relDir of ['data', '.worktrees', 'media/inbox', 'media/output']) {
    fs.mkdirSync(path.join(workspaceRoot, relDir), { recursive: true });
  }

  // Step A: Auto-detect local paths, binaries, OmniRoute, Redis & secrets
  const initial = readEnvState(envFilePath).values;
  const detected = await autoDetectLocalEnv(workspaceRoot, initial);
  const savedAuto = saveEnvValues(envFilePath, detected.suggestedValues);

  console.log('\n--- Local Auto-Detect ---');
  for (const chk of detected.checks) {
    console.log(`[${chk.ok ? 'OK' : '--'}] ${chk.label}: ${chk.detail}`);
  }
  console.log(
    `Saved ${detected.filledKeys.length} updated key(s) to ${savedAuto.envFilePath}`,
  );

  if (autoOnly) {
    printSummary(savedAuto.state.values);
    return;
  }

  const rl = readline.createInterface({ input, output });
  try {
    let values = readEnvState(envFilePath).values;

    const askOrOpen = async (
      promptText: string,
      portalId: Parameters<typeof openPortalInChrome>[0],
      customUrl?: string,
    ): Promise<string> => {
      while (true) {
        const answer = (await rl.question(promptText)).trim();
        if (answer.toLowerCase() === 'o') {
          const launched = openPortalInChrome(portalId, customUrl);
          console.log(
            launched.ok
              ? `  -> Opened ${launched.url} in ${launched.browser}`
              : `  -> Could not open browser: ${launched.error}`,
          );
          continue;
        }
        return answer;
      }
    };

    // 1. OmniRoute
    console.log('\n--- 1/4 OmniRoute AI Gateway ---');
    const omniProbe = await testOmniRouteConnection({
      baseUrl: values['OMNIROUTE_BASE_URL'] || 'http://127.0.0.1:20128/v1',
      apiKey: values['OMNIROUTE_API_KEY'] || '',
      timeoutMs: 3000,
      dashboardUrl:
        values['OMNIROUTE_DASHBOARD_URL'] || 'http://127.0.0.1:20128',
      defaultModel: values['OMNIROUTE_DEFAULT_MODEL'] || 'auto',
    });
    console.log(
      omniProbe.ok
        ? `  Gateway online (${omniProbe.models.length} model(s), ${omniProbe.latencyMs}ms)`
        : `  Gateway offline: ${omniProbe.error}`,
    );
    if (!(values['OMNIROUTE_API_KEY'] ?? '').trim()) {
      const key = await askOrOpen(
        '  Paste OMNIROUTE_API_KEY (or type "o" to open OmniRoute in Chrome, Enter to skip): ',
        'omniroute',
        values['OMNIROUTE_DASHBOARD_URL'],
      );
      if (key) {
        const verified = await testOmniRouteConnection({
          baseUrl: normalizeOmniRouteBaseUrl(values['OMNIROUTE_BASE_URL']),
          apiKey: key,
          timeoutMs: 4000,
          dashboardUrl:
            values['OMNIROUTE_DASHBOARD_URL'] || 'http://127.0.0.1:20128',
          defaultModel: values['OMNIROUTE_DEFAULT_MODEL'] || 'auto',
        });
        values = saveEnvValues(envFilePath, {
          OMNIROUTE_API_KEY: key,
          ...(verified.ok && verified.models[0]?.id
            ? {
                OMNIROUTE_DEFAULT_MODEL: verified.models.some(
                  (m) => m.id === 'auto',
                )
                  ? 'auto'
                  : verified.models[0].id,
              }
            : {}),
        }).state.values;
        console.log(
          verified.ok
            ? `  -> Verified OmniRoute (${verified.models.length} models)!`
            : `  -> Saved key (gateway check: ${verified.error})`,
        );
      }
    }

    // 2. Telegram Hub
    if (!(values['TELEGRAM_BOT_TOKEN'] ?? '').trim()) {
      console.log('\n--- 2/4 Telegram HITL Bot ---');
      const tgToken = await askOrOpen(
        '  Paste TELEGRAM_BOT_TOKEN (or "o" for @BotFather, Enter to skip): ',
        'telegram-botfather',
      );
      if (tgToken) {
        const tgRes = await verifyTelegramToken(tgToken);
        const patch: Record<string, string> = { TELEGRAM_BOT_TOKEN: tgToken };
        if (tgRes.ok && tgRes.detectedChats[0]) {
          patch['TELEGRAM_ADMIN_CHAT_ID'] = tgRes.detectedChats[0].chatId;
          patch['TELEGRAM_ALLOWED_USER_IDS'] =
            tgRes.detectedChats[0].userId ?? tgRes.detectedChats[0].chatId;
        }
        values = saveEnvValues(envFilePath, patch).state.values;
        console.log(
          tgRes.ok
            ? `  -> Verified @${tgRes.botUsername} (auto-filled chatId=${patch['TELEGRAM_ADMIN_CHAT_ID'] ?? 'send /start first'})`
            : `  -> Saved token (verify error: ${tgRes.error})`,
        );
      }
    }

    // 3. Bitbucket Cloud
    if (!(values['BITBUCKET_ACCESS_TOKEN'] ?? '').trim()) {
      console.log('\n--- 3/4 Bitbucket Cloud ---');
      const bbToken = await askOrOpen(
        '  Paste BITBUCKET_ACCESS_TOKEN (or "o" for Bitbucket in Chrome, Enter to skip): ',
        'bitbucket-tokens',
      );
      if (bbToken) {
        const bbRes = await verifyBitbucketCredentials({ accessToken: bbToken });
        const patch: Record<string, string> = {
          BITBUCKET_ACCESS_TOKEN: bbToken,
        };
        if (bbRes.username) patch['BITBUCKET_USERNAME'] = bbRes.username;
        if (bbRes.workspaces[0]?.slug) {
          patch['BITBUCKET_WORKSPACE'] = bbRes.workspaces[0].slug;
        }
        values = saveEnvValues(envFilePath, patch).state.values;
        console.log(
          bbRes.ok
            ? `  -> Verified Bitbucket (workspace=${patch['BITBUCKET_WORKSPACE'] ?? 'n/a'}, user=${patch['BITBUCKET_USERNAME'] ?? 'n/a'})`
            : `  -> Saved token (verify error: ${bbRes.error})`,
        );
      }
    }

    // 4. Jira & Confluence
    if (!(values['JIRA_API_TOKEN'] ?? '').trim()) {
      console.log('\n--- 4/4 Jira & Confluence ---');
      const jiraUrl = await askOrOpen(
        '  Enter JIRA_URL e.g. https://org.atlassian.net (or "o" for Atlassian tokens, Enter to skip): ',
        'atlassian-tokens',
      );
      if (jiraUrl) {
        const jiraUser = (await rl.question('  Enter JIRA_USERNAME (email): ')).trim();
        const jiraToken = (await rl.question('  Paste JIRA_API_TOKEN: ')).trim();
        if (jiraUser && jiraToken) {
          const atlRes = await verifyAtlassianCredentials({
            url: jiraUrl,
            username: jiraUser,
            apiToken: jiraToken,
            product: 'jira',
          });
          const normUrl = atlRes.normalizedUrl || jiraUrl;
          values = saveEnvValues(envFilePath, {
            JIRA_URL: normUrl,
            JIRA_USERNAME: jiraUser,
            JIRA_API_TOKEN: jiraToken,
            CONFLUENCE_URL: normUrl,
            CONFLUENCE_USERNAME: jiraUser,
            CONFLUENCE_API_TOKEN: jiraToken,
          }).state.values;
          console.log(
            atlRes.ok
              ? `  -> Verified Atlassian (${atlRes.accountName}) & synced Confluence!`
              : `  -> Saved Atlassian credentials (verify error: ${atlRes.error})`,
          );
        }
      }
    }

    printSummary(values);
  } finally {
    rl.close();
  }
}

void main().catch((err) => {
  console.error('[setup-env] failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
