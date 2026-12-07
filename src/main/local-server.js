'use strict';

const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const run = promisify(execFile);

const FIVE_HOURS_MS = 5 * 3600 * 1000;
const SEVEN_DAYS_MS = 7 * 86400 * 1000;
const QUOTA_CACHE_VERSION = 2;
const QUOTA_CACHE_MAX_AGE_MS = 12 * 3600 * 1000;
const transcriptCache = new Map();

function formatModelDisplayName(rawModelId) {
  const raw = String(rawModelId || '').trim();
  if (!raw) return 'Unknown Model';

  const parts = raw.split('-').filter(Boolean);
  if (!parts.length) return raw;

  let tierSuffix = '';
  const last = parts[parts.length - 1].toLowerCase();
  if (['low', 'medium', 'high', 'xhigh', 'max'].includes(last)) {
    const labelMap = { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max' };
    tierSuffix = ` (${labelMap[last]})`;
    parts.pop();
    if (parts[parts.length - 1]?.toLowerCase() === 'tiered') {
      parts.pop();
    }
  }

  const formatted = parts
    .map((token) => {
      if (/^\d+(?:\.\d+)?$/.test(token)) return token;
      if (/^gpt$/i.test(token)) return 'GPT';
      return token.charAt(0).toUpperCase() + token.slice(1);
    })
    .join(' ');

  return `${formatted}${tierSuffix}`;
}

// ชื่อหัวข้อแชท: ข้อความแรกของผู้ใช้ ตัดแท็กระบบออก
function sessionTitle(content) {
  const text = String(typeof content === 'string' ? content : JSON.stringify(content ?? ''))
    .replace(/<[^>]{1,60}>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 64 ? `${text.slice(0, 63).trimEnd()}…` : text;
}

function defaultBrainDir(options = {}) {
  return options.brainDir || process.env.ANTIGRAVITY_BRAIN_DIR || path.join(os.homedir(), '.gemini', 'antigravity', 'brain');
}

// ไฟล์ Transcript ทั้งหมดบนเครื่อง: [{ id, path, stat }]
function listTranscriptFiles(options = {}) {
  const brainDir = defaultBrainDir(options);
  let entries = [];
  try {
    entries = fs.readdirSync(brainDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const dir of entries) {
    if (!dir.isDirectory()) continue;
    const filePath = path.join(brainDir, dir.name, '.system_generated', 'logs', 'transcript.jsonl');
    try {
      files.push({ id: dir.name, path: filePath, stat: fs.statSync(filePath) });
    } catch {
      // โฟลเดอร์นี้ยังไม่มี Transcript
    }
  }
  return files;
}

function parseTranscriptFile(filePath, stat) {
  const cached = transcriptCache.get(filePath);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return cached;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const steps = [];
  for (const line of lines) {
    if (!line) continue;
    try {
      steps.push(JSON.parse(line));
    } catch {
      // Skip incomplete trailing line if currently writing
    }
  }

  const turns = [];
  let lastEventAt = stat.mtimeMs;
  let firstAt = Infinity;
  let title = '';

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const stepTime = step?.created_at ? Date.parse(step.created_at) : NaN;
    if (Number.isFinite(stepTime) && stepTime > lastEventAt) {
      lastEventAt = stepTime;
    }
    if (Number.isFinite(stepTime) && stepTime < firstAt) firstAt = stepTime;
    if (!title && step?.type === 'USER_INPUT') title = sessionTitle(step.content);

    if (step?.type !== 'PLANNER_RESPONSE') continue;
    const inTok = Number(step.input_tokens || 0);
    const outTok = Number(step.output_tokens || 0);
    const cacheTok = Number(step.cache_read_tokens || 0);
    if (inTok <= 0 && outTok <= 0) continue;

    const startMs = Number.isFinite(stepTime) ? stepTime : stat.mtimeMs;
    const nextStep = steps[i + 1];
    let endMs = null;

    if (nextStep && nextStep.type !== 'USER_INPUT' && nextStep.created_at) {
      const nextMs = Date.parse(nextStep.created_at);
      if (Number.isFinite(nextMs) && nextMs >= startMs) {
        endMs = nextMs;
      }
    } else if (!nextStep && stat.mtimeMs >= startMs) {
      endMs = stat.mtimeMs;
    }

    let tps = null;
    if (outTok > 0 && endMs != null && endMs > startMs) {
      const durSec = (endMs - startMs) / 1000;
      if (durSec >= 1 && durSec <= 300) {
        tps = Math.round((outTok / durSec) * 10) / 10;
      }
    }

    turns.push({
      at: startMs,
      endAt: endMs || startMs,
      model: String(step.model || 'antigravity-model'),
      inputTokens: inTok,
      outputTokens: outTok,
      cacheReadTokens: cacheTok,
      tps,
    });
  }

  const entry = {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    turns,
    lastEventAt,
    firstAt: Number.isFinite(firstAt) ? firstAt : stat.mtimeMs,
    title,
  };
  transcriptCache.set(filePath, entry);
  return entry;
}

function readTranscriptTelemetry(options = {}) {
  const now = options.now ?? Date.now();
  const sleepyIdleMs = Number(options.sleepyIdleMinutes ?? 10) * 60 * 1000;
  const brainDir = defaultBrainDir(options);

  if (!fs.existsSync(brainDir)) {
    return null;
  }

  const cutoff7d = now - SEVEN_DAYS_MS;
  const allTurns = [];
  let lastActivityAt = 0;

  let entries = [];
  try {
    entries = fs.readdirSync(brainDir, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const dir of entries) {
    if (!dir.isDirectory()) continue;
    const transcriptPath = path.join(
      brainDir,
      dir.name,
      '.system_generated',
      'logs',
      'transcript.jsonl'
    );
    let stat;
    try {
      stat = fs.statSync(transcriptPath);
    } catch {
      continue;
    }

    if (stat.mtimeMs < now - SEVEN_DAYS_MS * 2) continue;

    try {
      const parsed = parseTranscriptFile(transcriptPath, stat);
      if (parsed.lastEventAt > lastActivityAt) {
        lastActivityAt = parsed.lastEventAt;
      }
      for (const t of parsed.turns) {
        allTurns.push(t);
      }
    } catch {
      // Ignore unreadable file
    }
  }

  if (allTurns.length === 0) {
    return null;
  }

  allTurns.sort((a, b) => a.at - b.at);
  if (!lastActivityAt) {
    lastActivityAt = allTurns[allTurns.length - 1].endAt;
  }

  const measuredTurns = allTurns.filter((t) => Number.isFinite(t.tps) && t.tps > 0);
  const tpsHistory = measuredTurns.slice(-48).map((t) => ({
    t: t.endAt,
    value: t.tps,
    model: t.model,
    outputTokens: t.outputTokens,
  }));

  const latestMeasured = measuredTurns[measuredTurns.length - 1] || null;
  const idleMs = Math.max(0, now - lastActivityAt);
  const currentTps =
    idleMs >= sleepyIdleMs ? 0 : latestMeasured ? latestMeasured.tps : 0;

  const cutoff5h = now - FIVE_HOURS_MS;
  const turns5h = allTurns.filter((t) => t.at >= cutoff5h);
  const turns7d = allTurns.filter((t) => t.at >= cutoff7d);

  let activeTurns = turns5h;
  let windowDurationMs = FIVE_HOURS_MS;
  let windowLabel = '5 ชม.';

  if (activeTurns.length === 0) {
    activeTurns = turns7d.length > 0 ? turns7d : allTurns.slice(-20);
    windowDurationMs = SEVEN_DAYS_MS;
    windowLabel = turns7d.length > 0 ? '7 วัน' : 'ล่าสุด';
  }

  const byModel = new Map();
  let totalWindowTokens = 0;
  let totalWindowTurns = 0;
  let earliestWindowTurnAt = Infinity;

  for (const turn of activeTurns) {
    const key = turn.model;
    const prev = byModel.get(key) || {
      rawModel: key,
      name: formatModelDisplayName(key),
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      turnCount: 0,
      oldestTurnAt: turn.at,
      latestTurnAt: turn.endAt,
    };
    prev.inputTokens += turn.inputTokens;
    prev.outputTokens += turn.outputTokens;
    prev.cacheReadTokens += turn.cacheReadTokens;
    prev.turnCount += 1;
    prev.oldestTurnAt = Math.min(prev.oldestTurnAt, turn.at);
    prev.latestTurnAt = Math.max(prev.latestTurnAt, turn.endAt);
    byModel.set(key, prev);

    totalWindowTokens += turn.inputTokens + turn.outputTokens;
    totalWindowTurns += 1;
    if (turn.at < earliestWindowTurnAt) {
      earliestWindowTurnAt = turn.at;
    }
  }

  const grouped = Array.from(byModel.values()).sort(
    (a, b) => b.latestTurnAt - a.latestTurnAt
  );
  const maxModelTokens = Math.max(
    1,
    ...grouped.map((g) => g.inputTokens + g.outputTokens)
  );

  const models = grouped.map((g) => {
    const totalTokens = g.inputTokens + g.outputTokens;
    const candidateReset = g.oldestTurnAt + windowDurationMs;
    return {
      id: g.rawModel,
      name: g.name,
      metricType: 'tokens',
      inputTokens: g.inputTokens,
      outputTokens: g.outputTokens,
      cacheReadTokens: g.cacheReadTokens,
      totalTokens,
      turnCount: g.turnCount,
      barPercent: Math.max(6, Math.round((totalTokens / maxModelTokens) * 1000) / 10),
      resetAt: candidateReset > now ? candidateReset : null,
    };
  });

  const rollingResetAt =
    Number.isFinite(earliestWindowTurnAt) && earliestWindowTurnAt + windowDurationMs > now
      ? earliestWindowTurnAt + windowDurationMs
      : null;

  return {
    windowLabel,
    tps: currentTps,
    tpsHistory,
    lastActivityAt,
    resetAt: rollingResetAt,
    totalWindowTokens,
    totalWindowTurns,
    models,
  };
}

function findAgyExecutable() {
  const candidates = [];
  if (process.env.ANTIGRAVITY_AGENTAPI_EXE) {
    candidates.push(process.env.ANTIGRAVITY_AGENTAPI_EXE);
  }
  const exeName = process.platform === 'win32' ? 'agy.exe' : 'agy';
  candidates.push(path.join(os.homedir(), '.gemini', 'bin', exeName));
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Antigravity IDE', 'bin', exeName));
  }
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return exeName;
}

function parseAgyUsageJson(rawJson, now = Date.now()) {
  const data = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  const groups = data?.command?.data?.groups;
  if (!Array.isArray(groups) || groups.length === 0) return null;

  const models = [];
  for (const group of groups) {
    const groupName = String(group?.name || 'Antigravity');
    const shortGroup = /gemini/i.test(groupName)
      ? 'Gemini'
      : /claude|gpt/i.test(groupName)
        ? 'Claude / GPT'
        : groupName;
    const groupDesc = String(group?.description || '');

    for (const bucket of group?.buckets || []) {
      const frac = Number(bucket?.remaining_fraction);
      if (!Number.isFinite(frac)) continue;
      const remainingPercent = Math.round(Math.max(0, Math.min(100, frac * 100)) * 10) / 10;

      const bucketText = `${bucket?.window || ''} ${bucket?.id || ''} ${bucket?.name || ''}`;
      let period = String(bucket?.name || 'โควตา');
      if (/weekly/i.test(bucketText)) period = 'รายสัปดาห์';
      else if (/five|5\s*hour|5h/i.test(bucketText)) period = '5 ชั่วโมง';

      let resetAt = null;
      if (bucket?.reset_time) {
        const parsedReset = Date.parse(bucket.reset_time);
        if (Number.isFinite(parsedReset) && parsedReset > now - 60_000) {
          resetAt = parsedReset;
        }
      }

      models.push({
        id: String(bucket?.id || `${shortGroup}-${period}`),
        name: `${shortGroup} · ${period}`,
        metricType: 'quota',
        remainingPercent,
        resetAt,
        description: groupDesc || String(bucket?.description || ''),
      });
    }
  }

  return models.length ? { version: QUOTA_CACHE_VERSION, source: 'agy-cli', capturedAt: now, models } : null;
}

async function readAgyCliQuota(options = {}) {
  const execFn = options.execFileFn || run;
  const agyBin = options.agyPath || findAgyExecutable();
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;

  try {
    const { stdout } = await execFn(agyBin, ['usage', '--json'], {
      env: cleanEnv,
      windowsHide: true,
      timeout: 8000,
    });
    const trimmed = String(stdout || '').trim();
    if (!trimmed) return null;
    return parseAgyUsageJson(trimmed, options.now ?? Date.now());
  } catch {
    return null;
  }
}

// รายชื่อโมเดลที่บัญชีใช้ได้จริงจาก `agy models` (บรรทัดละ "id<TAB>ชื่อ")
function parseAgyModels(stdout) {
  const models = [];
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const [id, ...rest] = line.split('\t');
    if (!id || !rest.length || !/^[\w.:/-]+$/.test(id.trim())) continue;
    models.push({ id: id.trim(), name: rest.join(' ').trim() || id.trim() });
  }
  return models;
}

async function readAgyModels(options = {}) {
  const execFn = options.execFileFn || run;
  const agyBin = options.agyPath || findAgyExecutable();
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  try {
    const { stdout } = await execFn(agyBin, ['models'], { env: cleanEnv, windowsHide: true, timeout: 30000 });
    const models = parseAgyModels(stdout);
    return models.length ? { ok: true, models } : { ok: false, error: 'agy models ไม่ส่งรายชื่อโมเดลกลับมา' };
  } catch (err) {
    return { ok: false, error: err.code === 'ENOENT' ? 'ไม่พบ agy CLI บนเครื่องนี้' : err.message };
  }
}

async function readUiAccountQuota() {
  if (process.platform !== 'win32') return null;
  const scriptPath = path.join(__dirname, 'read-account-quota.ps1');
  if (!fs.existsSync(scriptPath)) return null;

  const script = fs.readFileSync(scriptPath, 'utf8');
  const command = Buffer.from(script, 'utf16le').toString('base64');
  const sysRoot = process.env.SystemRoot || 'C:\\Windows';
  const shell = path.join(sysRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

  try {
    const { stdout } = await run(
      shell,
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', command],
      { windowsHide: true, timeout: 10000 }
    );
    const trimmed = stdout.trim();
    if (!trimmed) return null;

    const rawParsed = JSON.parse(trimmed);
    const list = Array.isArray(rawParsed) ? rawParsed : [rawParsed];
    if (!list.length) return null;

    const now = Date.now();
    const models = list
      .filter((item) => item && typeof item.remainingPercent === 'number')
      .map((item) => ({
        name:
          (/gemini/i.test(item.family) ? 'Gemini' : 'Claude / GPT') +
          (/weekly/i.test(item.period) ? ' · รายสัปดาห์' : ' · 5 ชั่วโมง'),
        metricType: 'quota',
        remainingPercent: item.remainingPercent,
        resetAt: item.resetInSeconds ? now + Number(item.resetInSeconds) * 1000 : null,
      }));

    return models.length
      ? { version: QUOTA_CACHE_VERSION, source: 'ui-automation', capturedAt: now, models }
      : null;
  } catch {
    return null;
  }
}

function loadCachedAccountQuota(cacheFilePath, now = Date.now()) {
  if (!cacheFilePath || !fs.existsSync(cacheFilePath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(cacheFilePath, 'utf8'));
    if (!parsed || !Array.isArray(parsed.models)) return null;
    // Drop legacy v1 cache that lacked version/resetAt tracking
    if (Number(parsed.version || 0) < QUOTA_CACHE_VERSION) return null;
    const ageMs = now - Number(parsed.capturedAt || 0);
    if (ageMs < 0 || ageMs > QUOTA_CACHE_MAX_AGE_MS) return null;

    const validModels = parsed.models.filter(
      (m) =>
        typeof m.remainingPercent === 'number' &&
        (m.resetAt == null || Number(m.resetAt) > now)
    );
    if (!validModels.length) return null;
    return {
      version: parsed.version,
      source: parsed.source || 'cache',
      capturedAt: parsed.capturedAt,
      models: validModels,
    };
  } catch {
    return null;
  }
}

function saveCachedAccountQuota(cacheFilePath, quotaData) {
  if (!cacheFilePath || !quotaData) return;
  try {
    fs.mkdirSync(path.dirname(cacheFilePath), { recursive: true });
    fs.writeFileSync(cacheFilePath, JSON.stringify(quotaData, null, 2), 'utf8');
  } catch {
    // Ignore write failure
  }
}

module.exports = {
  formatModelDisplayName,
  sessionTitle,
  listTranscriptFiles,
  parseTranscriptFile,
  parseAgyModels,
  readAgyModels,
  readTranscriptTelemetry,
  parseAgyUsageJson,
  readAgyCliQuota,
  readUiAccountQuota,
  loadCachedAccountQuota,
  saveCachedAccountQuota,
};
