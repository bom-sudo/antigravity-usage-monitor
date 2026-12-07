'use strict';

const { formatCountdown, formatCompactTokens } = require('./normalizer');

const MOOD_META = {
  happy: {
    id: 'happy',
    label: 'ระบบพร้อมใช้งาน',
    badge: 'พร้อมช่วย',
    accent: '#A3E6A9',
  },
  thinking: {
    id: 'thinking',
    label: 'กำลังประมวลผล',
    badge: 'กำลังคิด',
    accent: '#EFC981',
  },
  warning: {
    id: 'warning',
    label: 'ตรวจสอบโควตารายโมเดล',
    badge: 'โควตาต่ำ',
    accent: '#FF2E63',
  },
  sleepy: {
    id: 'sleepy',
    label: 'พักการใช้งาน',
    badge: 'กำลังพัก',
    accent: '#818CF8',
  },
};

function resolveMascotMood(snapshot, options = {}) {
  const thresholds = options.thresholds || {};
  const now = options.now ?? Date.now();
  const isChatThinking = Boolean(options.isChatThinking);

  const warningQuota = Number(thresholds.warningQuotaPercent ?? 20);
  const highTps = Number(thresholds.highTpsThreshold ?? 45);
  const sleepyMs = Number(thresholds.sleepyIdleMinutes ?? 10) * 60 * 1000;

  if (!snapshot || snapshot.connected === false) {
    return isChatThinking ? 'thinking' : 'happy';
  }

  const hasQuota = typeof snapshot.lowestQuotaPercent === 'number';
  const lowestQuota = hasQuota ? snapshot.lowestQuotaPercent : 100;
  const tps = Number(snapshot.tps ?? 0);
  const lastActivityAt = Number(snapshot.lastActivityAt ?? now);
  const idleMs = Math.max(0, now - lastActivityAt);

  if (hasQuota && lowestQuota < warningQuota) {
    return 'warning';
  }

  if (isChatThinking || tps >= highTps) {
    return 'thinking';
  }

  if (idleMs >= sleepyMs && tps < 1) {
    return 'sleepy';
  }

  return 'happy';
}

function getPrimaryOrLowestModel(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.models) || snapshot.models.length === 0) {
    return null;
  }
  const quotaModels = snapshot.models.filter((m) => typeof m.remainingPercent === 'number');
  if (quotaModels.length > 0) {
    return quotaModels.reduce((min, cur) =>
      cur.remainingPercent < min.remainingPercent ? cur : min
    );
  }
  return snapshot.models[0];
}

function describeModelMetric(model) {
  if (!model) return 'ยังไม่มีข้อมูลโมเดล';
  if (typeof model.remainingPercent === 'number') {
    return `${model.name} เหลือ ${Math.round(model.remainingPercent)}%`;
  }
  return `${model.name} ใช้ไป ${formatCompactTokens(model.totalTokens)} tokens (${model.turnCount || 0} รอบ)`;
}

class MascotAlertEngine {
  constructor() {
    this.lastMood = null;
    this.lastAlertAt = 0;
    this.lastAlertType = null;
    this.cooldownMs = 16000;
  }

  evaluate(snapshot, mood, options = {}) {
    const now = options.now ?? Date.now();
    const alertsEnabled = options.alertsEnabled !== false;
    const thresholds = options.thresholds || {};
    const highTps = Number(thresholds.highTpsThreshold ?? 45);
    const warningQuota = Number(thresholds.warningQuotaPercent ?? 20);

    const moodChanged = this.lastMood !== null && this.lastMood !== mood;
    const prevMood = this.lastMood;
    this.lastMood = mood;

    if (!alertsEnabled || !snapshot || snapshot.connected === false) return null;

    const primary = getPrimaryOrLowestModel(snapshot);
    const countdown = formatCountdown(snapshot.resetAt, now);
    const canRepeat = now - this.lastAlertAt >= this.cooldownMs;
    const hasQuota = primary && typeof primary.remainingPercent === 'number';

    // 1. Critical Low Quota warning
    if (hasQuota && mood === 'warning' && (moodChanged || (this.lastAlertType !== 'warning' && canRepeat))) {
      this.lastAlertAt = now;
      this.lastAlertType = 'warning';
      return {
        type: 'warning',
        mood,
        text: `${primary.name} เหลือ ${Math.round(primary.remainingPercent)}% แล้วค่ะ รีเซ็ตอีก ${countdown} พักจิบน้ำสักหน่อยไหมคะ`,
        durationMs: 7500,
      };
    }

    // 2. Heavy Token Burn / High TPS spike
    if (
      mood === 'thinking' &&
      snapshot.tps >= highTps &&
      (moodChanged || (this.lastAlertType !== 'burst' && canRepeat))
    ) {
      this.lastAlertAt = now;
      this.lastAlertType = 'burst';
      return {
        type: 'burst',
        mood,
        text: `ตอนนี้ความเร็วจริงอยู่ที่ ${snapshot.tps.toFixed(1)} TPS ค่ะ ออร่ากำลังบันทึกสถิติให้เรียบร้อยนะคะ`,
        durationMs: 6500,
      };
    }

    // 3. Sleepy after idle
    if (mood === 'sleepy' && (moodChanged || (this.lastAlertType !== 'sleepy' && canRepeat))) {
      this.lastAlertAt = now;
      this.lastAlertType = 'sleepy';
      return {
        type: 'sleepy',
        mood,
        text: `พักการใช้งานมา ${thresholds.sleepyIdleMinutes ?? 10} นาทีแล้วค่ะ แตะเรียกออร่าได้ตลอดนะคะ`,
        durationMs: 7000,
      };
    }

    // 4. Recovered from warning or sleepy back to happy
    if (mood === 'happy' && (prevMood === 'warning' || prevMood === 'sleepy')) {
      this.lastAlertAt = now;
      this.lastAlertType = 'recover';
      const msg =
        prevMood === 'warning' && typeof snapshot.lowestQuotaPercent === 'number'
          ? `โควตาต่ำสุดกลับมาที่ ${Math.round(snapshot.lowestQuotaPercent)}% แล้วค่ะ`
          : 'ออร่าพร้อมเฝ้าติดตามการใช้งานจริงต่อแล้วค่ะ';
      return {
        type: 'recover',
        mood,
        text: msg,
        durationMs: 5500,
      };
    }

    // 5. Caution zone nudge (between warningQuota and 35%)
    if (
      hasQuota &&
      mood === 'happy' &&
      primary.remainingPercent >= warningQuota &&
      primary.remainingPercent <= 35 &&
      this.lastAlertType !== 'caution' &&
      canRepeat
    ) {
      this.lastAlertAt = now;
      this.lastAlertType = 'caution';
      return {
        type: 'caution',
        mood,
        text: `ออร่าขอแจ้งเตือนค่ะ ${primary.name} เหลือ ${Math.round(primary.remainingPercent)}% แล้วนะคะ`,
        durationMs: 5500,
      };
    }

    return null;
  }

  getPokeMessage(snapshot, mood, now = Date.now()) {
    if (!snapshot || snapshot.connected === false) {
      return 'กำลังรออ่านข้อมูลการใช้งานจริงจาก Antigravity ค่ะ';
    }
    const primary = getPrimaryOrLowestModel(snapshot);
    const countdown = formatCountdown(snapshot?.resetAt, now);
    const tps = snapshot?.tps != null ? snapshot.tps.toFixed(1) : '0.0';
    const summary = describeModelMetric(primary);

    const pool = {
      happy: [
        `ออร่าอยู่นี่ค่ะ ตอนนี้ ${summary} ความเร็วล่าสุด ${tps} TPS ค่ะ`,
        `รอบหน้าต่างถัดไปรีเซ็ตในอีก ${countdown} ค่ะ มีอะไรให้ออร่าช่วยดูไหมคะ`,
      ],
      thinking: [
        `ออร่ากำลังติดตามความเร็วจริงที่ ${tps} TPS ค่ะ`,
        `สถานะล่าสุด: ${summary} ค่ะ`,
      ],
      warning: [
        `${summary} ค่ะ รอรีเซ็ตอีก ${countdown} นะคะ`,
        `ลองสลับใช้โมเดลที่ยังมีโควตาเหลือมากกว่าก่อนดีไหมคะ`,
      ],
      sleepy: [
        `ตื่นแล้วค่ะ ขอบคุณที่แวะมาทักออร่านะคะ`,
        `สถานะล่าสุด: ${summary} ค่ะ`,
      ],
    };

    const list = pool[mood] || pool.happy;
    return list[Math.floor(Math.random() * list.length)];
  }
}

module.exports = {
  MOOD_META,
  resolveMascotMood,
  MascotAlertEngine,
};
