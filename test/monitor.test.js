'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const { normalizeUsagePayload, formatCountdown, formatCompactTokens } = require('../src/shared/normalizer');
const { stripEmojis } = require('../src/shared/defaults');
const { resolveMascotMood, MascotAlertEngine } = require('../src/shared/mascot-engine');
const {
  readTranscriptTelemetry,
  parseAgyUsageJson,
  saveCachedAccountQuota,
  loadCachedAccountQuota,
} = require('../src/main/local-server');
const { SettingsStore } = require('../src/main/settings-store');
const { UsageMonitorService } = require('../src/main/usage-service');
const { ChatService, buildTelemetryContext, buildOfflineReply } = require('../src/main/chat-service');

test('AURA local telemetry chat answers real quota and token usage without mockups', () => {
  const quotaSnapshot = {
    source: 'live',
    telemetryMode: 'account-quota',
    connected: true,
    models: [{ shortName: 'OPUS', name: 'Claude Opus 4', remainingPercent: 14, usedPercent: 86 }],
    tps: 48.4,
    resetAt: Date.now() + 3600000,
  };
  assert.match(buildOfflineReply('สวัสดี', quotaSnapshot, 'happy'), /สวัสดีค่ะ ออร่า/);
  assert.match(buildOfflineReply('เล่ามุกให้ฟังหน่อย', quotaSnapshot, 'happy'), /cache/);
  assert.match(buildOfflineReply('ขอเคล็ดลับประหยัด Token', quotaSnapshot, 'happy'), /Input Tokens/);
  assert.match(buildOfflineReply('เช็กโควตา', quotaSnapshot, 'warning'), /OPUS เหลือ 14%.*48\.4 TPS.*โควตาใกล้หมด/);
  assert.match(buildOfflineReply('อีกนานไหมกว่าโควตาจะรีเซ็ต', quotaSnapshot, 'happy'), /0[01]:/);

  const tokenSnapshot = {
    source: 'live',
    telemetryMode: 'transcript-tokens',
    connected: true,
    models: [
      {
        shortName: 'CARBON',
        name: 'Gemini 4 Carbon (High)',
        metricType: 'tokens',
        totalTokens: 402800,
        inputTokens: 315900,
        outputTokens: 86900,
        cacheReadTokens: 1200000,
        turnCount: 56,
        remainingPercent: null,
      },
    ],
    tps: 52.7,
    resetAt: Date.now() + 5400000,
  };
  assert.match(buildOfflineReply('เช็กโควตา', tokenSnapshot, 'happy'), /CARBON ใช้จริง 403K tok \(56 รอบ\).*52\.7 TPS/);
});

test('normalizer strictly rejects any mock or simulated payload', () => {
  assert.throws(
    () =>
      normalizeUsagePayload(
        { service: 'antigravity-usage-monitor-mock', models: [{ name: 'Opus', remainingPercent: 80 }] },
        { source: 'live' }
      ),
    /ปฏิเสธข้อมูลจำลอง/
  );
  assert.throws(
    () =>
      normalizeUsagePayload(
        { models: [{ name: 'Opus', remainingPercent: 80 }] },
        { source: 'mock' }
      ),
    /ปฏิเสธข้อมูลจำลอง/
  );
});

test('normalizer handles native live usage monitor JSON format', () => {
  const now = 1_750_000_000_000;
  const snap = normalizeUsagePayload(
    {
      tps: 52.34,
      models: [
        { name: 'Claude Opus 4', remainingPercent: 64.5, resetInSeconds: 3600 },
        { name: 'Claude Sonnet 4', remainingPercent: 80, resetInSeconds: 7200 },
        { name: 'Gemini 2.5 Pro', remainingPercent: 91, resetInSeconds: 7200 },
      ],
    },
    { now, source: 'live', endpoint: 'http://127.0.0.1:8787/api/usage' }
  );

  assert.equal(snap.tps, 52.3);
  assert.equal(snap.models.length, 3);
  assert.equal(snap.lowestQuotaPercent, 64.5);
  assert.equal(snap.models[0].shortName, 'OPUS');
  assert.equal(snap.models[1].shortName, 'SONNET');
  assert.equal(snap.models[2].shortName, 'GEMINI');
  assert.equal(formatCountdown(snap.resetAt, now), '01:00:00');
  assert.equal(formatCountdown(now + 6 * 86400_000 + 23 * 3600_000 + 5 * 60_000 + 9_000, now), '6d 23:05:09');
  assert.equal(formatCompactTokens(672400), '672K');
});

test('normalizer handles /account-limits and Language Server GetUserStatus formats', () => {
  const now = Date.parse('2026-12-05T10:00:00.000Z');
  const proxySnap = normalizeUsagePayload(
    {
      tps: 18,
      accounts: [
        {
          status: 'active',
          limits: {
            'claude-opus-4': {
              remainingFraction: 0.14,
              resetTime: '2026-12-05T12:30:00.000Z',
            },
            'gemini-2.5-pro': {
              remainingFraction: 0.88,
              resetTime: '2026-12-05T14:00:00.000Z',
            },
          },
        },
      ],
    },
    { now, source: 'live' }
  );

  assert.equal(proxySnap.models.length, 2);
  assert.equal(proxySnap.lowestQuotaPercent, 14);
  assert.equal(proxySnap.models[0].status, 'warning');
  assert.equal(formatCountdown(proxySnap.resetAt, now), '02:30:00');

  const lsSnap = normalizeUsagePayload(
    {
      userStatus: {
        cascadeModelConfigData: {
          clientModelConfigs: [
            {
              label: 'Claude Sonnet 4',
              modelOrAlias: { model: 'claude-sonnet-4' },
              quotaInfo: {
                remainingFraction: 0.72,
                resetTime: '2026-12-05T13:00:00.000Z',
              },
            },
          ],
        },
      },
    },
    { now, source: 'live' }
  );

  assert.equal(lsSnap.models.length, 1);
  assert.equal(lsSnap.models[0].remainingPercent, 72);
  assert.equal(lsSnap.models[0].status, 'healthy');
});

test('readTranscriptTelemetry computes real TPS, TPS history, token counts, and rolling reset from JSONL logs', () => {
  const tmpBrain = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-brain-test-'));
  const convLogDir = path.join(tmpBrain, 'conv-1', '.system_generated', 'logs');
  fs.mkdirSync(convLogDir, { recursive: true });

  const baseMs = Date.parse('2026-12-05T12:00:00.000Z');
  const lines = [
    JSON.stringify({
      step_index: 0,
      type: 'USER_INPUT',
      created_at: new Date(baseMs).toISOString(),
    }),
    JSON.stringify({
      step_index: 1,
      type: 'PLANNER_RESPONSE',
      created_at: new Date(baseMs + 1000).toISOString(),
      model: 'gemini-4-carbon-high',
      input_tokens: 12000,
      cache_read_tokens: 4000,
      output_tokens: 500,
    }),
    JSON.stringify({
      step_index: 2,
      type: 'GENERIC',
      created_at: new Date(baseMs + 11000).toISOString(), // 10s duration => 50.0 TPS
    }),
    JSON.stringify({
      step_index: 3,
      type: 'PLANNER_RESPONSE',
      created_at: new Date(baseMs + 15000).toISOString(),
      model: 'gemini-4-neon-xhigh',
      input_tokens: 8000,
      cache_read_tokens: 16000,
      output_tokens: 600,
    }),
    JSON.stringify({
      step_index: 4,
      type: 'GENERIC',
      created_at: new Date(baseMs + 25000).toISOString(), // 10s duration => 60.0 TPS
    }),
  ];

  const transcriptFile = path.join(convLogDir, 'transcript.jsonl');
  fs.writeFileSync(transcriptFile, lines.join('\n') + '\n', 'utf8');

  try {
    const now = baseMs + 60_000;
    const telemetry = readTranscriptTelemetry({ brainDir: tmpBrain, now, sleepyIdleMinutes: 10 });
    assert.ok(telemetry);
    assert.equal(telemetry.tps, 60);
    assert.equal(telemetry.tpsHistory.length, 2);
    assert.deepEqual(
      telemetry.tpsHistory.map((p) => p.value),
      [50, 60]
    );
    assert.equal(telemetry.totalWindowTurns, 2);
    assert.equal(telemetry.totalWindowTokens, 21100);
    assert.equal(telemetry.models.length, 2);
    assert.equal(telemetry.models[0].name, 'Gemini 4 Neon (XHigh)');
    assert.equal(telemetry.models[1].name, 'Gemini 4 Carbon (High)');
    assert.ok(telemetry.resetAt > now);
  } finally {
    fs.rmSync(tmpBrain, { recursive: true, force: true });
  }
});

test('mascot mood state machine and alert engine handle both quota and token telemetry accurately', () => {
  const now = 1_750_000_000_000;
  const thresholds = { warningQuotaPercent: 20, highTpsThreshold: 45, sleepyIdleMinutes: 10 };

  assert.equal(
    resolveMascotMood(
      { connected: true, lowestQuotaPercent: 76, tps: 18, lastActivityAt: now - 5000 },
      { thresholds, now }
    ),
    'happy'
  );

  assert.equal(
    resolveMascotMood(
      { connected: true, lowestQuotaPercent: null, tps: 58, lastActivityAt: now },
      { thresholds, now }
    ),
    'thinking'
  );

  assert.equal(
    resolveMascotMood(
      { connected: true, lowestQuotaPercent: 14, tps: 88, lastActivityAt: now },
      { thresholds, now }
    ),
    'warning'
  );

  assert.equal(
    resolveMascotMood(
      { connected: true, lowestQuotaPercent: null, tps: 0, lastActivityAt: now - 11 * 60 * 1000 },
      { thresholds, now }
    ),
    'sleepy'
  );

  const engine = new MascotAlertEngine();
  engine.evaluate(
    { connected: true, lowestQuotaPercent: 80, tps: 15, resetAt: now + 3600_000, models: [{ name: 'Claude Opus 4', remainingPercent: 80 }] },
    'happy',
    { now }
  );
  const warnAlert = engine.evaluate(
    { connected: true, lowestQuotaPercent: 12, tps: 20, resetAt: now + 3600_000, models: [{ name: 'Claude Opus 4', remainingPercent: 12 }] },
    'warning',
    { now: now + 2000 }
  );
  assert.ok(warnAlert);
  assert.equal(warnAlert.type, 'warning');
  assert.match(warnAlert.text, /12%/);
});

test('parseAgyUsageJson parses official agy usage --json and drops legacy v1 cache', () => {
  const now = Date.parse('2026-12-07T07:45:00.000Z');
  const parsed = parseAgyUsageJson(
    {
      status: 'SUCCESS',
      command: {
        name: 'usage',
        data: {
          groups: [
            {
              name: 'Gemini Models',
              description: 'Models within this group: Gemini 4 Hydrogen',
              buckets: [
                {
                  id: 'gemini-weekly',
                  name: 'Weekly Limit Remaining',
                  window: 'weekly',
                  remaining_fraction: 0.6233847,
                  reset_time: '2026-12-14T07:44:44Z',
                },
              ],
            },
          ],
        },
      },
    },
    now
  );

  assert.ok(parsed);
  assert.equal(parsed.version, 2);
  assert.equal(parsed.source, 'agy-cli');
  assert.equal(parsed.models.length, 1);
  assert.equal(parsed.models[0].name, 'Gemini · รายสัปดาห์');
  assert.equal(parsed.models[0].remainingPercent, 62.3);
  assert.equal(parsed.models[0].resetAt, Date.parse('2026-12-14T07:44:44Z'));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-cache-test-'));
  const cachePath = path.join(tmpDir, 'account-quota-cache.json');
  try {
    // Legacy v1 cache without version field must be rejected
    fs.writeFileSync(
      cachePath,
      JSON.stringify({
        capturedAt: now - 1000,
        models: [{ name: 'Gemini · รายสัปดาห์', metricType: 'quota', remainingPercent: 100, resetAt: null }],
      })
    );
    assert.equal(loadCachedAccountQuota(cachePath, now), null);

    saveCachedAccountQuota(cachePath, parsed);
    const loaded = loadCachedAccountQuota(cachePath, now);
    assert.ok(loaded);
    assert.equal(loaded.models[0].remainingPercent, 62.3);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('UsageMonitorService merges live agy CLI quota with transcript TPS and connects to LLM', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-hud-test-'));
  const brainDir = path.join(tmpDir, 'brain');
  const convLogDir = path.join(brainDir, 'c1', '.system_generated', 'logs');
  fs.mkdirSync(convLogDir, { recursive: true });

  const now = Date.now();
  fs.writeFileSync(
    path.join(convLogDir, 'transcript.jsonl'),
    [
      JSON.stringify({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        created_at: new Date(now - 12000).toISOString(),
        model: 'gemini-4-carbon-high',
        input_tokens: 4000,
        output_tokens: 615,
      }),
      JSON.stringify({
        step_index: 2,
        type: 'GENERIC',
        created_at: new Date(now - 2000).toISOString(), // 10s => 61.5 TPS
      }),
    ].join('\n') + '\n',
    'utf8'
  );

  const quotaCachePath = path.join(tmpDir, 'account-quota-cache.json');
  const execFileFn = async () => ({
    stdout: JSON.stringify({
      status: 'SUCCESS',
      command: {
        name: 'usage',
        data: {
          groups: [
            {
              name: 'Gemini Models',
              buckets: [
                {
                  id: 'gemini-weekly',
                  name: 'Weekly Limit Remaining',
                  window: 'weekly',
                  remaining_fraction: 0.74,
                  reset_time: new Date(now + 5400_000).toISOString(),
                },
              ],
            },
          ],
        },
      },
    }),
  });

  const settingsFile = path.join(tmpDir, 'settings.json');
  const store = new SettingsStore(settingsFile);

  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/v1/chat/completions' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const sysMsg = body.messages[0]?.content || '';
        assert.match(sysMsg, /\[LIVE TELEMETRY\]/);
        res.end(
          JSON.stringify({
            model: body.model,
            choices: [{ message: { content: 'โควตา Gemini เหลือ 74% ค่ะ 😊✨' } }],
          })
        );
      });
      return;
    }
    res.writeHead(404).end('{}');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    store.update({
      usage: {
        endpointUrl: 'antigravity://local',
      },
      chat: {
        apiBaseUrl: `http://127.0.0.1:${port}/v1`,
        model: 'test-coder',
      },
    });

    let lastPayload = null;
    const usageSvc = new UsageMonitorService(
      store,
      (p) => {
        lastPayload = p;
      },
      { brainDir, quotaCachePath, execFileFn, disableUiAutomation: true }
    );
    await usageSvc.pollNow();

    assert.ok(lastPayload);
    assert.equal(lastPayload.snapshot.connected, true);
    assert.equal(lastPayload.snapshot.telemetryMode, 'account-quota');
    assert.equal(lastPayload.snapshot.quotaSource, 'agy-cli');
    assert.equal(lastPayload.snapshot.lowestQuotaPercent, 74);
    assert.equal(lastPayload.snapshot.models.length, 2); // 1 quota + 1 active transcript model
    assert.equal(lastPayload.snapshot.tps, 61.5);
    assert.ok(lastPayload.snapshot.resetAt > now);
    assert.equal(lastPayload.tpsHistory.length, 1);
    assert.equal(lastPayload.mood, 'thinking');

    const chatSvc = new ChatService(store);
    const chatRes = await chatSvc.sendMessage('โควตาเหลือเท่าไหร่', lastPayload.snapshot, lastPayload.mood);
    assert.equal(chatRes.ok, true);
    assert.equal(chatRes.provider, 'llm');
    assert.match(chatRes.reply, /74%/);
    assert.doesNotMatch(chatRes.reply, /\p{Extended_Pictographic}/u);

    const ctx = buildTelemetryContext(lastPayload.snapshot, lastPayload.mood);
    assert.match(ctx, /61\.5 TPS/);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Project enforces zero mockup files, bundled Hunter Field Journal fonts, line-md icons only, and zero emojis', () => {
  assert.equal(
    stripEmojis('สวัสดีค่ะ 😊 โควตา #1 เหลือ 64.5% ⚡'),
    'สวัสดีค่ะ โควตา #1 เหลือ 64.5%'
  );

  const rootDir = path.resolve(__dirname, '..');
  assert.equal(fs.existsSync(path.join(rootDir, 'src/shared/mock-engine.js')), false);
  assert.equal(fs.existsSync(path.join(rootDir, 'scripts/mock-usage-server.js')), false);

  const pkgJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert.equal(pkgJson.scripts['mock-server'], undefined);

  const html = fs.readFileSync(path.join(rootDir, 'src/renderer/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'src/renderer/styles.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'src/renderer/app.js'), 'utf8');
  const iconsJs = fs.readFileSync(path.join(rootDir, 'src/renderer/line-md-icons.js'), 'utf8');
  const readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');

  assert.doesNotMatch(html, /codicon/i);
  assert.doesNotMatch(css, /codicon|mock-controls|sim-btn/i);
  assert.doesNotMatch(appJs, /codicon|draftUsageMode|autoFallbackToMock/i);
  assert.match(css, /@media\s*\(max-width:\s*380px\)/);
  assert.match(html, /id="btnMiniRefresh"/);
  assert.match(html, /id="miniMoodBadge"/);

  const htmlIcons = [...html.matchAll(/data-icon="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(htmlIcons.length >= 18);
  for (const iconName of htmlIcons) {
    assert.match(iconName, /^line-md:[a-z0-9-]+$/);
    assert.ok(iconsJs.includes(`"${iconName}"`), `Missing registered icon: ${iconName}`);
  }

  const jsIcons = [...appJs.matchAll(/['"](line-md:[a-z0-9-]+)['"]/g)].map((m) => m[1]);
  assert.ok(jsIcons.length >= 6);
  for (const iconName of jsIcons) {
    assert.ok(iconsJs.includes(`"${iconName}"`), `Missing dynamic icon: ${iconName}`);
  }

  const fontUrls = [...css.matchAll(/url\(['"]\.\.\/\.\.\/(assets\/fonts\/[^'"]+\.woff2)['"]\)/g)].map(
    (m) => m[1]
  );
  assert.equal(fontUrls.length, 17);
  for (const relFont of fontUrls) {
    assert.ok(fs.existsSync(path.join(rootDir, relFont)), `Missing font file: ${relFont}`);
  }

  for (const content of [html, css, appJs, readme]) {
    assert.doesNotMatch(content, /\p{Extended_Pictographic}|\p{Emoji_Presentation}/u);
  }
});
