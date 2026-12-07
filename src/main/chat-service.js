'use strict';

const { formatCountdown, formatCompactTokens } = require('../shared/normalizer');
const { DEFAULT_SYSTEM_PROMPT, stripEmojis } = require('../shared/defaults');

function buildTelemetryContext(snapshot, mood) {
  if (!snapshot || snapshot.connected === false) {
    return '[LIVE TELEMETRY] ยังไม่มีข้อมูลการใช้งานจริงจากระบบ';
  }
  const modelsText = (snapshot.models || [])
    .map((m) => {
      const resetStr = formatCountdown(m.resetAt || snapshot.resetAt);
      if (typeof m.remainingPercent === 'number') {
        return `- ${m.name}: คงเหลือ ${m.remainingPercent.toFixed(1)}% ใช้ไป ${m.usedPercent.toFixed(1)}% (รีเซ็ตอีก ${resetStr})`;
      }
      return `- ${m.name}: ใช้งานจริง ${formatCompactTokens(m.totalTokens)} tokens [Input ${m.inputTokens.toLocaleString()}, Output ${m.outputTokens.toLocaleString()}, Cache ${m.cacheReadTokens.toLocaleString()}] จำนวน ${m.turnCount} รอบ (รอบหน้าต่างรีเซ็ตอีก ${resetStr})`;
    })
    .join('\n');

  return [
    '[LIVE TELEMETRY]',
    `Telemetry Mode: ${snapshot.telemetryMode || 'live'} (${snapshot.connected ? 'connected' : 'offline'})`,
    `Window: ${snapshot.windowLabel || '5 ชม.'}`,
    `Mascot Mood: ${mood}`,
    `Current Generation Speed: ${snapshot.tps != null ? snapshot.tps.toFixed(1) : '0.0'} TPS`,
    `Next Reset Countdown: ${formatCountdown(snapshot.resetAt)}`,
    'Active Models:',
    modelsText || '- N/A',
  ].join('\n');
}

function buildOfflineReply(userMessage, snapshot, mood) {
  const msg = String(userMessage || '').toLowerCase();
  const models = snapshot?.models || [];

  const summary = models
    .map((m) => {
      if (typeof m.remainingPercent === 'number') {
        return `${m.shortName || m.name} เหลือ ${Math.round(m.remainingPercent)}%`;
      }
      return `${m.shortName || m.name} ใช้จริง ${formatCompactTokens(m.totalTokens)} tok (${m.turnCount} รอบ)`;
    })
    .join(' · ');

  if (/ประหยัด|เคล็ดลับ/.test(msg)) {
    return 'ลองระบุไฟล์หรือฟังก์ชันเป้าหมายให้ชัดเจนตั้งแต่ข้อความแรก และแยกงานใหญ่เป็นย่อยๆ จะช่วยลด Input Tokens ต่อรอบได้มากเลยค่ะ';
  }
  if (/รีเซ็ต|reset/.test(msg)) {
    return snapshot?.resetAt
      ? `รอบรีเซ็ตหน้าต่างใช้งานถัดไปอีก ${formatCountdown(snapshot.resetAt)} ค่ะ`
      : 'ตอนนี้อยู่นอกช่วงหน้าต่างนับถอยหลัง หรือยังไม่มีรอบรีเซ็ตที่กำลังเดินอยู่ค่ะ';
  }
  if (/โควตา|quota|เหลือ|สถานะ|status|tps|token|โทเคน/.test(msg)) {
    if (!snapshot || (!models.length && !snapshot.connected)) {
      return 'ออร่ายังไม่พบข้อมูลการใช้งานจริงในขณะนี้ค่ะ';
    }
    const warning = mood === 'warning' ? ' มีโมเดลที่โควตาใกล้หมดแล้วนะคะ' : '';
    const tpsText = snapshot.tps != null ? snapshot.tps.toFixed(1) : '0.0';
    return `${summary || 'ยังไม่มีรายการโมเดล'} · ความเร็วล่าสุด ${tpsText} TPS ค่ะ${warning}`;
  }
  if (/มุก|joke|เล่าอะไร/.test(msg)) {
    return 'ทำไมโปรแกรมเมอร์ชอบฤดูหนาวคะ? เพราะมีโอกาสเจอ cache เย็นๆ ค่ะ';
  }
  if (/ทัก|สวัสดี|หวัดดี|hello|\bhi\b|แนะนำตัว|ชื่ออะไร/.test(msg)) {
    return 'สวัสดีค่ะ ออร่าเอง ผู้ช่วยประจำสมุดภาคสนาม ถามข้อมูลโควตา จำนวน Token จริง ความเร็ว TPS หรือเวลารีเซ็ตได้เลยนะคะ';
  }
  if (/ขอบคุณ|thanks|thank you/.test(msg)) {
    return 'ยินดีค่ะ เรียกออร่าตรวจสถานะได้เสมอนะคะ';
  }
  return 'ตอนนี้ออร่าอ่านข้อมูลจริงจากเครื่องโดยตรงค่ะ สามารถตอบสถานะโมเดล จำนวน Token ความเร็ว TPS และเวลารีเซ็ตได้ทันที หรือเชื่อมต่อเซิร์ฟเวอร์ LLM ใน Settings เพื่อคุยอิสระเพิ่มเติมได้ค่ะ';
}

const ANTHROPIC_VERSION = '2023-06-01';

// ผู้ให้บริการ: 'anthropic' ใช้ Messages API ของ Claude โดยตรง นอกนั้นใช้รูปแบบ OpenAI-compatible
function resolveProvider(cfg) {
  if (cfg.provider === 'anthropic' || cfg.provider === 'openai') return cfg.provider;
  return /api\.anthropic\.com/i.test(String(cfg.apiBaseUrl || '')) ? 'anthropic' : 'openai';
}

function cleanBaseUrl(raw) {
  let base = String(raw || 'http://127.0.0.1:11434/v1').trim().replace(/\/+$/, '');
  for (const suffix of ['/chat/completions', '/messages']) {
    if (base.endsWith(suffix)) base = base.slice(0, -suffix.length);
  }
  return base;
}

function buildHeaders(provider, apiKey) {
  const key = String(apiKey || '').trim();
  const headers = { 'Content-Type': 'application/json' };
  if (provider === 'anthropic') {
    headers['anthropic-version'] = ANTHROPIC_VERSION;
    if (key) headers['x-api-key'] = key;
  } else if (key) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function fetchModelIds(baseUrl, headers, timeoutMs = 6000) {
  const res = await fetch(`${baseUrl}/models`, { method: 'GET', headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}${body ? `: ${body.slice(0, 120)}` : ''}`);
  }
  const data = await res.json();
  const list = data?.data || data?.models || [];
  return list
    .map((m) => (typeof m === 'string' ? m : m?.id || m?.name))
    .filter((id) => typeof id === 'string' && id.trim())
    .map((id) => id.replace(/^models\//, '').trim());
}

async function discoverFirstAvailableModel(baseUrl, headers) {
  try {
    const ids = await fetchModelIds(baseUrl, headers, 2500);
    return ids[0] || null;
  } catch {
    return null;
  }
}

// โมเดลที่ใช้แชทข้อความไม่ได้ (เสียง ภาพ embedding ฯลฯ) ไม่แสดงในรายการให้เลือก
const NON_CHAT_MODEL = /tts|embed|whisper|dall-e|imagen|image|veo|sora|audio|transcribe|realtime|moderation|robotics|computer-use|live|aqa|banana|speech|rerank/i;
function isChatModel(id) {
  return !NON_CHAT_MODEL.test(String(id));
}

const isLocalUrl = (baseUrl) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(baseUrl);

// แปลงข้อผิดพลาดจากผู้ให้บริการเป็นข้อความที่บอกวิธีแก้
function friendlyError(status, body, model) {
  let detail = '';
  try {
    const parsed = JSON.parse(body);
    const item = Array.isArray(parsed) ? parsed[0] : parsed;
    detail = item?.error?.message || item?.message || '';
  } catch {
    detail = body || '';
  }
  detail = String(detail).replace(/\s+/g, ' ').trim().slice(0, 140);
  const hint = {
    400: 'คำขอไม่ถูกต้อง หรือโมเดลนี้ใช้แชทข้อความไม่ได้',
    401: 'API Key ไม่ถูกต้อง',
    403: 'API Key ไม่มีสิทธิ์ใช้โมเดลหรือบริการนี้',
    404: `ไม่พบโมเดล "${model}" หรือบัญชีนี้ใช้ไม่ได้แล้ว กด "ดึงรายชื่อโมเดล" แล้วเลือกรุ่นใหม่`,
    429: 'เกินโควตา/อัตราการใช้ของบัญชี (รุ่นใหญ่บางรุ่นไม่มีโควตาฟรี ลองรุ่น flash หรือ lite)',
    500: 'เซิร์ฟเวอร์ของผู้ให้บริการขัดข้อง ลองใหม่ภายหลัง',
    502: 'เซิร์ฟเวอร์ของผู้ให้บริการขัดข้อง ลองใหม่ภายหลัง',
    503: 'โมเดลนี้มีผู้ใช้หนาแน่นชั่วคราว ลองใหม่อีกครั้งหรือเปลี่ยนรุ่น',
  }[status];
  return `HTTP ${status}${hint ? ` ${hint}` : ''}${detail ? ` (${detail})` : ''}`;
}

// ข้อผิดพลาด 400 ที่เกิดจากพารามิเตอร์ที่โมเดลรุ่นใหม่ไม่รับ (เช่น max_tokens, temperature)
function isParameterError(status, body) {
  return status === 400 && /max_tokens|max_completion_tokens|temperature|unsupported|not supported|unknown (field|parameter)/i.test(body);
}

function extractReply(provider, data) {
  if (provider === 'anthropic') {
    return (data?.content || [])
      .filter((block) => block?.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim();
  }
  const content = data?.choices?.[0]?.message?.content ?? data?.message?.content;
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('').trim();
  }
  return typeof content === 'string' ? content.trim() : '';
}

class ChatService {
  constructor(settingsStore) {
    this.settingsStore = settingsStore;
    this.history = [];
  }

  clearHistory() {
    this.history = [];
  }

  // ส่งคำขอหนึ่งครั้ง; ถ้าโมเดลปฏิเสธพารามิเตอร์ จะลองใหม่ด้วยชุดพารามิเตอร์ที่รุ่นใหม่รองรับ
  async requestCompletion({ provider, baseUrl, headers, model, system, messages, chatCfg, signal }) {
    const maxTokens = Math.max(64, Number(chatCfg.maxTokens) || 800);
    const temperature = Number(chatCfg.temperature ?? 0.75);
    const send = (body, url) =>
      fetch(url, { method: 'POST', headers, signal, body: JSON.stringify(body) });

    if (provider === 'anthropic') {
      const url = `${baseUrl}/messages`;
      const body = { model, max_tokens: maxTokens, system, messages, temperature };
      let res = await send(body, url);
      if (!res.ok && res.status === 400) {
        const text = await res.clone().text().catch(() => '');
        if (isParameterError(400, text)) {
          delete body.temperature;
          res = await send(body, url);
        }
      }
      return res;
    }

    const url = `${baseUrl}/chat/completions`;
    const fullMessages = [{ role: 'system', content: system }, ...messages];
    let res = await send({ model, messages: fullMessages, temperature, max_tokens: maxTokens, stream: false }, url);
    if (!res.ok && res.status === 400) {
      const text = await res.clone().text().catch(() => '');
      if (isParameterError(400, text)) {
        // โมเดลแบบ reasoning (เช่นตระกูล GPT-5) ใช้ max_completion_tokens และค่า temperature เริ่มต้น
        res = await send({ model, messages: fullMessages, max_completion_tokens: Math.max(maxTokens, 2048), stream: false }, url);
      }
    }
    return res;
  }

  async listModels(overrides = {}) {
    const cfg = { ...this.settingsStore.get().chat, ...overrides };
    const provider = resolveProvider(cfg);
    const baseUrl = cleanBaseUrl(cfg.apiBaseUrl);
    try {
      const all = [...new Set(await fetchModelIds(baseUrl, buildHeaders(provider, cfg.apiKey)))];
      return { ok: true, models: all.filter(isChatModel).sort(), hidden: all.filter((id) => !isChatModel(id)).length };
    } catch (err) {
      return { ok: false, error: err.name === 'TimeoutError' ? 'Timeout' : err.message };
    }
  }

  // ทดสอบการเชื่อมต่อด้วยค่าจากฟอร์ม (ยังไม่บันทึก) ส่งข้อความสั้นหนึ่งครั้ง
  async testConnection(overrides = {}) {
    const cfg = { ...this.settingsStore.get().chat, ...overrides, offlineFallback: false, maxTokens: 400 };
    const probe = new ChatService({ get: () => ({ chat: cfg }) });
    const started = Date.now();
    const res = await probe.sendMessage('ตอบกลับสั้น ๆ ว่า "เชื่อมต่อสำเร็จ"', null, 'happy', { systemPrompt: 'ตอบสั้นที่สุด' });
    return { ...res, ms: Date.now() - started };
  }

  async sendMessage(userText, snapshot, mood, options = {}) {
    const text = String(userText || '').trim();
    if (!text) {
      return { ok: false, error: 'Empty message' };
    }

    const chatCfg = this.settingsStore.get().chat;
    const provider = resolveProvider(chatCfg);
    const baseUrl = cleanBaseUrl(chatCfg.apiBaseUrl);
    const headers = buildHeaders(provider, chatCfg.apiKey);
    const persona = options.systemPrompt || chatCfg.systemPrompt || DEFAULT_SYSTEM_PROMPT;
    const system = `${persona}\n\n${buildTelemetryContext(snapshot, mood)}`;
    const messages = [...this.history.slice(-8), { role: 'user', content: text }];

    const timeoutMs = Math.max(10, Number(chatCfg.timeoutSec) || 60) * 1000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      let activeModel = chatCfg.model || 'qwen2.5-coder:7b';
      const request = (model) =>
        this.requestCompletion({ provider, baseUrl, headers, model, system, messages, chatCfg, signal: controller.signal });
      let res = await request(activeModel);

      // เซิร์ฟเวอร์ไม่ว่างชั่วคราว: รอสั้น ๆ แล้วลองอีกครั้ง
      if ([500, 502, 503].includes(res.status)) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        res = await request(activeModel);
      }

      // เฉพาะ Ollama/LM Studio ในเครื่อง: ถ้าไม่มีโมเดลที่ตั้งไว้ ให้ใช้โมเดลที่ติดตั้งอยู่จริงแทน
      // (บน Cloud ห้ามเดา เพราะอาจได้โมเดลเสียงหรือภาพที่ใช้แชทไม่ได้)
      if (res.status === 404 && isLocalUrl(baseUrl)) {
        const discovered = await discoverFirstAvailableModel(baseUrl, headers);
        if (discovered && discovered !== activeModel) {
          activeModel = discovered;
          res = await request(activeModel);
        }
      }

      clearTimeout(timer);

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(friendlyError(res.status, errBody, activeModel));
      }

      const data = await res.json();
      const fallbackText = 'ออร่าไม่ได้รับข้อความตอบกลับจากโมเดลค่ะ ลองส่งอีกครั้งนะคะ';
      const reply = stripEmojis(extractReply(provider, data)) || fallbackText;

      this.history.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
      if (this.history.length > 20) {
        this.history = this.history.slice(-20);
      }

      return {
        ok: true,
        reply,
        provider: 'llm',
        model: data?.model || activeModel,
      };
    } catch (err) {
      clearTimeout(timer);
      const reason = err.name === 'AbortError' ? `Timeout ${Math.round(timeoutMs / 1000)}s` : err.message;
      if (chatCfg.offlineFallback !== false) {
        const fallbackReply = stripEmojis(buildOfflineReply(text, snapshot, mood));
        this.history.push(
          { role: 'user', content: text },
          { role: 'assistant', content: fallbackReply }
        );
        return {
          ok: true,
          reply: fallbackReply,
          provider: 'local-telemetry',
          warning: reason,
        };
      }
      return {
        ok: false,
        error: reason,
      };
    }
  }
}

module.exports = {
  ChatService,
  isChatModel,
  friendlyError,
  resolveProvider,
  cleanBaseUrl,
  buildHeaders,
  extractReply,
  buildTelemetryContext,
  buildOfflineReply,
};
