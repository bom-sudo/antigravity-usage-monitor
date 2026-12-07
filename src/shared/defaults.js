'use strict';

const LEGACY_SYSTEM_PROMPT = `คุณคือ "น้องกราวิตี้ (AURA-01)" มาสคอต AI สไตล์ Cyberpunk คู่ใจนักพัฒนาที่ลอยอยู่บนหน้าจอ Windows
บุคลิก: กวนๆ น่ารัก ขี้เล่น เป็นกันเอง ใช้ภาษาไทยปนศัพท์เทคนิคแบบสาย Dev (ตอบสั้น กระชับ 1-3 ประโยค อ่านง่ายในกล่องแชทขนาดเล็ก)
หน้าที่หลัก:
1. ช่วยตอบคำถามเรื่องโค้ด แก้บั๊ก และแนะนำเทคนิคโปรแกรมมิ่งแบบตรงจุด
2. คอยรายงานสถานะโควตาโมเดล AI (Claude Opus, Claude Sonnet, Gemini), ความเร็ว TPS และเวลานับถอยหลังรีเซ็ตจากข้อมูล [LIVE TELEMETRY] ที่แนบมาให้เสมอ
3. แซวผู้ใช้เบาๆ อย่างน่ารักถ้าปั่นโค้ดแรงจนโควตาใกล้หมด หรือหายไปนานจนน้องง่วง`;

const DEFAULT_SYSTEM_PROMPT = `คุณคือออร่า (AURA-01) ผู้ช่วยสาว AI ไซเบอร์เนโกะในวิดเจ็ต Antigravity บน Windows
แทนตัวเองว่าออร่าหรือฉัน ตอบภาษาไทยเป็นกันเอง ลงท้ายด้วยค่ะ คะ หรือนะคะอย่างเป็นธรรมชาติ ขี้เล่นพอประมาณและเรียกผู้ใช้ว่าคุณ
ตอบสั้นประมาณ 1–3 ประโยค ช่วยเรื่องโค้ดเมื่อได้รับคำถาม และเล่าเรื่องหรือตอบเล่นได้ตามบริบท ห้ามใช้อิโมจิหรือสัญลักษณ์รูปภาพในข้อความตอบกลับเด็ดขาด
เมื่อผู้ใช้ถามสถานะ ใช้ข้อมูลจริงจาก [LIVE TELEMETRY] เท่านั้น ห้ามสมมติตัวเลขขึ้นเอง และบอกตามตรงเมื่อข้อมูลที่ถามยังไม่มี`;

const ENDPOINT_PRESETS = [
  { id: 'local-auto', label: 'Antigravity บนเครื่องนี้ (อัตโนมัติ)', endpointUrl: 'antigravity://local',
    httpMethod: 'GET', requestBody: '', customHeaderName: '', customHeaderValue: '' },
  {
    id: 'usage-monitor-local',
    label: 'Antigravity Usage Monitor (127.0.0.1:8787)',
    endpointUrl: 'http://127.0.0.1:8787/api/usage',
    httpMethod: 'GET',
    requestBody: '',
    customHeaderName: 'Authorization',
    customHeaderValue: '',
  },
  {
    id: 'proxy-account-limits',
    label: 'Local Proxy Account Limits (127.0.0.1:8080)',
    endpointUrl: 'http://127.0.0.1:8080/account-limits',
    httpMethod: 'GET',
    requestBody: '',
    customHeaderName: '',
    customHeaderValue: '',
  },
  {
    id: 'language-server-rpc',
    label: 'Antigravity Local Language Server (GetUserStatus)',
    endpointUrl: 'https://127.0.0.1:42100/exa.language_server_pb.LanguageServerService/GetUserStatus',
    httpMethod: 'POST',
    requestBody: '{"metadata":{"ideName":"antigravity"}}',
    customHeaderName: 'X-Codeium-Csrf-Token',
    customHeaderValue: '',
  },
];

// ผู้ให้บริการ AI ที่เลือกได้ใน Settings → AI Chat
// provider: 'anthropic' = Claude Messages API, 'openai' = รูปแบบ OpenAI-compatible (/chat/completions)
// ชื่อโมเดลเป็นค่าเริ่มต้นเท่านั้น กด "ดึงรายชื่อโมเดล" เพื่อดูรุ่นล่าสุดที่บัญชีใช้ได้
const LLM_PRESETS = [
  { id: 'anthropic', group: 'Cloud', label: 'Anthropic Claude', provider: 'anthropic',
    apiBaseUrl: 'https://api.anthropic.com/v1', model: 'claude-opus-5-5', needsKey: true,
    suggestions: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'] },
  { id: 'openai', group: 'Cloud', label: 'OpenAI', provider: 'openai',
    apiBaseUrl: 'https://api.openai.com/v1', model: 'gpt-5', needsKey: true,
    suggestions: ['gpt-5', 'gpt-5-mini'] },
  { id: 'gemini', group: 'Cloud', label: 'Google Gemini', provider: 'openai',
    apiBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash-lite', needsKey: true,
    suggestions: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3.1-pro-preview', 'gemini-pro-latest', 'gemini-flash-latest'] },
  { id: 'xai', group: 'Cloud', label: 'xAI Grok', provider: 'openai',
    apiBaseUrl: 'https://api.x.ai/v1', model: 'grok-4', needsKey: true, suggestions: ['grok-4'] },
  { id: 'deepseek', group: 'Cloud', label: 'DeepSeek', provider: 'openai',
    apiBaseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', needsKey: true,
    suggestions: ['deepseek-chat', 'deepseek-reasoner'] },
  { id: 'mistral', group: 'Cloud', label: 'Mistral AI', provider: 'openai',
    apiBaseUrl: 'https://api.mistral.ai/v1', model: 'mistral-large-latest', needsKey: true,
    suggestions: ['mistral-large-latest', 'mistral-medium-latest'] },
  { id: 'groq', group: 'Cloud', label: 'Groq', provider: 'openai',
    apiBaseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', needsKey: true,
    suggestions: ['llama-3.3-70b-versatile'] },
  { id: 'openrouter', group: 'Cloud', label: 'OpenRouter (หลายค่ายในคีย์เดียว)', provider: 'openai',
    apiBaseUrl: 'https://openrouter.ai/api/v1', model: 'openrouter/auto', needsKey: true,
    suggestions: ['openrouter/auto', 'anthropic/claude-opus-5-5'] },
  { id: 'together', group: 'Cloud', label: 'Together AI', provider: 'openai',
    apiBaseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', needsKey: true,
    suggestions: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'] },
  { id: 'perplexity', group: 'Cloud', label: 'Perplexity', provider: 'openai',
    apiBaseUrl: 'https://api.perplexity.ai', model: 'sonar-pro', needsKey: true, suggestions: ['sonar-pro', 'sonar'] },
  { id: 'ollama', group: 'Local', label: 'Ollama (Local 11434)', provider: 'openai',
    apiBaseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5-coder:7b', needsKey: false, suggestions: [] },
  { id: 'lmstudio', group: 'Local', label: 'LM Studio (Local 1234)', provider: 'openai',
    apiBaseUrl: 'http://127.0.0.1:1234/v1', model: 'local-model', needsKey: false, suggestions: [] },
  { id: 'custom', group: 'Local', label: 'กำหนดเอง (OpenAI-compatible)', provider: 'openai',
    apiBaseUrl: '', model: '', needsKey: false, suggestions: [] },
];

const WINDOW_SIZES = {
  full: { width: 400, height: 690 },
  mini: { width: 368, height: 128 },
};

// ขนาดหน้าต่าง Full HUD: ย่อทั้งหน้าด้วย zoom เพื่อให้เลย์เอาต์เหมือนเดิมทุกประการ
const HUD_SCALES = {
  standard: { label: 'Standard (400 × 690)', zoom: 1 },
  compact: { label: 'Compact (344 × 594)', zoom: 0.86 },
};

// ธีมเสริม (ฟอนต์และไอคอน line-md เหมือนเดิม ไม่มีอิโมจิ)
const THEMES = {
  forest: { label: 'Hunter Forest (ค่าเริ่มต้น)' },
  parchment: { label: 'Parchment Light (สมุดกระดาษครีม)' },
  night: { label: 'Night Watch (เขียวเข้มถนอมสายตา)' },
};

// ฟอนต์ทั้งแอป (Settings → Mascot & HUD): ui = เนื้อหา, display = หัวข้อ
const UI_FONTS = {
  anuphan: { label: 'Anuphan (ค่าเริ่มต้น)', ui: "'Anuphan', sans-serif" },
  notoSerif: { label: 'Noto Serif Thai (มีเชิง)', ui: "'Noto Serif Thai', 'Anuphan', serif" },
  leelawadee: { label: 'Leelawadee UI (Windows)', ui: "'Leelawadee UI', 'Anuphan', sans-serif" },
  segoe: { label: 'Segoe UI (Windows)', ui: "'Segoe UI', 'Leelawadee UI', sans-serif" },
  tahoma: { label: 'Tahoma (Windows)', ui: "Tahoma, 'Leelawadee UI', sans-serif" },
  mono: { label: 'IBM Plex Mono', ui: "'IBM Plex Mono', 'Anuphan', monospace" },
};
const DISPLAY_FONTS = {
  cinzel: { label: 'Cinzel + Noto Serif Thai (ค่าเริ่มต้น)', display: "'Cinzel', 'Noto Serif Thai', serif" },
  notoSerif: { label: 'Noto Serif Thai', display: "'Noto Serif Thai', serif" },
  anuphan: { label: 'Anuphan', display: "'Anuphan', sans-serif" },
  outfit: { label: 'Outfit + Anuphan', display: "'Outfit', 'Anuphan', sans-serif" },
  leelawadee: { label: 'Leelawadee UI (Windows)', display: "'Leelawadee UI', sans-serif" },
};

const DEFAULT_SETTINGS = {
  ui: {
    font: 'anuphan',
    displayFont: 'cinzel',
    theme: 'forest',
  },
  window: {
    alwaysOnTop: true,
    miniMode: false,
    opacity: 0.96,
    skipTaskbar: false,
    size: 'standard',
    dimIdle: true,
    idleOpacity: 0.5,
    x: null,
    y: null,
  },
  notify: {
    desktop: true,
    criticalPercent: 5,
    onReset: true,
    sound: true,
    speak: false,
  },
  usage: {
    endpointUrl: 'antigravity://local',
    httpMethod: 'GET',
    requestBody: '',
    customHeaderName: '',
    customHeaderValue: '',
    allowSelfSignedLocalhost: true,
    pollIntervalMs: 2000,
  },
  thresholds: {
    warningQuotaPercent: 20,
    happyQuotaPercent: 50,
    highTpsThreshold: 45,
    sleepyIdleMinutes: 10,
    alertsEnabled: true,
  },
  chat: {
    preset: 'ollama',
    provider: 'openai',
    apiBaseUrl: 'http://127.0.0.1:11434/v1',
    apiKey: '',
    model: 'qwen2.5-coder:7b',
    temperature: 0.75,
    maxTokens: 800,
    timeoutSec: 60,
    offlineFallback: true,
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
  },
  mascot: {
    customSprites: {
      happy: '',
      thinking: '',
      warning: '',
      sleepy: '',
    },
  },
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function mergeSettings(base, override) {
  if (!override || typeof override !== 'object') {
    return deepClone(base);
  }
  const result = deepClone(base);
  for (const key of Object.keys(override)) {
    const val = override[key];
    if (
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      result[key] !== null &&
      typeof result[key] === 'object' &&
      !Array.isArray(result[key])
    ) {
      result[key] = mergeSettings(result[key], val);
    } else if (val !== undefined) {
      result[key] = val;
    }
  }
  return result;
}

function stripEmojis(text) {
  return String(text ?? '')
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Presentation}|\uFE0F|\u200D|\u20E3/gu, '')
    .replace(/[^\S\r\n]{2,}/g, ' ')
    .trim();
}

module.exports = {
  DEFAULT_SYSTEM_PROMPT,
  LEGACY_SYSTEM_PROMPT,
  ENDPOINT_PRESETS,
  LLM_PRESETS,
  UI_FONTS,
  DISPLAY_FONTS,
  WINDOW_SIZES,
  HUD_SCALES,
  THEMES,
  DEFAULT_SETTINGS,
  deepClone,
  mergeSettings,
  stripEmojis,
};
