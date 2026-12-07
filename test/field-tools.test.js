'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeSessions, cacheEfficiency, activeDuration } = require('../src/main/field-stats');
const { estimateBurn, evaluateQuotaAlerts, QuotaTrend } = require('../src/main/quota-watch');
const { parseAgyModels, sessionTitle } = require('../src/main/local-server');

const HOUR = 3600 * 1000;
const turn = (at, model, input, output, cache = 0) => ({
  at, endAt: at + 20000, model, inputTokens: input, outputTokens: output, cacheReadTokens: cache,
});

test('field stats split today / 7 days / all and pick the main model of each chat', () => {
  const now = new Date(2026, 11, 7, 15, 0, 0).getTime();
  const old = now - 20 * 24 * HOUR;
  const sessions = [
    { id: 'a', title: 'แก้บั๊ก', firstAt: now - HOUR, lastEventAt: now - 10 * 60000,
      turns: [turn(now - HOUR, 'gemini-4-neon-xhigh', 1000, 200, 9000), turn(now - 50 * 60000, 'claude-opus-5-5-high', 100, 50, 0)] },
    { id: 'b', title: 'งานเก่า', firstAt: old, lastEventAt: old, turns: [turn(old, 'gemini-4-carbon-high', 500, 100, 500)] },
    { id: 'c', title: '', firstAt: now - 2 * HOUR, lastEventAt: now - 2 * HOUR, turns: [] },
  ];
  const s = summarizeSessions(sessions, now);
  assert.deepEqual(s.totals.today, { input: 1100, output: 250, cacheRead: 9000, turns: 2, chats: 2 });
  assert.equal(s.totals.week.chats, 2);
  assert.equal(s.totals.all.chats, 3);
  assert.equal(s.totals.all.output, 350);
  assert.equal(s.cache.efficiency, cacheEfficiency({ input: 1600, cacheRead: 9500 }));
  assert.equal(s.daily.length, 7);
  assert.equal(s.daily[6].total, 1350);
  assert.equal(s.daily[6].models[0].model, 'gemini-4-neon-xhigh');
  assert.equal(s.recent[0].title, 'แก้บั๊ก');
  assert.equal(s.recent[0].model, 'gemini-4-neon-xhigh');
  assert.equal(s.recent.length, 2);
  assert.deepEqual(s.usedModels.sort(), ['claude-opus-5-5-high', 'gemini-4-neon-xhigh']);
});

test('active duration ignores long idle gaps between turns', () => {
  const t0 = 0;
  const turns = [turn(t0, 'm', 1, 1), turn(t0 + 2 * 60000, 'm', 1, 1), turn(t0 + 5 * HOUR, 'm', 1, 1)];
  assert.equal(activeDuration(turns), 2 * 60000 + 10 * 60000 + 20000);
});

test('burn rate uses the last hour and predicts depletion or reset first', () => {
  const now = 10 * HOUR;
  const points = [{ t: now - HOUR, pct: 80 }, { t: now - 30 * 60000, pct: 75 }, { t: now, pct: 70 }];
  const burn = estimateBurn(points, now, now + 2 * HOUR);
  assert.equal(burn.ratePerHour, 10);
  assert.equal(burn.etaMs, 7 * HOUR);
  assert.equal(burn.resetsFirst, true);
  assert.equal(estimateBurn([{ t: now - 60000, pct: 50 }, { t: now, pct: 49 }], now, null), null);
  assert.equal(estimateBurn([{ t: now - HOUR, pct: 50 }, { t: now, pct: 50 }], now, null).ratePerHour, 0);
});

test('quota trend restarts its line after a reset', () => {
  const trend = new QuotaTrend(null);
  const name = 'Gemini · 5 ชั่วโมง';
  trend.record([{ name, remainingPercent: 30 }], 0);
  trend.record([{ name, remainingPercent: 20 }], HOUR);
  trend.record([{ name, remainingPercent: 100 }], 2 * HOUR);
  assert.deepEqual(trend.series[name], [{ t: 2 * HOUR, pct: 100 }]);
});

test('quota alerts fire once per level drop and on reset, never on first sight', () => {
  const cfg = { warningPercent: 20, criticalPercent: 5 };
  const name = 'Claude / GPT · 5 ชั่วโมง';
  let r = evaluateQuotaAlerts(null, [{ name, remainingPercent: 3 }], cfg);
  assert.deepEqual(r.events, []);
  r = evaluateQuotaAlerts(null, [{ name, remainingPercent: 50 }], cfg);
  r = evaluateQuotaAlerts(r.state, [{ name, remainingPercent: 18 }], cfg);
  assert.deepEqual(r.events.map((e) => e.type), ['warn']);
  r = evaluateQuotaAlerts(r.state, [{ name, remainingPercent: 17 }], cfg);
  assert.deepEqual(r.events, []);
  r = evaluateQuotaAlerts(r.state, [{ name, remainingPercent: 4 }], cfg);
  assert.deepEqual(r.events.map((e) => e.type), ['critical']);
  r = evaluateQuotaAlerts(r.state, [{ name, remainingPercent: 100 }], cfg);
  assert.deepEqual(r.events.map((e) => e.type), ['reset']);
  r = evaluateQuotaAlerts(r.state, [{ name, remainingPercent: 100 }], cfg);
  assert.deepEqual(r.events, []);
});

test('agy models output and chat titles are parsed cleanly', () => {
  assert.deepEqual(parseAgyModels('Fetching available models...\r\ngemini-4-neon-high\tGemini 4 Neon (High)\r\nclaude-opus-5-5-low\tClaude Opus 5.5 (Low)\r\n'), [
    { id: 'gemini-4-neon-high', name: 'Gemini 4 Neon (High)' },
    { id: 'claude-opus-5-5-low', name: 'Claude Opus 5.5 (Low)' },
  ]);
  assert.equal(sessionTitle('<USER_REQUEST>\n  เปลี่ยน   font\n</USER_REQUEST>'), 'เปลี่ยน font');
  assert.equal(sessionTitle('x'.repeat(100)).length, 64);
});
