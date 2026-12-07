'use strict';

function clamp(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function formatCompactTokens(value) {
  const num = Math.max(0, Number(value || 0));
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(num >= 10_000_000 ? 1 : 2).replace(/\.0+$/, '')}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(num >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(num));
}

function parsePercent(item) {
  if (item == null) return null;
  if (typeof item === 'number') {
    return item <= 1 && item >= 0 ? clamp(item * 100, 0, 100) : clamp(item, 0, 100);
  }
  if (typeof item.remainingPercent === 'number') {
    return clamp(item.remainingPercent, 0, 100);
  }
  if (typeof item.remaining_percent === 'number') {
    return clamp(item.remaining_percent, 0, 100);
  }
  if (typeof item.quotaPercent === 'number') {
    return clamp(item.quotaPercent, 0, 100);
  }
  if (typeof item.remainingFraction === 'number') {
    return clamp(item.remainingFraction * 100, 0, 100);
  }
  if (typeof item.remaining_fraction === 'number') {
    return clamp(item.remaining_fraction * 100, 0, 100);
  }
  if (item.quotaInfo && typeof item.quotaInfo.remainingFraction === 'number') {
    return clamp(item.quotaInfo.remainingFraction * 100, 0, 100);
  }
  if (typeof item.usedPercent === 'number') {
    return clamp(100 - item.usedPercent, 0, 100);
  }
  if (typeof item.remaining === 'number' && typeof item.limit === 'number' && item.limit > 0) {
    return clamp((item.remaining / item.limit) * 100, 0, 100);
  }
  if (typeof item.used === 'number' && typeof item.limit === 'number' && item.limit > 0) {
    return clamp(((item.limit - item.used) / item.limit) * 100, 0, 100);
  }
  return null;
}

function parseTimestampMs(raw, now = Date.now()) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw > 0 && raw < 1e7) {
      return now + raw * 1000;
    }
    if (raw >= 1e9 && raw < 1e12) {
      return raw * 1000;
    }
    return raw;
  }
  if (typeof raw === 'string') {
    const asNum = Number(raw);
    if (Number.isFinite(asNum) && raw.trim() !== '') {
      return parseTimestampMs(asNum, now);
    }
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function classifyModel(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.includes('opus')) {
    return { family: 'claude-opus', shortName: 'OPUS' };
  }
  if (lower.includes('sonnet')) {
    return { family: 'claude-sonnet', shortName: 'SONNET' };
  }
  if (lower.includes('haiku')) {
    return { family: 'claude-sonnet', shortName: 'HAIKU' };
  }
  if (lower.includes('carbon')) {
    return { family: 'gemini', shortName: 'CARBON' };
  }
  if (lower.includes('neon')) {
    return { family: 'gemini', shortName: 'NEON' };
  }
  if (lower.includes('hydrogen')) {
    return { family: 'gemini', shortName: 'HYDRO' };
  }
  if (lower.includes('flash')) {
    return { family: 'gemini', shortName: 'FLASH' };
  }
  if (lower.includes('gemini')) {
    return { family: 'gemini', shortName: 'GEMINI' };
  }
  if (lower.includes('claude')) {
    return { family: 'claude-sonnet', shortName: 'CLAUDE' };
  }
  if (lower.includes('gpt')) {
    return { family: 'other', shortName: 'GPT' };
  }
  const clean = String(name || 'MODEL')
    .replace(/[^a-z0-9]/gi, '')
    .slice(0, 6)
    .toUpperCase();
  return { family: 'other', shortName: clean || 'MODEL' };
}

function getQuotaStatus(percent, warningThreshold = 20, happyThreshold = 50) {
  if (percent < warningThreshold) return 'warning';
  if (percent < happyThreshold) return 'caution';
  return 'healthy';
}

function normalizeModelEntry(raw, fallbackName, now, thresholds) {
  const name =
    raw.name ||
    raw.label ||
    raw.displayName ||
    raw.model ||
    raw.modelId ||
    raw.id ||
    fallbackName ||
    'Unknown Model';

  const resetAt =
    parseTimestampMs(
      raw.resetAt ??
        raw.resetTime ??
        raw.reset_at ??
        raw.reset_time ??
        raw.resetInSeconds ??
        (raw.quotaInfo && raw.quotaInfo.resetTime),
      now
    ) || null;
  const { family, shortName } = classifyModel(name);
  const id = String(raw.id || raw.modelId || name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

  if (raw.metricType === 'tokens' || (parsePercent(raw) == null && typeof raw.totalTokens === 'number')) {
    const inputTokens = Math.max(0, Number(raw.inputTokens || 0));
    const outputTokens = Math.max(0, Number(raw.outputTokens || 0));
    const cacheReadTokens = Math.max(0, Number(raw.cacheReadTokens || 0));
    const totalTokens = Math.max(0, Number(raw.totalTokens ?? inputTokens + outputTokens));
    const turnCount = Math.max(0, Number(raw.turnCount || 0));
    return {
      id,
      name: String(name),
      shortName,
      family,
      metricType: 'tokens',
      inputTokens,
      outputTokens,
      cacheReadTokens,
      totalTokens,
      turnCount,
      barPercent: clamp(raw.barPercent ?? 100, 0, 100),
      remainingPercent: null,
      usedPercent: null,
      resetAt,
      status: 'healthy',
    };
  }

  const percent = parsePercent(raw);
  if (percent == null) return null;
  const remainingPercent = Math.round(percent * 10) / 10;
  const warningThreshold = thresholds?.warningQuotaPercent ?? 20;
  const happyThreshold = thresholds?.happyQuotaPercent ?? 50;

  return {
    id,
    name: String(name),
    shortName,
    family,
    metricType: 'quota',
    remainingPercent,
    usedPercent: Math.round((100 - remainingPercent) * 10) / 10,
    barPercent: remainingPercent,
    resetAt,
    status: getQuotaStatus(remainingPercent, warningThreshold, happyThreshold),
  };
}

function extractModels(payload, now, thresholds) {
  if (!payload || typeof payload !== 'object') return [];

  // Format 1: Antigravity Language Server GetUserStatus response
  const clientConfigs =
    payload?.userStatus?.cascadeModelConfigData?.clientModelConfigs ||
    payload?.cascadeModelConfigData?.clientModelConfigs;
  if (Array.isArray(clientConfigs) && clientConfigs.length > 0) {
    const seen = new Map();
    for (const cfg of clientConfigs) {
      if (!cfg || !cfg.quotaInfo) continue;
      const entry = normalizeModelEntry(
        {
          id: cfg.modelOrAlias?.model || cfg.label,
          name: cfg.label || cfg.modelOrAlias?.model,
          quotaInfo: cfg.quotaInfo,
        },
        'Model',
        now,
        thresholds
      );
      if (entry && !seen.has(entry.name)) {
        seen.set(entry.name, entry);
      }
    }
    if (seen.size > 0) return Array.from(seen.values());
  }

  // Format 2: Standard array under models / quotas / limits
  const arrayCandidate =
    (Array.isArray(payload.models) && payload.models) ||
    (Array.isArray(payload.quotas) && payload.quotas) ||
    (Array.isArray(payload.limits) && payload.limits) ||
    (payload.data && Array.isArray(payload.data.models) && payload.data.models);

  if (arrayCandidate) {
    return arrayCandidate.map((item, idx) =>
      normalizeModelEntry(item ?? {}, `Model ${idx + 1}`, now, thresholds)
    );
  }

  // Format 3: /account-limits proxy map (accounts[0].limits or models map)
  const mapCandidate =
    (payload.models && typeof payload.models === 'object' && !Array.isArray(payload.models) && payload.models) ||
    (payload.limits && typeof payload.limits === 'object' && !Array.isArray(payload.limits) && payload.limits) ||
    (Array.isArray(payload.accounts) && payload.accounts[0] && payload.accounts[0].limits);

  if (mapCandidate && typeof mapCandidate === 'object') {
    return Object.entries(mapCandidate).map(([key, val]) => {
      const obj = typeof val === 'object' && val !== null ? val : { remainingFraction: val };
      return normalizeModelEntry({ ...obj, name: obj.name || obj.label || key }, key, now, thresholds);
    });
  }

  return [];
}

/**
 * Normalizes any supported real Antigravity usage payload into a consistent UsageSnapshot.
 * Strictly rejects any mock or simulated payload.
 */
function normalizeUsagePayload(payload, options = {}) {
  const now = options.now ?? Date.now();
  const thresholds = options.thresholds || {};
  const source = options.source || 'live';
  const endpoint = options.endpoint || '';

  if (
    /mock|simulat/i.test(String(payload?.service || '') + String(payload?.source || '') + source) ||
    payload?.mockScenario
  ) {
    throw new Error('ปฏิเสธข้อมูลจำลอง (อนุญาตเฉพาะข้อมูลจริงเท่านั้น)');
  }

  const models = extractModels(payload, now, thresholds).filter(Boolean);
  if (!models.length) {
    throw new Error('ปลายทางยังไม่ส่งข้อมูลโควตาหรือการใช้งานรายโมเดล');
  }

  const rawTps =
    payload?.tps ??
    payload?.tokensPerSecond ??
    payload?.tokens_per_second ??
    payload?.speed?.tps ??
    payload?.metrics?.tps;
  const tps = rawTps == null ? null : Math.round(clamp(rawTps, 0, 5000) * 10) / 10;

  const activeTokensPerMin = Math.round(
    clamp(
      payload?.activeTokensPerMin ??
        payload?.tokensPerMinute ??
        payload?.metrics?.tokensPerMinute ??
        (tps != null ? tps * 60 : 0),
      0,
      1e7
    )
  );

  const lastActivityAt =
    parseTimestampMs(
      payload?.lastActivityAt ?? payload?.last_activity_at ?? payload?.lastActiveAt,
      now
    ) || (tps > 0.5 ? now : options.previousLastActivityAt || now);

  const explicitReset = parseTimestampMs(
    payload?.resetAt ?? payload?.resetTime ?? payload?.nextResetAt ?? payload?.resetInSeconds,
    now
  );
  const quotaModels = models.filter((m) => m.metricType === 'quota' && typeof m.remainingPercent === 'number');
  const quotaResets = quotaModels
    .map((m) => m.resetAt)
    .filter((t) => typeof t === 'number' && t > now - 60_000);
  const modelResets = models
    .map((m) => m.resetAt)
    .filter((t) => typeof t === 'number' && t > now - 60_000);
  const resetAt =
    explicitReset ||
    (quotaResets.length > 0 ? Math.min(...quotaResets) : modelResets.length > 0 ? Math.min(...modelResets) : null);

  const lowestQuotaPercent =
    quotaModels.length > 0
      ? Math.min(...quotaModels.map((m) => m.remainingPercent))
      : null;

  const averageQuotaPercent =
    quotaModels.length > 0
      ? Math.round(
          (quotaModels.reduce((acc, m) => acc + m.remainingPercent, 0) / quotaModels.length) * 10
        ) / 10
      : null;

  const primaryModel =
    payload?.primaryModel ||
    payload?.activeModel ||
    (models[0] ? models[0].name : 'Antigravity AI');

  const isGenerating =
    typeof payload?.isGenerating === 'boolean'
      ? payload.isGenerating
      : (tps ?? 0) >= (thresholds.highTpsThreshold ?? 45) * 0.4;

  const telemetryMode =
    payload?.telemetryMode || (quotaModels.length > 0 ? 'account-quota' : 'transcript-tokens');

  return {
    source,
    telemetryMode,
    quotaSource: payload?.quotaSource || null,
    windowLabel: payload?.windowLabel || null,
    totalWindowTokens:
      typeof payload?.totalWindowTokens === 'number'
        ? payload.totalWindowTokens
        : models.reduce((sum, m) => sum + Number(m.totalTokens || 0), 0),
    totalWindowTurns:
      typeof payload?.totalWindowTurns === 'number'
        ? payload.totalWindowTurns
        : models.reduce((sum, m) => sum + Number(m.turnCount || 0), 0),
    quotaCapturedAt: payload?.quotaCapturedAt || null,
    connected: options.connected ?? true,
    endpoint,
    error: options.error || null,
    updatedAt: now,
    lastActivityAt,
    tps,
    activeTokensPerMin,
    isGenerating,
    resetAt,
    models,
    lowestQuotaPercent,
    averageQuotaPercent,
    primaryModel,
  };
}

function formatCountdown(targetMs, now = Date.now()) {
  if (!targetMs || !Number.isFinite(targetMs)) return '--:--:--';
  const diffSec = Math.max(0, Math.floor((targetMs - now) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  const hms = [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
  return days > 0 ? `${days}d ${hms}` : hms;
}

module.exports = {
  clamp,
  formatCompactTokens,
  parsePercent,
  parseTimestampMs,
  classifyModel,
  getQuotaStatus,
  normalizeUsagePayload,
  formatCountdown,
};
