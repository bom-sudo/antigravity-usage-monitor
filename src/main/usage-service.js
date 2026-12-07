'use strict';

const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const { URL } = require('node:url');
const {
  readTranscriptTelemetry,
  readAgyCliQuota,
  readUiAccountQuota,
  loadCachedAccountQuota,
  saveCachedAccountQuota,
} = require('./local-server');
const { normalizeUsagePayload } = require('../shared/normalizer');
const { resolveMascotMood, MascotAlertEngine, MOOD_META } = require('../shared/mascot-engine');

function isLoopbackHost(hostname) {
  return (
    hostname === '127.0.0.1' ||
    hostname === 'localhost' ||
    hostname === '::1' ||
    hostname === '[::1]'
  );
}

function requestJson(endpointUrl, options = {}) {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(endpointUrl);
    } catch {
      return reject(new Error(`Invalid endpoint URL: ${endpointUrl}`));
    }

    const isHttps = parsedUrl.protocol === 'https:';
    if (!isHttps && parsedUrl.protocol !== 'http:') {
      return reject(new Error(`Unsupported protocol: ${parsedUrl.protocol}`));
    }

    const method = (options.httpMethod || 'GET').toUpperCase();
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'Antigravity-Cyber-Mascot-Monitor/1.0',
    };

    if (options.customHeaderName && options.customHeaderValue) {
      headers[options.customHeaderName.trim()] = options.customHeaderValue.trim();
    }

    let bodyStr = null;
    if (method !== 'GET' && method !== 'HEAD') {
      bodyStr = options.requestBody && options.requestBody.trim() ? options.requestBody : '{}';
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }

    const transport = isHttps ? https : http;
    const reqOptions = {
      protocol: parsedUrl.protocol,
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      method,
      headers,
      timeout: options.timeoutMs || 4000,
    };

    if (isHttps && options.allowSelfSignedLocalhost && isLoopbackHost(parsedUrl.hostname)) {
      reqOptions.rejectUnauthorized = false;
    }

    const req = transport.request(reqOptions, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(
            new Error(`HTTP ${res.statusCode}: ${text.slice(0, 160) || res.statusMessage}`)
          );
        }
        try {
          resolve(JSON.parse(text));
        } catch (parseErr) {
          reject(new Error(`Invalid JSON response: ${parseErr.message}`));
        }
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', (err) => reject(err));

    if (bodyStr !== null) {
      req.write(bodyStr);
    }
    req.end();
  });
}

class UsageMonitorService {
  constructor(settingsStore, onUpdate, options = {}) {
    this.settingsStore = settingsStore;
    this.onUpdate = onUpdate;
    this.options = options;
    this.alertEngine = new MascotAlertEngine();
    this.quotaCachePath =
      options.quotaCachePath ||
      (settingsStore?.filePath
        ? path.join(path.dirname(settingsStore.filePath), 'account-quota-cache.json')
        : null);
    this.nextQuotaProbeAt = 0;
    this.quotaProbeInFlight = null;
    this.timer = null;
    this.isChatThinking = false;
    this.lastLiveActivityAt = Date.now();
    this.tpsHistory = [];
    this.latestSnapshot = null;
    this.latestMood = 'happy';
  }

  start() {
    this.stop();
    const pollMs = Math.max(800, Number(this.settingsStore.get().usage.pollIntervalMs) || 2000);
    this.pollNow();
    this.timer = setInterval(() => {
      this.pollNow();
    }, pollMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  restart() {
    this.start();
  }

  setChatThinking(thinking) {
    this.isChatThinking = Boolean(thinking);
    if (this.latestSnapshot) {
      this.emitState(this.latestSnapshot, null);
    }
  }

  recordUserActivity() {
    this.lastLiveActivityAt = Date.now();
  }

  getPokeBubble() {
    const text = this.alertEngine.getPokeMessage(this.latestSnapshot, this.latestMood);
    return {
      type: 'poke',
      mood: this.latestMood,
      text,
      durationMs: 5000,
    };
  }

  getLatestPayload() {
    return {
      snapshot: this.latestSnapshot,
      mood: this.latestMood,
      moodMeta: MOOD_META[this.latestMood] || MOOD_META.happy,
      tpsHistory: this.tpsHistory,
      alert: null,
    };
  }

  refreshAccountQuotaInBackground(now = Date.now(), force = false) {
    if (this.options.disableQuotaProbes) return null;
    if (this.quotaProbeInFlight) return this.quotaProbeInFlight;
    if (!force && now < this.nextQuotaProbeAt) return null;

    this.nextQuotaProbeAt = now + 15000;
    this.quotaProbeInFlight = (async () => {
      let fresh = null;
      if (!this.options.disableAgyCli) {
        fresh = await readAgyCliQuota({ now, agyPath: this.options.agyPath, execFileFn: this.options.execFileFn });
      }
      if (!fresh && !this.options.disableUiAutomation) {
        fresh = await readUiAccountQuota();
      }
      if (fresh && Array.isArray(fresh.models) && fresh.models.length > 0) {
        saveCachedAccountQuota(this.quotaCachePath, fresh);
      }
      return fresh;
    })().finally(() => {
      this.quotaProbeInFlight = null;
    });

    return this.quotaProbeInFlight;
  }

  async readLocalTelemetry(thresholds, waitQuotaProbe = false) {
    const now = Date.now();
    const transcript = readTranscriptTelemetry({
      now,
      sleepyIdleMinutes: thresholds?.sleepyIdleMinutes ?? 10,
      brainDir: this.options.brainDir,
    });

    const hasValidCache = Boolean(loadCachedAccountQuota(this.quotaCachePath, now));
    // Always await first probe if no v2 quota cache exists yet, or when forced (manual refresh / testEndpoint)
    const shouldAwait = waitQuotaProbe || !hasValidCache;
    const probePromise = this.refreshAccountQuotaInBackground(now, waitQuotaProbe);
    if (shouldAwait && probePromise) {
      await probePromise;
    }

    const cachedQuota = loadCachedAccountQuota(this.quotaCachePath, now);
    const quotaModels = cachedQuota?.models || [];
    const transcriptModels = transcript?.models || [];
    const combinedModels = [...quotaModels, ...transcriptModels];

    if (combinedModels.length > 0) {
      const quotaResets = quotaModels
        .map((m) => m.resetAt)
        .filter((t) => typeof t === 'number' && t > now - 60_000);
      const resetAt =
        quotaResets.length > 0
          ? Math.min(...quotaResets)
          : transcript?.resetAt || null;

      return {
        telemetryMode: quotaModels.length > 0 ? 'account-quota' : 'transcript-tokens',
        quotaSource: cachedQuota?.source || null,
        quotaCapturedAt: cachedQuota?.capturedAt || null,
        windowLabel: transcript?.windowLabel || '5 ชม.',
        tps: transcript?.tps ?? 0,
        tpsHistory: transcript?.tpsHistory || [],
        lastActivityAt: transcript?.lastActivityAt || now,
        resetAt,
        totalWindowTokens: transcript?.totalWindowTokens || 0,
        totalWindowTurns: transcript?.totalWindowTurns || 0,
        models: combinedModels,
      };
    }

    throw new Error('ยังไม่พบข้อมูลโควตาหรือการใช้งานจริงใน Antigravity');
  }

  async readEndpoint(config, thresholds, waitQuotaProbe = false) {
    if (config.endpointUrl === 'antigravity://local') {
      return this.readLocalTelemetry(thresholds, waitQuotaProbe);
    }

    const remoteJson = await requestJson(config.endpointUrl, config);
    if (remoteJson && typeof remoteJson === 'object' && remoteJson.tps == null) {
      const transcript = readTranscriptTelemetry({
        now: Date.now(),
        sleepyIdleMinutes: thresholds?.sleepyIdleMinutes ?? 10,
        brainDir: this.options.brainDir,
      });
      if (transcript) {
        return {
          ...remoteJson,
          tps: transcript.tps,
          tpsHistory: transcript.tpsHistory,
          lastActivityAt: remoteJson.lastActivityAt ?? transcript.lastActivityAt,
        };
      }
    }
    return remoteJson;
  }

  async testEndpoint(usageConfig) {
    try {
      const thresholds = this.settingsStore.get().thresholds;
      const raw = await this.readEndpoint(usageConfig, thresholds, true);
      const snapshot = normalizeUsagePayload(raw, {
        source: 'live',
        connected: true,
        endpoint: usageConfig.endpointUrl,
        thresholds,
      });
      return {
        ok: true,
        modelCount: snapshot.models.length,
        tps: snapshot.tps,
        telemetryMode: snapshot.telemetryMode,
        totalWindowTokens: snapshot.totalWindowTokens,
        lowestQuotaPercent: snapshot.lowestQuotaPercent,
        snapshot,
      };
    } catch (err) {
      return {
        ok: false,
        error: err.message,
      };
    }
  }

  async pollNow(forceQuotaRefresh = false) {
    if (this.pendingPoll) return this.pendingPoll;
    this.pendingPoll = this.readSnapshot(forceQuotaRefresh);
    try {
      await this.pendingPoll;
    } finally {
      this.pendingPoll = null;
    }
  }

  async readSnapshot(forceQuotaRefresh = false) {
    const settings = this.settingsStore.get();
    const { usage, thresholds } = settings;
    const now = Date.now();
    let snapshot;
    let rawPayload = null;

    try {
      rawPayload = await this.readEndpoint(usage, thresholds, forceQuotaRefresh);
      snapshot = normalizeUsagePayload(rawPayload, {
        source: 'live',
        connected: true,
        endpoint: usage.endpointUrl,
        now,
        thresholds,
        previousLastActivityAt: this.lastLiveActivityAt,
      });
      if (snapshot.tps > 0.5) {
        this.lastLiveActivityAt = snapshot.lastActivityAt || now;
      }
    } catch (err) {
      snapshot = {
        source: 'live',
        connected: false,
        endpoint: usage.endpointUrl,
        error: err.message,
        models: [],
        tps: null,
        resetAt: null,
        lowestQuotaPercent: null,
        updatedAt: now,
      };
    }

    if (Array.isArray(rawPayload?.tpsHistory) && rawPayload.tpsHistory.length > 0) {
      this.tpsHistory = rawPayload.tpsHistory.slice(-48);
    } else if (Number.isFinite(snapshot.tps)) {
      this.tpsHistory.push({ t: now, value: snapshot.tps });
      if (this.tpsHistory.length > 48) {
        this.tpsHistory.shift();
      }
    } else {
      this.tpsHistory = [];
    }

    this.latestSnapshot = snapshot;
    const mood = resolveMascotMood(snapshot, {
      thresholds,
      now,
      isChatThinking: this.isChatThinking,
    });
    const alert = this.alertEngine.evaluate(snapshot, mood, {
      now,
      alertsEnabled: thresholds.alertsEnabled,
      thresholds,
    });

    this.emitState(snapshot, alert, mood);
  }

  emitState(snapshot, alert, explicitMood) {
    const settings = this.settingsStore.get();
    const mood =
      explicitMood ||
      resolveMascotMood(snapshot, {
        thresholds: settings.thresholds,
        now: Date.now(),
        isChatThinking: this.isChatThinking,
      });
    this.latestMood = mood;

    if (typeof this.onUpdate === 'function') {
      this.onUpdate({
        snapshot,
        mood,
        moodMeta: MOOD_META[mood] || MOOD_META.happy,
        tpsHistory: this.tpsHistory,
        alert,
      });
    }
  }
}

module.exports = {
  UsageMonitorService,
  requestJson,
};
