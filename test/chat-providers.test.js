'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ChatService, resolveProvider, cleanBaseUrl } = require('../src/main/chat-service');
const { LLM_PRESETS, DEFAULT_SETTINGS, UI_FONTS, DISPLAY_FONTS } = require('../src/shared/defaults');

const store = (chat) => ({ get: () => ({ chat: { ...DEFAULT_SETTINGS.chat, ...chat } }) });
const snapshot = { connected: false, models: [] };

// แทนที่ fetch ชั่วคราวและเก็บคำขอทั้งหมดไว้ตรวจ
function mockFetch(responder) {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url, init = {}) => {
    const call = { url, method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null };
    calls.push(call);
    const { status = 200, json } = responder(call, calls.length);
    return new Response(JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { calls, restore: () => { global.fetch = original; } };
}

test('provider presets cover flagship clouds and locals with valid base URLs', () => {
  const ids = LLM_PRESETS.map((p) => p.id);
  for (const id of ['anthropic', 'openai', 'gemini', 'xai', 'deepseek', 'mistral', 'openrouter', 'ollama', 'lmstudio', 'custom']) {
    assert.ok(ids.includes(id), id);
  }
  for (const p of LLM_PRESETS) {
    assert.ok(['anthropic', 'openai'].includes(p.provider), p.id);
    if (p.id !== 'custom') assert.match(p.apiBaseUrl, /^https?:\/\//, p.id);
  }
  assert.equal(resolveProvider({ apiBaseUrl: 'https://api.anthropic.com/v1' }), 'anthropic');
  assert.equal(resolveProvider({ apiBaseUrl: 'https://api.openai.com/v1' }), 'openai');
  assert.equal(cleanBaseUrl('https://api.anthropic.com/v1/messages/'), 'https://api.anthropic.com/v1');
  assert.equal(cleanBaseUrl('http://127.0.0.1:11434/v1/chat/completions'), 'http://127.0.0.1:11434/v1');
  assert.ok(UI_FONTS.anuphan && DISPLAY_FONTS.cinzel);
});

test('Anthropic Claude uses the native Messages API with a separate system prompt', async () => {
  const fetchMock = mockFetch(() => ({ json: { model: 'claude-opus-5-5', content: [{ type: 'text', text: 'สวัสดีจาก Claude' }] } }));
  try {
    const chat = new ChatService(store({ provider: 'anthropic', apiBaseUrl: 'https://api.anthropic.com/v1', apiKey: 'sk-ant-test', model: 'claude-opus-5-5' }));
    const res = await chat.sendMessage('ทดสอบ', snapshot, 'happy', { systemPrompt: 'คุณคือออร่า' });
    assert.equal(res.ok, true);
    assert.equal(res.provider, 'llm');
    assert.equal(res.reply, 'สวัสดีจาก Claude');
    const [call] = fetchMock.calls;
    assert.equal(call.url, 'https://api.anthropic.com/v1/messages');
    assert.equal(call.headers['x-api-key'], 'sk-ant-test');
    assert.equal(call.headers['anthropic-version'], '2023-06-01');
    assert.equal(call.headers.Authorization, undefined);
    assert.match(call.body.system, /^คุณคือออร่า/);
    assert.deepEqual(call.body.messages, [{ role: 'user', content: 'ทดสอบ' }]);
    assert.equal(call.body.max_tokens, 800);
  } finally {
    fetchMock.restore();
  }
});

test('OpenAI-compatible request retries with max_completion_tokens when a model rejects max_tokens', async () => {
  const fetchMock = mockFetch((call, n) => n === 1
    ? { status: 400, json: { error: { message: "Unsupported parameter: 'max_tokens'" } } }
    : { json: { model: 'gpt-5', choices: [{ message: { content: 'ok' } }] } });
  try {
    const chat = new ChatService(store({ provider: 'openai', apiBaseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test', model: 'gpt-5' }));
    const res = await chat.sendMessage('hi', snapshot, 'happy');
    assert.equal(res.reply, 'ok');
    assert.equal(fetchMock.calls.length, 2);
    assert.equal(fetchMock.calls[0].url, 'https://api.openai.com/v1/chat/completions');
    assert.equal(fetchMock.calls[0].headers.Authorization, 'Bearer sk-test');
    assert.equal(fetchMock.calls[0].body.messages[0].role, 'system');
    assert.equal(fetchMock.calls[1].body.max_tokens, undefined);
    assert.equal(fetchMock.calls[1].body.temperature, undefined);
    assert.ok(fetchMock.calls[1].body.max_completion_tokens >= 2048);
  } finally {
    fetchMock.restore();
  }
});

test('listModels reads OpenAI and Anthropic style model lists', async () => {
  const fetchMock = mockFetch((call) => ({
    json: call.url.includes('anthropic')
      ? { data: [{ id: 'claude-sonnet-5-5' }, { id: 'claude-opus-5-5' }] }
      : { data: [{ id: 'models/gemini-2.5-pro' }] },
  }));
  try {
    const chat = new ChatService(store({}));
    const claude = await chat.listModels({ provider: 'anthropic', apiBaseUrl: 'https://api.anthropic.com/v1', apiKey: 'k' });
    assert.deepEqual(claude.models, ['claude-opus-5-5', 'claude-sonnet-5-5']);
    assert.equal(fetchMock.calls[0].headers['x-api-key'], 'k');
    const gemini = await chat.listModels({ provider: 'openai', apiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', apiKey: 'g' });
    assert.deepEqual(gemini.models, ['gemini-2.5-pro']);
  } finally {
    fetchMock.restore();
  }
});

test('cloud 404 reports a clear error instead of guessing a non-chat model', async () => {
  const fetchMock = mockFetch(() => ({ status: 404, json: { error: { message: 'models/gemini-2.5-pro is not found' } } }));
  try {
    const chat = new ChatService(store({ provider: 'openai', apiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', apiKey: 'g', model: 'gemini-2.5-pro', offlineFallback: true }));
    const res = await chat.sendMessage('hi', snapshot, 'happy');
    assert.equal(res.provider, 'local-telemetry');
    assert.match(res.warning, /HTTP 404/);
    assert.ok(fetchMock.calls.every((c) => !c.url.endsWith('/models')), 'no model discovery on cloud');
  } finally {
    fetchMock.restore();
  }
});

test('503 is retried once and non-chat models are hidden from the list', async () => {
  const fetchMock = mockFetch((call, n) => {
    if (call.url.endsWith('/models')) return { json: { data: [{ id: 'models/gemini-3.5-flash' }, { id: 'models/gemini-2.5-pro-preview-tts' }, { id: 'models/text-embedding-004' }] } };
    return n === 1 ? { status: 503, json: { error: { message: 'overloaded' } } } : { json: { choices: [{ message: { content: 'ok' } }] } };
  });
  try {
    const chat = new ChatService(store({ provider: 'openai', apiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', apiKey: 'g', model: 'gemini-3.5-flash' }));
    const res = await chat.sendMessage('hi', snapshot, 'happy');
    assert.equal(res.reply, 'ok');
    assert.equal(fetchMock.calls.length, 2);
    const list = await chat.listModels({});
    assert.deepEqual(list.models, ['gemini-3.5-flash']);
    assert.equal(list.hidden, 2);
  } finally {
    fetchMock.restore();
  }
});
