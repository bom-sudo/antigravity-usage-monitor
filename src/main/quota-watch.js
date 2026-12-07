'use strict';

// แนวโน้มโควตา (อัตราการเผา + เวลาคาดว่าจะหมด) และเกณฑ์แจ้งเตือนระดับ Windows
const fs = require('node:fs');
const path = require('node:path');

const HOUR_MS = 3600 * 1000;
const KEEP_MS = 26 * HOUR_MS;
const SAMPLE_GAP_MS = 5 * 60 * 1000;
const MIN_SPAN_MS = 10 * 60 * 1000;
const RATE_WINDOW_MS = HOUR_MS;

const quotaModels = (models) =>
  (Array.isArray(models) ? models : []).filter((m) => m && typeof m.remainingPercent === 'number' && m.name);

/**
 * คำนวณอัตราการลดลง (% ต่อชั่วโมง) จากจุดในช่วง 1 ชั่วโมงล่าสุด
 * ถ้าข้อมูลในชั่วโมงล่าสุดสั้นกว่า 10 นาที ใช้ข้อมูลทั้งหมดตั้งแต่รีเซ็ตครั้งล่าสุดแทน
 */
function estimateBurn(points, now, resetAt) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const last = points[points.length - 1];
  let windowPoints = points.filter((p) => p.t >= now - RATE_WINDOW_MS);
  if (windowPoints.length < 2 || windowPoints[windowPoints.length - 1].t - windowPoints[0].t < MIN_SPAN_MS) {
    windowPoints = points;
  }
  const first = windowPoints[0];
  const spanMs = last.t - first.t;
  if (spanMs < MIN_SPAN_MS) return null;

  const ratePerHour = Math.max(0, ((first.pct - last.pct) / spanMs) * HOUR_MS);
  const rounded = Math.round(ratePerHour * 10) / 10;
  if (ratePerHour < 0.05) {
    return { ratePerHour: 0, etaMs: null, resetsFirst: false, spanMs };
  }
  const etaMs = (last.pct / ratePerHour) * HOUR_MS;
  const resetsFirst = Boolean(resetAt && now + etaMs > resetAt);
  return { ratePerHour: rounded, etaMs: Math.round(etaMs), resetsFirst, spanMs };
}

class QuotaTrend {
  constructor(filePath) {
    this.filePath = filePath;
    this.series = {};
    try {
      const saved = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (saved && typeof saved === 'object') this.series = saved;
    } catch {
      // ยังไม่มีประวัติ
    }
  }

  record(models, now = Date.now()) {
    let changed = false;
    for (const m of quotaModels(models)) {
      const key = m.name;
      const list = (this.series[key] || []).filter((p) => p.t >= now - KEEP_MS);
      const last = list[list.length - 1];
      const pct = Number(m.remainingPercent);
      if (last && pct > last.pct + 5) list.length = 0; // โควตารีเซ็ตแล้ว เริ่มเส้นแนวโน้มใหม่
      const tail = list[list.length - 1];
      if (!tail || tail.pct !== pct || now - tail.t >= SAMPLE_GAP_MS) {
        list.push({ t: now, pct });
        changed = true;
      }
      this.series[key] = list.slice(-400);
    }
    if (changed) this.save();
  }

  burnFor(models, now = Date.now()) {
    const result = {};
    for (const m of quotaModels(models)) {
      const burn = estimateBurn(this.series[m.name], now, m.resetAt);
      if (burn) result[m.name] = burn;
    }
    return result;
  }

  save() {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.series), 'utf8');
    } catch {
      // บันทึกไม่ได้ก็ยังคำนวณจากหน่วยความจำได้
    }
  }
}

function levelFor(pct, cfg) {
  if (pct <= cfg.criticalPercent) return 'critical';
  if (pct < cfg.warningPercent) return 'warn';
  return 'ok';
}

/**
 * เทียบสถานะเดิมกับค่าใหม่ แล้วคืนเหตุการณ์ที่ควรแจ้งเตือน
 * - ครั้งแรกที่เห็นโควตาจะจำสถานะไว้เฉย ๆ (ไม่เด้งทุกครั้งที่เปิดแอป)
 * - ลดระดับ ok → warn → critical แจ้งหนึ่งครั้งต่อระดับ
 * - กลับมาเกือบ 100% หลังจากเคยต่ำกว่า 95% ถือว่ารีเซ็ตแล้ว
 */
function evaluateQuotaAlerts(prev, models, cfg) {
  const state = { ...(prev || {}) };
  const events = [];
  const rank = { ok: 0, warn: 1, critical: 2 };
  for (const m of quotaModels(models)) {
    const pct = Number(m.remainingPercent);
    const level = levelFor(pct, cfg);
    const before = state[m.name];
    if (before) {
      if (rank[level] > rank[before.level]) events.push({ type: level, name: m.name, pct });
      if (pct >= 99 && before.low) events.push({ type: 'reset', name: m.name, pct });
    }
    state[m.name] = { level, pct, low: pct >= 99 ? false : Boolean(before?.low) || pct < 95 };
  }
  return { state, events };
}

function alertText(event) {
  if (event.type === 'reset') {
    return { title: 'โควตารีเซ็ตแล้ว', body: `${event.name} กลับมาเป็น ${event.pct}% พร้อมลุยต่อแล้ว` };
  }
  if (event.type === 'critical') {
    return { title: 'โควตาวิกฤต', body: `${event.name} เหลือ ${event.pct}% ควรพักหรือเปลี่ยนไปใช้โมเดลที่เบากว่า` };
  }
  return { title: 'โควตาใกล้หมด', body: `${event.name} เหลือ ${event.pct}%` };
}

module.exports = { QuotaTrend, estimateBurn, evaluateQuotaAlerts, alertText, levelFor };
