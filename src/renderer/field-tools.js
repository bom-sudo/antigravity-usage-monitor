'use strict';

// คลังสถิติภาคสนาม · กราฟ TPS แบบชี้ดูค่า · คัดลอกรายงาน · เสียงเตือนโควตาวิกฤต · หรี่หน้าต่างเมื่อไม่ได้ใช้
(() => {
  const api = window.cyberHud;
  const $ = (id) => document.getElementById(id);
  const hud = () => window.hudState || {};

  const MODEL_COLORS = ['#a3e6a9', '#efc981', '#7fc8d8', '#e79a7a', '#c4a7e7', '#d7e38b'];
  const statsState = { data: null, range: 'week', loading: false, timer: null, agy: null };

  const num = (value) => Number(value || 0).toLocaleString('en-US');
  function compact(value) {
    const n = Math.max(0, Number(value || 0));
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 1 : 2)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K`;
    return String(Math.round(n));
  }
  const clock = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour12: false });
  function duration(ms) {
    const min = Math.round(ms / 60000);
    if (min < 1) return 'ไม่ถึง 1 นาที';
    if (min < 60) return `${min} นาที`;
    return `${Math.floor(min / 60)} ชม. ${min % 60} นาที`;
  }
  function when(ms) {
    const d = new Date(ms);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    return sameDay ? `วันนี้ ${clock(ms).slice(0, 5)}` : `${d.getDate()}/${d.getMonth() + 1} ${clock(ms).slice(0, 5)}`;
  }

  // ---------- Tooltip ร่วม ----------
  function showTip(tip, wrap, x, y, lines) {
    tip.replaceChildren(...lines.map((line, i) => {
      const row = document.createElement(i === 0 ? 'strong' : 'span');
      row.textContent = line;
      return row;
    }));
    tip.classList.remove('hidden');
    // x, y และขนาดกล่องจาก getBoundingClientRect เป็นพิกเซลบนจอ ส่วน style.left เป็นพิกเซล CSS (ต่างกันเมื่อใช้ขนาด Compact)
    const zoom = parseFloat(document.documentElement.style.zoom) || 1;
    const boxWidth = wrap.getBoundingClientRect().width / zoom;
    const cx = x / zoom;
    const cy = y / zoom;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    tip.style.left = `${Math.max(2, Math.min(boxWidth - tw - 2, cx - tw / 2))}px`;
    tip.style.top = `${cy - th - 8 >= 0 ? cy - th - 8 : cy + 12}px`;
  }

  // ---------- กราฟ TPS: ชี้ดูค่าทีละจุด ----------
  const tpsCanvas = $('tpsCanvas');
  const tpsTip = $('tpsTip');
  const tpsWrap = tpsCanvas?.parentElement;
  let tpsHover = null;
  function hoverTps(event) {
    const coords = hud().tpsCoords || [];
    if (!coords.length) return hideTps();
    const rect = tpsCanvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    let best = coords[0];
    for (const c of coords) if (Math.abs(c.x - x) < Math.abs(best.x - x)) best = c;
    if (Math.abs(best.x - x) > 24) return hideTps();
    tpsHover = best;
    const p = best.point || {};
    const lines = [`${Number(p.value || 0).toFixed(1)} TPS`];
    if (p.model) lines.push(p.model);
    if (p.outputTokens) lines.push(`Output ${num(p.outputTokens)} tokens`);
    if (p.t) lines.push(`เวลา ${clock(p.t)}`);
    showTip(tpsTip, tpsWrap, best.x, best.y, lines);
    document.dispatchEvent(new CustomEvent('hud:redraw-tps')); // ล้างเส้นชี้เดิมก่อนวาดใหม่
    drawMarker();
  }
  function drawMarker() {
    if (!tpsHover) return;
    const ctx = tpsCanvas.getContext('2d');
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 242, 206, 0.45)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tpsHover.x, 0);
    ctx.lineTo(tpsHover.x, tpsCanvas.getBoundingClientRect().height);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff2ce';
    ctx.beginPath();
    ctx.arc(tpsHover.x, tpsHover.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function hideTps() {
    if (!tpsHover && tpsTip.classList.contains('hidden')) return;
    tpsHover = null;
    tpsTip.classList.add('hidden');
    document.dispatchEvent(new CustomEvent('hud:redraw-tps'));
  }
  if (tpsCanvas) {
    tpsCanvas.addEventListener('mousemove', hoverTps);
    tpsCanvas.addEventListener('mouseleave', hideTps);
    // กราฟวาดใหม่ทุกครั้งที่ข้อมูลเข้า: วาดเส้นชี้ทับอีกครั้งถ้ายังชี้อยู่
    document.addEventListener('hud:telemetry', () => {
      if (!tpsHover) return;
      const coords = hud().tpsCoords || [];
      tpsHover = coords.find((c) => c.point?.t === tpsHover.point?.t) || null;
      if (tpsHover) drawMarker();
      else tpsTip.classList.add('hidden');
    });
  }

  // ---------- คลังสถิติภาคสนาม ----------
  function setStatus(text) {
    $('statsStatus').textContent = text;
  }

  function renderTotals() {
    const data = statsState.data;
    if (!data) return;
    const t = data.totals[statsState.range];
    $('statInput').textContent = compact(t.input);
    $('statOutput').textContent = compact(t.output);
    $('statTurns').textContent = num(t.turns);
    $('statChats').textContent = num(t.chats);
    $('statInput').title = `${num(t.input)} tokens · Cache Read ${num(t.cacheRead)}`;
    $('statOutput').title = `${num(t.output)} tokens`;
    for (const btn of document.querySelectorAll('#statsRange button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.range === statsState.range));
    }
  }

  function renderCache() {
    const { cache, totals } = statsState.data;
    $('statCachePct').textContent = `${cache.efficiency}%`;
    $('statCacheBar').style.width = `${Math.min(100, cache.efficiency)}%`;
    $('statCacheNote').textContent =
      `Cache Read รวม ${compact(totals.all.cacheRead)} tokens ไม่ต้องประมวลผล Input ใหม่ · 7 วันล่าสุด ${cache.weekEfficiency}%`;
  }

  function renderDaily() {
    const { daily } = statsState.data;
    const box = $('statsDaily');
    const colorOf = new Map();
    for (const day of daily) for (const m of day.models) {
      if (!colorOf.has(m.model)) colorOf.set(m.model, MODEL_COLORS[colorOf.size % MODEL_COLORS.length]);
    }
    const peak = Math.max(1, ...daily.map((d) => d.total));
    box.replaceChildren(...daily.map((day) => {
      const col = document.createElement('div');
      col.className = 'stats-day';
      const bar = document.createElement('div');
      bar.className = 'stats-bar';
      bar.style.height = `${day.total ? Math.max(4, (day.total / peak) * 100) : 0}%`;
      for (const m of [...day.models].reverse()) {
        const seg = document.createElement('span');
        seg.style.flexGrow = String(m.tokens);
        seg.style.background = colorOf.get(m.model);
        bar.appendChild(seg);
      }
      const label = document.createElement('small');
      label.textContent = day.label;
      col.append(bar, label);
      col.addEventListener('mouseenter', () => {
        const wrap = box.parentElement;
        const r = col.getBoundingClientRect();
        const w = wrap.getBoundingClientRect();
        const top = day.models[0];
        const lines = [`${day.label} · ${compact(day.total)} tokens`];
        if (!day.models.length) lines.push('ไม่มีกิจกรรม');
        for (const m of day.models.slice(0, 4)) lines.push(`${m.name}: ${compact(m.tokens)}`);
        if (top && day.models.length > 1) lines.push(`ใช้มากสุด: ${top.name}`);
        showTip($('statsTip'), wrap, r.left - w.left + r.width / 2, r.top - w.top + 8, lines);
      });
      col.addEventListener('mouseleave', () => $('statsTip').classList.add('hidden'));
      return col;
    }));
    $('statsLegend').replaceChildren(...[...colorOf.entries()].map(([model, color]) => {
      const item = document.createElement('span');
      const dot = document.createElement('i');
      dot.style.background = color;
      const name = daily.flatMap((d) => d.models).find((m) => m.model === model)?.name || model;
      item.append(dot, document.createTextNode(name));
      return item;
    }));
  }

  function renderRecent() {
    const list = $('statsRecent');
    const recent = statsState.data.recent;
    if (!recent.length) {
      const empty = document.createElement('li');
      empty.className = 'stats-note';
      empty.textContent = 'ยังไม่พบแชทใน Transcript';
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...recent.map((r) => {
      const li = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = r.title;
      title.title = r.title;
      const meta = document.createElement('span');
      meta.textContent = `${when(r.endedAt)} · ${duration(r.durationMs)} · ${r.modelName} · ${compact(r.tokens)} tok · ${r.turns} รอบ`;
      li.append(title, meta);
      return li;
    }));
  }

  function renderAgyModels() {
    const res = statsState.agy;
    const list = $('agyModelsList');
    const note = $('agyModelsNote');
    if (!res) {
      note.textContent = 'กำลังดึงรายชื่อจาก agy models…';
      list.replaceChildren();
      return;
    }
    if (!res.ok) {
      note.textContent = `ดึงรายชื่อไม่ได้: ${res.error}`;
      list.replaceChildren();
      return;
    }
    const used = statsState.data?.usedModels || [];
    const current = used[0];
    note.textContent = `${res.models.length} โมเดล · ไฮไลต์ = ใช้ใน 7 วันล่าสุด`;
    list.replaceChildren(...res.models.map((m) => {
      const li = document.createElement('li');
      li.textContent = m.name;
      li.title = m.id;
      if (used.includes(m.id)) li.classList.add('used');
      if (m.id === current) {
        li.classList.add('current');
        const tag = document.createElement('em');
        tag.textContent = 'กำลังใช้';
        li.appendChild(tag);
      }
      return li;
    }));
  }

  async function loadAgyModels(force = false) {
    statsState.agy = null;
    renderAgyModels();
    try {
      statsState.agy = await api.getAgyModels(force);
    } catch (err) {
      statsState.agy = { ok: false, error: err.message };
    }
    renderAgyModels();
  }

  async function loadStats() {
    if (statsState.loading) return;
    statsState.loading = true;
    try {
      const data = await api.getFieldStats();
      if (!data?.ok) throw new Error(data?.error || 'อ่าน Transcript ไม่ได้');
      statsState.data = data;
      renderTotals();
      renderCache();
      renderDaily();
      renderRecent();
      if (statsState.agy) renderAgyModels();
      setStatus(`อ่านจาก Transcript บนเครื่อง · อัปเดต ${clock(data.generatedAt)}`);
    } catch (err) {
      setStatus(`โหลดสถิติไม่ได้: ${err.message}`);
    } finally {
      statsState.loading = false;
    }
  }

  // โหลดเมื่อเปิดแท็บ และรีเฟรชทุก 30 วินาทีเฉพาะตอนที่แท็บแสดงอยู่
  function onPageChange() {
    if (document.body.dataset.page === 'mission') {
      requestAnimationFrame(() => document.dispatchEvent(new CustomEvent('hud:redraw-tps'))); // กราฟวาดไม่ได้ตอนซ่อน
    }
    const visible = document.body.dataset.page === 'stats';
    clearInterval(statsState.timer);
    statsState.timer = null;
    if (!visible) return;
    loadStats();
    statsState.timer = setInterval(() => {
      if (!document.hidden && document.body.dataset.page === 'stats') loadStats();
    }, 30000);
  }
  new MutationObserver(onPageChange).observe(document.body, { attributes: true, attributeFilter: ['data-page'] });

  $('statsRange').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-range]');
    if (!btn) return;
    statsState.range = btn.dataset.range;
    renderTotals();
  });
  $('btnStatsRefresh').addEventListener('click', () => {
    loadStats();
    if ($('agyModelsBox').open) loadAgyModels(true);
  });
  $('agyModelsBox').addEventListener('toggle', () => {
    if ($('agyModelsBox').open && !statsState.agy) loadAgyModels(false);
  });

  // ---------- คัดลอกรายงานสถานะ (ไม่มีอิโมจิ) ----------
  function countdown(ms) {
    if (!ms) return 'ไม่ทราบ';
    const left = Math.max(0, ms - Date.now());
    const h = Math.floor(left / 3600000);
    const m = Math.floor((left % 3600000) / 60000);
    return `${h} ชม. ${m} นาที`;
  }
  function buildFieldReport() {
    const { snapshot, burn = {}, tpsHistory = [] } = hud();
    const lines = ['AURA-Hunter Field Report', `เวลา: ${new Date().toLocaleString('th-TH')}`, ''];
    const models = snapshot?.models || [];
    const quota = models.filter((m) => typeof m.remainingPercent === 'number');
    const tokens = models.filter((m) => typeof m.remainingPercent !== 'number');
    if (quota.length) {
      lines.push('[โควตาคงเหลือ]');
      for (const m of quota) {
        const b = burn[m.name];
        lines.push(`- ${m.name}: เหลือ ${m.remainingPercent}% · รีเซ็ตใน ${countdown(m.resetAt)}${b ? ` · ${window.formatBurn(b)}` : ''}`);
      }
      lines.push('');
    }
    const values = tpsHistory.map((p) => Number(p.value || 0));
    lines.push('[ความเร็ว]');
    lines.push(`- ปัจจุบัน ${snapshot?.tps != null ? snapshot.tps.toFixed(1) : '-'} TPS · เฉลี่ย ${values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : '-'} · สูงสุด ${values.length ? Math.max(...values).toFixed(1) : '-'}`);
    lines.push('');
    if (tokens.length) {
      lines.push(`[Token จริงช่วง ${snapshot?.windowLabel || '5 ชม.'}]`);
      for (const m of tokens) {
        lines.push(`- ${m.name}: Input ${num(m.inputTokens)} · Output ${num(m.outputTokens)} · Cache ${num(m.cacheReadTokens)} · ${m.turnCount || 0} รอบ`);
      }
      lines.push('');
    }
    const data = statsState.data;
    if (data) {
      lines.push('[สรุปจาก Transcript]');
      for (const [key, label] of [['today', 'วันนี้'], ['week', '7 วัน'], ['all', 'ทั้งหมด']]) {
        const t = data.totals[key];
        lines.push(`- ${label}: ${t.chats} แชท · ${num(t.turns)} รอบ · Input ${compact(t.input)} · Output ${compact(t.output)} · Cache Read ${compact(t.cacheRead)}`);
      }
      lines.push(`- Cache Efficiency ${data.cache.efficiency}%`);
    }
    return lines.join('\n').trim();
  }
  $('btnCopyReport').addEventListener('click', async () => {
    if (!statsState.data) await loadStats();
    await api.copyText(buildFieldReport());
    setStatus('คัดลอกรายงานสถานะแล้ว วางต่อได้ทันที');
  });

  // ---------- เสียงและเสียงพูดเมื่อโควตาวิกฤต ----------
  api.onQuotaAlert((alert) => {
    if (alert.sound) window.companionSound?.play('alert', { gesture: true });
    if (alert.speak && window.speechSynthesis) {
      const voices = speechSynthesis.getVoices().filter((v) => /^th(?:-|_|$)/i.test(v.lang));
      const utterance = new SpeechSynthesisUtterance(`${alert.title} ${alert.body}`);
      if (voices[0]) {
        utterance.voice = voices[0];
        utterance.lang = voices[0].lang;
      }
      utterance.rate = 0.95;
      speechSynthesis.speak(utterance);
    }
  });

  // ---------- หรี่หน้าต่างเมื่อไม่ได้ชี้เมาส์ ----------
  let idleTimer = null;
  const wake = () => {
    clearTimeout(idleTimer);
    document.body.classList.remove('hud-idle');
  };
  document.documentElement.addEventListener('mouseenter', wake);
  document.addEventListener('mousemove', wake, { passive: true });
  const sleepSoon = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      const settingsOpen = !$('settingsModal').classList.contains('hidden');
      if (!settingsOpen) document.body.classList.add('hud-idle');
    }, 1800);
  };
  document.documentElement.addEventListener('mouseleave', sleepSoon);
  document.addEventListener('mouseout', (event) => {
    if (!event.relatedTarget) sleepSoon();
  });
  window.addEventListener('blur', () => {
    if (!document.documentElement.matches(':hover')) sleepSoon();
  });
})();
