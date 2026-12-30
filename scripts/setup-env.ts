import fs from 'node:fs';
import path from 'node:path';
import { stdin as input, stdout as output } from 'node:process';
import readline from 'node:readline/promises';
import {
  findWorkspaceRoot,
  readEnvState,
  saveEnvValues,
  verifyTelegramToken,
} from '../apps/office-hq-ui/server/env-store.js';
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
      name: 'Bitbucket',
      ready:
        isSet('BITBUCKET_WORKSPACE') &&
        (isSet('BITBUCKET_ACCESS_TOKEN') ||
          (isSet('BITBUCKET_USERNAME') && isSet('BITBUCKET_APP_PASSWORD'))),
      detail: isSet('BITBUCKET_WORKSPACE')
        ? `workspace=${values['BITBUCKET_WORKSPACE']}`
        : 'Optional (not set)',
    },
    {
      name: 'Jira & Confluence',
      ready:
        isSet('JIRA_URL') &&
        (isSet('JIRA_PERSONAL_TOKEN') || (isSet('JIRA_USERNAME') && isSet('JIRA_API_TOKEN'))),
      detail: isSet('JIRA_URL') ? values['JIRA_URL']! : 'Optional (not set)',
    },
  ];

  console.log('\n=== Virtual Helpers .env Readiness ===');
  for (const row of rows) {
    const tag = row.ready ? '[READY]' : '[NEEDS SETUP]';
    console.log(`${tag.padEnd(14)} ${row.name.padEnd(22)} ${row.detail}`);
  }
}

async function main(): Promise<void> {
  const autoOnly = process.argv.includes('--auto');
  const workspaceRoot = findWorkspaceRoot();
  const envFilePath = path.join(workspaceRoot, '.env');
  const dataDir = path.join(workspaceRoot, 'data');
  const dbPath = path.join(dataDir, 'virtual-office.db');

  console.log(`Workspace: ${workspaceRoot}`);
  console.log(`Target .env: ${envFilePath}`);

  fs.mkdirSync(dataDir, { recursive: true });

  const initial = readEnvState(envFilePath).values;
  const autoPatch: Record<string, string> = {};
  if (!initial['VIRTUAL_OFFICE_DATA_DIR'] || initial['VIRTUAL_OFFICE_DATA_DIR'] === './data') {
    autoPatch['VIRTUAL_OFFICE_DATA_DIR'] = dataDir.replaceAll('\\', '/');
  }
  if (
    !initial['VIRTUAL_OFFICE_DB_PATH'] ||
    initial['VIRTUAL_OFFICE_DB_PATH'] === './data/virtual-office.db'
  ) {
    autoPatch['VIRTUAL_OFFICE_DB_PATH'] = dbPath.replaceAll('\\', '/');
  }

  const savedAuto = saveEnvValues(envFilePath, autoPatch);
  console.log(
    `Saved ${savedAuto.updatedKeys.length} local path key(s) to ${savedAuto.envFilePath}`,
  );

  const omniProbe = await testOmniRouteConnection({
    baseUrl: savedAuto.state.values['OMNIROUTE_BASE_URL'] || 'http://127.0.0.1:20128/v1',
    apiKey: savedAuto.state.values['OMNIROUTE_API_KEY'] || '',
    timeoutMs: 3000,
    dashboardUrl: savedAuto.state.values['OMNIROUTE_DASHBOARD_URL'] || 'http://127.0.0.1:20128',
    defaultModel: savedAuto.state.values['OMNIROUTE_DEFAULT_MODEL'] || 'auto',
  });
  console.log(
    omniProbe.ok
      ? `[OK] OmniRoute online (${omniProbe.models.length} model(s), ${omniProbe.latencyMs}ms)`
      : `[--] OmniRoute offline: ${omniProbe.error}`,
  );

  if (autoOnly) {
    printSummary(savedAuto.state.values);
    return;
  }

  const rl = readline.createInterface({ input, output });
  try {
    let values = savedAuto.state.values;

    // 1. OmniRoute API key
    if (!(values['OMNIROUTE_API_KEY'] ?? '').trim()) {
      const key = (await rl.question('\nPaste OMNIROUTE_API_KEY (Enter to skip): ')).trim();
      if (key) {
        const verified = await testOmniRouteConnection({
          baseUrl: normalizeOmniRouteBaseUrl(values['OMNIROUTE_BASE_URL']),
          apiKey: key,
          timeoutMs: 4000,
          dashboardUrl: values['OMNIROUTE_DASHBOARD_URL'] || 'http://127.0.0.1:20128',
          defaultModel: values['OMNIROUTE_DEFAULT_MODEL'] || 'auto',
        });
        values = saveEnvValues(envFilePath, {
          OMNIROUTE_API_KEY: key,
          ...(verified.ok && verified.models[0]?.id
            ? {
                OMNIROUTE_DEFAULT_MODEL: verified.models.some((m) => m.id === 'auto')
                  ? 'auto'
                  : verified.models[0].id,
              }
            : {}),
        }).state.values;
        console.log(
          verified.ok
            ? `  -> Verified OmniRoute (${verified.models.length} models)`
            : `  -> Saved key (check failed: ${verified.error})`,
        );
      }
    }

    // 2. Telegram HITL bot
    if (!(values['TELEGRAM_BOT_TOKEN'] ?? '').trim()) {
      const tgToken = (await rl.question('\nPaste TELEGRAM_BOT_TOKEN (Enter to skip): ')).trim();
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
            ? `  -> Verified @${tgRes.botUsername} (chatId=${patch['TELEGRAM_ADMIN_CHAT_ID'] ?? 'send /start first'})`
            : `  -> Saved token (verify error: ${tgRes.error})`,
        );
      }
    }

    // 3. Bitbucket
    if (!(values['BITBUCKET_ACCESS_TOKEN'] ?? '').trim()) {
      const bbWorkspace = (
        await rl.question('\nEnter BITBUCKET_WORKSPACE (Enter to skip): ')
      ).trim();
      if (bbWorkspace) {
        const bbToken = (await rl.question('Paste BITBUCKET_ACCESS_TOKEN: ')).trim();
        values = saveEnvValues(envFilePath, {
          BITBUCKET_WORKSPACE: bbWorkspace,
          ...(bbToken ? { BITBUCKET_ACCESS_TOKEN: bbToken } : {}),
        }).state.values;
      }
    }

    // 4. Jira
    if (!(values['JIRA_PERSONAL_TOKEN'] ?? '').trim() && !(values['JIRA_API_TOKEN'] ?? '').trim()) {
      const jiraUrl = (await rl.question('\nEnter JIRA_URL (Enter to skip): ')).trim();
      if (jiraUrl) {
        const jiraPat = (await rl.question('Paste JIRA_PERSONAL_TOKEN: ')).trim();
        values = saveEnvValues(envFilePath, {
          JIRA_URL: jiraUrl,
          ...(jiraPat ? { JIRA_PERSONAL_TOKEN: jiraPat } : {}),
        }).state.values;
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
