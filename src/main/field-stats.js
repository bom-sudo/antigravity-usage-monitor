'use strict';

// คลังสถิติภาคสนาม: สรุปการใช้งานจริงย้อนหลังทั้งหมดจากไฟล์ Transcript บนเครื่อง
const { listTranscriptFiles, parseTranscriptFile, formatModelDisplayName } = require('./local-server');

const DAY_MS = 86400 * 1000;
const THAI_DAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

function startOfLocalDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const IDLE_GAP_MS = 10 * 60 * 1000;

// เวลาทำงานจริงของแชท: รวมช่วงระหว่างรอบที่ห่างกันไม่เกิน 10 นาที (ไม่นับช่วงที่ทิ้งแชทไว้)
function activeDuration(turns) {
  let total = 0;
  for (let i = 0; i < turns.length; i += 1) {
    const next = turns[i + 1];
    const span = next ? next.at - turns[i].at : (turns[i].endAt || turns[i].at) - turns[i].at;
    total += Math.max(0, Math.min(span, IDLE_GAP_MS));
  }
  return total;
}

function emptyTotals() {
  return { input: 0, output: 0, cacheRead: 0, turns: 0, chats: 0 };
}

function addTurn(totals, turn) {
  totals.input += turn.inputTokens;
  totals.output += turn.outputTokens;
  totals.cacheRead += turn.cacheReadTokens;
  totals.turns += 1;
}

// อัตราประหยัดจาก Cache = Cache Read / (Input + Cache Read)
function cacheEfficiency(totals) {
  const base = totals.input + totals.cacheRead;
  return base > 0 ? Math.round((totals.cacheRead / base) * 1000) / 10 : 0;
}

/**
 * sessions: [{ id, title, firstAt, lastEventAt, turns: [{ at, endAt, model, inputTokens, outputTokens, cacheReadTokens }] }]
 * แยกออกมาเป็นฟังก์ชันบริสุทธิ์เพื่อทดสอบได้โดยไม่ต้องอ่านไฟล์จริง
 */
function summarizeSessions(sessions, now = Date.now()) {
  const today = startOfLocalDay(now);
  const weekStart = today - 6 * DAY_MS;
  const totals = { today: emptyTotals(), week: emptyTotals(), all: emptyTotals() };

  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const start = today - i * DAY_MS;
    const date = new Date(start);
    days.push({ start, label: `${THAI_DAYS[date.getDay()]} ${date.getDate()}`, total: 0, byModel: new Map() });
  }

  const recent = [];
  const usedModels = new Map();

  for (const session of sessions) {
    const turns = session.turns || [];
    if (!turns.length) {
      // แชทที่ยังไม่มีรอบตอบของโมเดลก็นับเป็นแชทที่รันจริง
      const last = session.lastEventAt || 0;
      totals.all.chats += 1;
      if (last >= weekStart) totals.week.chats += 1;
      if (last >= today) totals.today.chats += 1;
      continue;
    }
    const touched = { today: false, week: false };
    const modelTokens = new Map();
    let tokens = 0;

    for (const turn of turns) {
      const size = turn.inputTokens + turn.outputTokens;
      tokens += size;
      modelTokens.set(turn.model, (modelTokens.get(turn.model) || 0) + size);
      addTurn(totals.all, turn);
      if (turn.at >= weekStart) {
        addTurn(totals.week, turn);
        touched.week = true;
        const day = days[Math.min(6, Math.floor((startOfLocalDay(turn.at) - weekStart) / DAY_MS))];
        if (day) {
          day.total += size;
          day.byModel.set(turn.model, (day.byModel.get(turn.model) || 0) + size);
        }
        usedModels.set(turn.model, Math.max(usedModels.get(turn.model) || 0, turn.endAt || turn.at));
      }
      if (turn.at >= today) {
        addTurn(totals.today, turn);
        touched.today = true;
      }
    }

    totals.all.chats += 1;
    if (touched.week) totals.week.chats += 1;
    if (touched.today) totals.today.chats += 1;

    const mainModel = [...modelTokens.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const startedAt = Math.min(session.firstAt || Infinity, turns[0].at);
    const endedAt = Math.max(session.lastEventAt || 0, turns[turns.length - 1].endAt || 0);
    recent.push({
      id: session.id,
      title: session.title || 'แชทไม่มีหัวข้อ',
      startedAt,
      endedAt,
      durationMs: activeDuration(turns),
      model: mainModel,
      modelName: formatModelDisplayName(mainModel),
      tokens,
      turns: turns.length,
    });
  }

  recent.sort((a, b) => b.endedAt - a.endedAt);

  const all = totals.all;
  return {
    generatedAt: now,
    totals,
    cache: {
      efficiency: cacheEfficiency(all),
      weekEfficiency: cacheEfficiency(totals.week),
      // Token ที่ไม่ต้องประมวลผลใหม่เพราะอ่านจาก Cache
      saved: all.cacheRead,
    },
    daily: days.map((day) => ({
      start: day.start,
      label: day.label,
      total: day.total,
      models: [...day.byModel.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([model, tokens]) => ({ model, name: formatModelDisplayName(model), tokens })),
    })),
    recent: recent.slice(0, 5),
    usedModels: [...usedModels.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id),
  };
}

function collectFieldStats(options = {}) {
  const now = options.now ?? Date.now();
  const sessions = [];
  for (const file of listTranscriptFiles(options)) {
    try {
      const parsed = parseTranscriptFile(file.path, file.stat);
      sessions.push({ id: file.id, title: parsed.title, firstAt: parsed.firstAt,
        lastEventAt: parsed.lastEventAt, turns: parsed.turns });
    } catch {
      // ข้ามไฟล์ที่อ่านไม่ได้
    }
  }
  return { ok: true, ...summarizeSessions(sessions, now) };
}

module.exports = { collectFieldStats, summarizeSessions, cacheEfficiency, activeDuration, startOfLocalDay };
