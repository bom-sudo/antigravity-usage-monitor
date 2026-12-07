'use strict';

(() => {
  const api = window.cyberHud;
  const icons = window.lineMdIcons;

  function stripEmojis(text) {
    return String(text ?? '')
      .replace(/\p{Extended_Pictographic}|\p{Emoji_Presentation}|\uFE0F|\u200D|\u20E3/gu, '')
      .replace(/[^\S\r\n]{2,}/g, ' ')
      .trim();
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

  const state = {
    settings: null,
    mascotUrls: {},
    presets: { endpoints: [], llms: [] },
    snapshot: null,
    mood: 'happy',
    moodMeta: { label: 'ONLINE // CHILL', badge: 'HAPPY', accent: '#00F0FF' },
    tpsHistory: [],
    bubbleTimer: null,
    miniMode: false,
    sendingChat: false,
    burn: {},
    tpsCoords: [],
  };
  window.hudState = state; // ให้ field-tools.js (คลังสถิติ, กราฟโต้ตอบ) อ่านข้อมูลล่าสุดได้

  // DOM References
  const el = {
    body: document.body,
    statusLed: document.getElementById('statusLed'),
    miniStatusLed: document.getElementById('miniStatusLed'),
    sourceBadge: document.getElementById('sourceBadge'),
    btnPin: document.getElementById('btnPin'),
    btnMiniPin: document.getElementById('btnMiniPin'),
    btnMiniRefresh: document.getElementById('btnMiniRefresh'),
    btnMiniMode: document.getElementById('btnMiniMode'),
    btnExpandMode: document.getElementById('btnExpandMode'),
    btnSettings: document.getElementById('btnSettings'),
    btnHide: document.getElementById('btnHide'),
    btnClose: document.getElementById('btnClose'),
    speechBubble: document.getElementById('speechBubble'),
    speechBubbleText: document.getElementById('speechBubbleText'),
    mascotBtn: document.getElementById('mascotBtn'),
    mascotImg: document.getElementById('mascotImg'),
    miniMascotBtn: document.getElementById('miniMascotBtn'),
    miniMascotImg: document.getElementById('miniMascotImg'),
    miniMoodBadge: document.getElementById('miniMoodBadge'),
    moodBadge: document.getElementById('moodBadge'),
    moodLabel: document.getElementById('moodLabel'),
    tpsValue: document.getElementById('tpsValue'),
    countdownValue: document.getElementById('countdownValue'),
    endpointStatusText: document.getElementById('endpointStatusText'),
    btnRefresh: document.getElementById('btnRefresh'),
    modelBarsContainer: document.getElementById('modelBarsContainer'),
    tpsCanvas: document.getElementById('tpsCanvas'),
    tpsAvg: document.getElementById('tpsAvg'),
    tpsPeak: document.getElementById('tpsPeak'),
    llmBadge: document.getElementById('llmBadge'),
    btnClearChat: document.getElementById('btnClearChat'),
    chatMessages: document.getElementById('chatMessages'),
    chatForm: document.getElementById('chatForm'),
    chatInput: document.getElementById('chatInput'),
    btnSendChat: document.getElementById('btnSendChat'),
    // Mini-mode
    miniModelName: document.getElementById('miniModelName'),
    miniQuotaPct: document.getElementById('miniQuotaPct'),
    miniQuotaBar: document.getElementById('miniQuotaBar'),
    miniTps: document.getElementById('miniTps'),
    miniCountdown: document.getElementById('miniCountdown'),
    miniBubbleText: document.getElementById('miniBubbleText'),
    // Settings
    settingsModal: document.getElementById('settingsModal'),
    btnCloseSettings: document.getElementById('btnCloseSettings'),
    selEndpointPreset: document.getElementById('selEndpointPreset'),
    inpEndpointUrl: document.getElementById('inpEndpointUrl'),
    selHttpMethod: document.getElementById('selHttpMethod'),
    inpPollMs: document.getElementById('inpPollMs'),
    inpHeaderName: document.getElementById('inpHeaderName'),
    inpHeaderValue: document.getElementById('inpHeaderValue'),
    inpRequestBody: document.getElementById('inpRequestBody'),
    chkSelfSigned: document.getElementById('chkSelfSigned'),
    btnTestEndpoint: document.getElementById('btnTestEndpoint'),
    testEndpointResult: document.getElementById('testEndpointResult'),
    selLlmPreset: document.getElementById('selLlmPreset'),
    inpChatBaseUrl: document.getElementById('inpChatBaseUrl'),
    inpChatModel: document.getElementById('inpChatModel'),
    inpChatApiKey: document.getElementById('inpChatApiKey'),
    inpChatMaxTokens: document.getElementById('inpChatMaxTokens'),
    inpChatTimeout: document.getElementById('inpChatTimeout'),
    btnFetchModels: document.getElementById('btnFetchModels'),
    btnTestChat: document.getElementById('btnTestChat'),
    chatModelList: document.getElementById('chatModelList'),
    modelFetchResult: document.getElementById('modelFetchResult'),
    llmProviderHint: document.getElementById('llmProviderHint'),
    selUiFont: document.getElementById('selUiFont'),
    selDisplayFont: document.getElementById('selDisplayFont'),
    chkOfflineFallback: document.getElementById('chkOfflineFallback'),
    inpSystemPrompt: document.getElementById('inpSystemPrompt'),
    rngOpacity: document.getElementById('rngOpacity'),
    opacityValLabel: document.getElementById('opacityValLabel'),
    chkAlwaysOnTop: document.getElementById('chkAlwaysOnTop'),
    chkSkipTaskbar: document.getElementById('chkSkipTaskbar'),
    chkAlertsEnabled: document.getElementById('chkAlertsEnabled'),
    inpWarnPct: document.getElementById('inpWarnPct'),
    inpHighTps: document.getElementById('inpHighTps'),
    inpSleepyMin: document.getElementById('inpSleepyMin'),
    spritePickers: document.getElementById('spritePickers'),
    btnResetSettings: document.getElementById('btnResetSettings'),
    btnSaveSettings: document.getElementById('btnSaveSettings'),
    selTheme: document.getElementById('selTheme'),
    selHudSize: document.getElementById('selHudSize'),
    chkDimIdle: document.getElementById('chkDimIdle'),
    rngIdleOpacity: document.getElementById('rngIdleOpacity'),
    idleOpacityLabel: document.getElementById('idleOpacityLabel'),
    inpCriticalPct: document.getElementById('inpCriticalPct'),
    chkNotifyDesktop: document.getElementById('chkNotifyDesktop'),
    chkNotifyReset: document.getElementById('chkNotifyReset'),
    chkNotifySound: document.getElementById('chkNotifySound'),
    chkNotifySpeak: document.getElementById('chkNotifySpeak'),
    btnTestNotify: document.getElementById('btnTestNotify'),
    testNotifyResult: document.getElementById('testNotifyResult'),
  };

  // ขนาด Compact: ย่อเฉพาะหน้านี้ด้วย CSS zoom (zoom ของ Electron จะลามไปหน้าต่างมาสคอตที่เป็น file:// เหมือนกัน)
  function applyHudZoom() {
    const scales = state.presets?.scales || {};
    const scale = (scales[state.settings?.window?.size] || scales.standard || { zoom: 1 }).zoom;
    document.documentElement.style.zoom = !state.miniMode && scale !== 1 ? String(scale) : '';
  }

  function syncMiniModeClass(miniMode) {
    const viewportMini = window.innerHeight <= 220; // Mini สูง 128px (Compact HUD กว้าง 344px แต่สูงกว่ามาก)
    const isMini = Boolean(miniMode) || viewportMini;
    state.miniMode = isMini;
    if (state.settings?.window && typeof miniMode === 'boolean') {
      state.settings.window.miniMode = Boolean(miniMode);
    }
    el.body.classList.toggle('mini-mode', isMini);
    applyHudZoom();
    return isMini;
  }

  const initialMiniQuery = new URLSearchParams(window.location.search).get('mini') === '1';
  syncMiniModeClass(initialMiniQuery);

  function formatCountdown(targetMs) {
    if (!targetMs || !Number.isFinite(targetMs)) return '--:--:--';
    const diffSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
    const days = Math.floor(diffSec / 86400);
    const h = Math.floor((diffSec % 86400) / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    const hms = [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
    return days > 0 ? `${days}d ${hms}` : hms;
  }

  function formatModelReset(targetMs) {
    if (!targetMs || !Number.isFinite(targetMs)) return '';
    const diffSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
    if (diffSec >= 86400) {
      const days = Math.floor(diffSec / 86400);
      const hours = Math.floor((diffSec % 86400) / 3600);
      return `${days}d ${hours}h`;
    }
    return formatCountdown(targetMs);
  }

  function showSpeechBubble(text, durationMs = 6000) {
    const cleanText = stripEmojis(text);
    if (!cleanText) return;
    el.speechBubbleText.textContent = cleanText;
    el.speechBubble.classList.remove('hidden');
    el.miniBubbleText.textContent = cleanText;
    el.miniBubbleText.title = cleanText;

    if (state.bubbleTimer) clearTimeout(state.bubbleTimer);
    state.bubbleTimer = setTimeout(() => {
      el.speechBubble.classList.add('hidden');
      const fallbackLabel = state.moodMeta?.label || 'ระบบพร้อมใช้งาน';
      el.miniBubbleText.textContent = fallbackLabel;
      el.miniBubbleText.title = fallbackLabel;
    }, durationMs);
  }

  function hideSpeechBubble() {
    el.speechBubble.classList.add('hidden');
    if (state.bubbleTimer) {
      clearTimeout(state.bubbleTimer);
      state.bubbleTimer = null;
    }
  }

  function appendChatMessage(role, text, extraClass = '') {
    const div = document.createElement('div');
    div.className = `chat-msg ${role} ${extraClass}`.trim();
    const cleanText = stripEmojis(text);
    if (extraClass === 'typing' && icons) {
      div.append(icons.createIconSpan('line-md:loading-twotone-loop'), document.createTextNode(cleanText));
    } else {
      div.textContent = cleanText;
    }
    el.chatMessages.appendChild(div);
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
    return div;
  }

  const speakButton = document.getElementById('btnSpeak');
  let latestAuraReply = '';
  let speech = null;

  function stopAuraSpeech() {
    speech = null;
    window.speechSynthesis?.cancel();
    speakButton.setAttribute('aria-pressed', 'false');
    icons?.setIcon(speakButton.querySelector('.field-icon'), 'line-md:volume-medium-twotone');
    document.body.classList.remove('aura-speaking');
  }

  function speakAuraReply() {
    if (speech) {
      stopAuraSpeech();
      return;
    }
    if (!latestAuraReply) return;
    const synthesis = window.speechSynthesis;
    const thaiVoices = synthesis?.getVoices().filter(voice => /^th(?:-|_|$)/i.test(voice.lang)) || [];
    const voice = thaiVoices.find(item => /pattara|premwadee|\bfemale\b/i.test(item.name))
      || thaiVoices[0];
    if (!voice) {
      showSpeechBubble('ระบบยังไม่มีเสียงภาษาไทยค่ะ เพิ่มเสียงภาษาไทยในการตั้งค่า Windows แล้วเปิดแอปใหม่ได้นะคะ', 6000);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(latestAuraReply);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.94;
    speech = utterance;
    speakButton.setAttribute('aria-pressed', 'true');
    icons?.setIcon(speakButton.querySelector('.field-icon'), 'line-md:volume-high-twotone');
    document.body.classList.add('aura-speaking');
    utterance.onend = () => {
      if (speech === utterance) stopAuraSpeech();
    };
    utterance.onerror = () => {
      if (speech !== utterance) return;
      stopAuraSpeech();
      showSpeechBubble('ออร่าเปิดเสียงอ่านไม่ได้ค่ะ', 4000);
    };
    synthesis.speak(utterance);
  }

  function showAuraReply(text, provider, modelName) {
    latestAuraReply = text;
    appendChatMessage('bot', text);
    if (provider === 'local-telemetry' || provider === 'offline-fallback') {
      el.llmBadge.textContent = 'LOCAL DATA';
    } else if (provider === 'llm') {
      const label = String(modelName || state.settings?.chat?.model || 'LLM')
        .split(':')[0]
        .slice(0, 18)
        .toUpperCase();
      el.llmBadge.textContent = label;
    }
  }

  // ฟอนต์ทั้งแอป: ตั้งค่าตัวแปร CSS --font-ui / --font-display
  function applyFonts(uiId, displayId) {
    const fonts = state.presets?.fonts;
    if (!fonts) return;
    const root = document.documentElement.style;
    root.setProperty('--font-ui', (fonts.ui[uiId] || fonts.ui.anuphan).ui);
    root.setProperty('--font-display', (fonts.display[displayId] || fonts.display.cinzel).display);
  }

  function applyTheme(themeId) {
    const themes = state.presets?.themes || {};
    el.body.dataset.theme = Object.hasOwn(themes, themeId) ? themeId : 'forest';
  }

  function applyThemeAndWindowUI(settings) {
    if (!settings) return;
    applyFonts(settings.ui?.font, settings.ui?.displayFont);
    applyTheme(settings.ui?.theme);
    el.body.classList.toggle('dim-enabled', settings.window.dimIdle !== false);
    applyHudZoom();
    document.documentElement.style.setProperty('--idle-opacity', String(Number(settings.window.idleOpacity ?? 0.5)));
    const alpha = Math.max(0.55, Math.min(0.99, Number(settings.window.opacity ?? 0.96)));
    document.documentElement.style.setProperty('--hud-alpha', (alpha * 0.92).toFixed(2));

    const pinned = Boolean(settings.window.alwaysOnTop);
    el.btnPin.classList.toggle('active', pinned);
    el.btnMiniPin.classList.toggle('active', pinned);
    const pinIconName = pinned ? 'line-md:map-marker-alt-twotone' : 'line-md:map-marker-alt-off-twotone';
    icons?.setIcon(el.btnPin.querySelector('.field-icon'), pinIconName);
    icons?.setIcon(el.btnMiniPin.querySelector('.field-icon'), pinIconName);

    syncMiniModeClass(settings.window.miniMode);
  }

  const mascotSequences = new Map();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeMascotSource = '';
  let mascotAnimationStartedAt = 0;

  function showMascotFrame(src) {
    if (!src) return;
    if (el.mascotImg.src !== src) el.mascotImg.src = src;
    if (el.miniMascotImg.src !== src) el.miniMascotImg.src = src;
  }

  function renderMascotSprite(mood) {
    const src = state.mascotUrls[mood] || state.mascotUrls.happy || '';
    if (src === activeMascotSource) return;
    activeMascotSource = src;
    mascotAnimationStartedAt = performance.now();
    showMascotFrame(src);

    const hasCustomSprite = Boolean(state.settings?.mascot?.customSprites?.[mood]);
    if (!src || hasCustomSprite || mascotSequences.has(src)) return;

    const frames = Array.from({ length: 8 }, (_, index) => {
      const frame = new Image();
      const number = String(index + 1).padStart(2, '0');
      frame.src = new URL(`frames/${mood}/${number}.png`, src).href;
      return frame;
    });
    mascotSequences.set(src, frames);
  }

  function animateMascot(now) {
    const frames = mascotSequences.get(activeMascotSource);
    if (frames && !document.hidden && !reducedMotion.matches) {
      const frameIndex = Math.floor((now - mascotAnimationStartedAt) / 100) % frames.length;
      const frame = frames[Math.max(0, frameIndex)];
      showMascotFrame(frame.complete && frame.naturalWidth ? frame.src : activeMascotSource);
    }
  }
  // เฟรมมาสคอตเปลี่ยนทุก 100 ms จึงใช้ตัวจับเวลาแทน requestAnimationFrame ที่ปลุกทุก 16 ms
  setInterval(() => animateMascot(performance.now()), 100);

  let mascotReaction;
  function greetMascot(button) {
    window.companionSound.play('greet', { gesture: true });
    if (reducedMotion.matches) return;
    mascotReaction?.cancel();
    mascotReaction = button.animate([
      { transform: 'scale(1)', offset: 0 },
      { transform: 'translateY(3px) scale(1.10, .86)', offset: .15 },
      { transform: 'translateY(-15px) rotate(-8deg) scale(.94, 1.09)', offset: .42 },
      { transform: 'translateY(1px) rotate(5deg) scale(1.06, .92)', offset: .70 },
      { transform: 'translateY(-4px) rotate(-2deg)', offset: .85 },
      { transform: 'none', offset: 1 },
    ], { duration: 590, easing: 'ease-in-out' });
  }

  reducedMotion.addEventListener('change', () => showMascotFrame(activeMascotSource));

  function renderModelBars(models) {
    el.modelBarsContainer.innerHTML = '';
    if (!Array.isArray(models) || models.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'model-reset';
      empty.textContent = state.snapshot?.endpoint === 'antigravity://local' ? 'เปิด Antigravity > Settings > Models เพื่ออ่านโควตา' : 'ยังไม่มีข้อมูลโควตาจากปลายทาง';
      el.modelBarsContainer.appendChild(empty);
      return;
    }

    for (const m of models) {
      const row = document.createElement('div');
      row.className = 'model-row';

      const top = document.createElement('div');
      top.className = 'model-row-top';

      const nameWrap = document.createElement('div');
      nameWrap.className = 'model-name-wrap';

      const tag = document.createElement('span');
      tag.className = `model-tag ${m.family || ''}`;
      tag.textContent = m.shortName || 'AI';

      const name = document.createElement('span');
      name.className = 'model-name';
      name.textContent = m.name;

      nameWrap.append(tag, name);

      const metrics = document.createElement('div');
      metrics.className = 'model-metrics';

      const reset = document.createElement('span');
      reset.className = 'model-reset';
      reset.dataset.resetAt = m.resetAt ? String(m.resetAt) : '';
      reset.textContent = m.resetAt ? formatModelReset(m.resetAt) : '';

      const pct = document.createElement('span');
      pct.className = `model-pct ${m.status || 'healthy'}`;
      const isTokenMetric = m.metricType === 'tokens' || typeof m.remainingPercent !== 'number';
      if (isTokenMetric) {
        pct.textContent = `${formatCompactTokens(m.totalTokens)} tok · ${m.turnCount || 0} รอบ`;
      } else {
        pct.textContent = `เหลือ ${m.remainingPercent}%`;
      }

      metrics.append(reset, pct);
      top.append(nameWrap, metrics);
      const burn = !isTokenMetric ? state.burn?.[m.name] : null;

      const track = document.createElement('div');
      track.className = 'power-track';

      const fill = document.createElement('div');
      fill.className = `power-fill ${m.status || 'healthy'}`;
      const barWidth = isTokenMetric ? (m.barPercent ?? 100) : m.remainingPercent;
      fill.style.width = `${Math.max(0, Math.min(100, Number(barWidth || 0)))}%`;
      track.appendChild(fill);

      if (isTokenMetric) {
        row.title = `ใช้งานจริง: Input ${Number(m.inputTokens || 0).toLocaleString()} · Output ${Number(m.outputTokens || 0).toLocaleString()} · Cache ${Number(m.cacheReadTokens || 0).toLocaleString()} tokens (${m.turnCount || 0} รอบ)`;
      } else {
        row.title = `ใช้ไป ${m.usedPercent}% · คงเหลือ ${m.remainingPercent}%`;
      }
      row.append(top, track);
      if (burn) {
        const burnLine = document.createElement('div');
        burnLine.className = 'model-burn';
        burnLine.textContent = formatBurn(burn);
        row.appendChild(burnLine);
      }
      el.modelBarsContainer.appendChild(row);
    }
  }

  // อัตราการเผาโควตาและเวลาคาดว่าจะหมด
  function formatBurn(burn) {
    if (!burn.ratePerHour) return 'อัตราการใช้ช่วงนี้: คงที่ (ไม่ลดลง)';
    const rate = `ลดลง ${burn.ratePerHour}%/ชม.`;
    if (burn.resetsFirst) return `${rate} · รีเซ็ตก่อนหมด`;
    const hours = burn.etaMs / 3600000;
    const eta = hours >= 48 ? `${Math.round(hours / 24)} วัน` : hours >= 1 ? `${hours.toFixed(1)} ชม.` : `${Math.max(1, Math.round(hours * 60))} นาที`;
    return `${rate} · ใช้ได้อีกราว ${eta}`;
  }
  window.formatBurn = formatBurn;

  document.addEventListener('hud:redraw-tps', () => drawTpsGraph());

  function drawTpsGraph() {
    const canvas = el.tpsCanvas;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle cyber gridlines
    ctx.strokeStyle = 'rgba(134, 221, 158, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const gy = Math.round((h / 4) * i) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const points = state.tpsHistory || [];
    if (!points.length) { el.tpsAvg.textContent = el.tpsPeak.textContent = '—'; return; }

    const values = points.map((p) => Number(p.value || 0));
    const peak = Math.max(...values, 0);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    el.tpsPeak.textContent = peak.toFixed(1);
    el.tpsAvg.textContent = avg.toFixed(1);

    const highThreshold = Number(state.settings?.thresholds?.highTpsThreshold ?? 45);
    const maxY = Math.max(60, peak * 1.18, highThreshold * 1.25);

    // Threshold reference line
    const threshY = h - (highThreshold / maxY) * (h - 10) - 5;
    if (threshY > 4 && threshY < h - 4) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(239, 180, 89, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, threshY);
      ctx.lineTo(w, threshY);
      ctx.stroke();
      ctx.restore();
    }

    const maxSlots = 48;
    const stepX = w / (maxSlots - 1);
    const offset = maxSlots - values.length;

    const coords = values.map((val, idx) => ({
      x: (offset + idx) * stepX,
      y: h - (val / maxY) * (h - 12) - 5,
    }));
    state.tpsCoords = coords.map((c, idx) => ({ ...c, point: points[idx] }));

    // Gradient Area Fill
    const areaGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (state.mood === 'warning') {
      areaGrad.addColorStop(0, 'rgba(255, 46, 99, 0.36)');
      areaGrad.addColorStop(1, 'rgba(255, 46, 99, 0.01)');
    } else {
      areaGrad.addColorStop(0, 'rgba(134, 221, 158, 0.34)');
      areaGrad.addColorStop(0.6, 'rgba(239, 180, 89, 0.16)');
      areaGrad.addColorStop(1, 'rgba(239, 180, 89, 0.01)');
    }

    ctx.beginPath();
    ctx.moveTo(coords[0].x, h);
    for (let i = 0; i < coords.length; i++) {
      ctx.lineTo(coords[i].x, coords[i].y);
    }
    ctx.lineTo(coords[coords.length - 1].x, h);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Glowing Stroke Line
    const strokeGrad = ctx.createLinearGradient(0, 0, w, 0);
    if (state.mood === 'warning') {
      strokeGrad.addColorStop(0, '#f59e0b');
      strokeGrad.addColorStop(1, '#ff2e63');
    } else {
      strokeGrad.addColorStop(0, '#eab35f');
      strokeGrad.addColorStop(1, '#9ae6ac');
    }

    ctx.beginPath();
    for (let i = 0; i < coords.length; i++) {
      if (i === 0) ctx.moveTo(coords[i].x, coords[i].y);
      else ctx.lineTo(coords[i].x, coords[i].y);
    }
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Leading Pulse Dot
    const last = coords[coords.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = state.mood === 'warning' ? 'rgba(255, 46, 99, 0.35)' : 'rgba(134, 221, 158, 0.35)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(last.x, last.y, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  function renderTelemetry(payload) {
    if (!payload) return;
    const { snapshot, mood, moodMeta, tpsHistory, alert } = payload;

    state.snapshot = snapshot;
    state.mood = mood || 'happy';
    state.moodMeta = moodMeta || state.moodMeta;
    state.tpsHistory = Array.isArray(tpsHistory) ? tpsHistory : state.tpsHistory;
    if (payload.burn) state.burn = payload.burn;

    el.body.setAttribute('data-mood', state.mood);
    const badgeText = state.moodMeta.badge || state.mood.toUpperCase();
    el.moodBadge.textContent = badgeText;
    if (el.miniMoodBadge) el.miniMoodBadge.textContent = badgeText;
    el.moodLabel.textContent = state.moodMeta.label || 'ระบบพร้อมใช้งาน';
    renderMascotSprite(state.mood);

    if (!snapshot) return;

    // Source badge & LED
    const isLive = snapshot.source === 'live' && snapshot.connected;
    el.sourceBadge.className = 'source-pill no-drag ' + (isLive ? 'live' : '');
    el.sourceBadge.textContent = isLive ? 'LIVE' : 'ออฟไลน์';
    el.statusLed.classList.toggle('offline', !isLive);
    el.miniStatusLed.classList.toggle('offline', !isLive);
    if (!isLive) {
      el.endpointStatusText.textContent = 'รอเชื่อมต่อ';
    } else if (snapshot.telemetryMode === 'account-quota') {
      el.endpointStatusText.textContent =
        snapshot.quotaSource === 'agy-cli' ? 'Antigravity CLI' : 'Models & Usage';
    } else if (snapshot.telemetryMode === 'transcript-tokens') {
      el.endpointStatusText.textContent = `ใช้งานจริง ${snapshot.windowLabel || '5 ชม.'}`;
    } else {
      el.endpointStatusText.textContent = 'รับข้อมูลจริง';
    }
    el.sourceBadge.title = snapshot.error || snapshot.endpoint;
    // Hero KPIs
    el.tpsValue.textContent = snapshot.tps != null ? snapshot.tps.toFixed(1) : '—';
    el.countdownValue.textContent = formatCountdown(snapshot.resetAt);

    // Model Bars
    renderModelBars(snapshot.models);

    // Mini-mode summary
    const models = snapshot.models || [];
    const quotaModels = models.filter((m) => typeof m.remainingPercent === 'number');
    if (quotaModels.length > 0) {
      const criticalModel = quotaModels.reduce((min, cur) =>
        cur.remainingPercent < min.remainingPercent ? cur : min
      );
      el.miniModelName.textContent = criticalModel.shortName || 'QUOTA';
      el.miniQuotaPct.textContent = `เหลือ ${criticalModel.remainingPercent}%`;
      el.miniQuotaPct.className = `mini-quota-pct ${criticalModel.status || 'healthy'}`;
      el.miniQuotaBar.className = `power-fill ${criticalModel.status || 'healthy'}`;
      el.miniQuotaBar.style.width = `${Math.max(0, Math.min(100, criticalModel.remainingPercent))}%`;
    } else if (models.length > 0) {
      const primary = models[0];
      el.miniModelName.textContent = snapshot.windowLabel || '5 ชม.';
      el.miniQuotaPct.textContent = `${formatCompactTokens(snapshot.totalWindowTokens)} tok`;
      el.miniQuotaPct.className = 'mini-quota-pct';
      el.miniQuotaBar.className = 'power-fill healthy';
      el.miniQuotaBar.style.width = `${Math.max(0, Math.min(100, Number(primary.barPercent ?? 100)))}%`;
      el.miniQuotaPct.title = `${primary.name}: ${formatCompactTokens(primary.totalTokens)} tok (${primary.turnCount || 0} รอบ)`;
    } else {
      el.miniModelName.textContent = 'รอข้อมูล';
      el.miniQuotaPct.textContent = '—';
      el.miniQuotaPct.className = 'mini-quota-pct';
      el.miniQuotaBar.className = 'power-fill healthy';
      el.miniQuotaBar.style.width = '0%';
    }
    el.miniTps.textContent = snapshot.tps != null ? snapshot.tps.toFixed(1) : '—';
    el.miniCountdown.textContent = formatCountdown(snapshot.resetAt);

    if (!state.bubbleTimer) {
      el.miniBubbleText.textContent = state.moodMeta.label;
      el.miniBubbleText.title = state.moodMeta.label;
    }

    drawTpsGraph();

    if (alert && alert.text) {
      showSpeechBubble(alert.text, alert.durationMs || 6500);
    }
    document.dispatchEvent(new CustomEvent('hud:telemetry'));
  }

  // Smooth 1-second local countdown ticker between telemetry polls
  setInterval(() => {
    if (!state.snapshot) return;
    const text = formatCountdown(state.snapshot.resetAt);
    el.countdownValue.textContent = text;
    el.miniCountdown.textContent = text;
    document.querySelectorAll('.model-reset[data-reset-at]').forEach((node) => {
      const ts = Number(node.dataset.resetAt);
      if (ts > 0) node.textContent = formatModelReset(ts);
    });
  }, 1000);

  // ================= SETTINGS FORM LOGIC =================
  function populatePresets() {
    el.selEndpointPreset.innerHTML = '<option value="">-- เลือก Preset สำเร็จรูป --</option>';
    for (const p of state.presets.endpoints || []) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.label;
      el.selEndpointPreset.appendChild(opt);
    }

    el.selLlmPreset.replaceChildren();
    const groups = new Map();
    for (const p of state.presets.llms || []) {
      if (!groups.has(p.group)) {
        const group = document.createElement('optgroup');
        group.label = p.group === 'Cloud' ? 'Cloud เรือธง (ต้องมี API Key)' : 'Local / กำหนดเอง';
        groups.set(p.group, group);
        el.selLlmPreset.appendChild(group);
      }
      groups.get(p.group).appendChild(new Option(p.label, p.id));
    }

    const fonts = state.presets.fonts || { ui: {}, display: {} };
    el.selUiFont.replaceChildren(...Object.entries(fonts.ui).map(([id, f]) => new Option(f.label, id)));
    el.selDisplayFont.replaceChildren(...Object.entries(fonts.display).map(([id, f]) => new Option(f.label, id)));
    el.selTheme.replaceChildren(...Object.entries(state.presets.themes || {}).map(([id, t]) => new Option(t.label, id)));
    el.selHudSize.replaceChildren(...Object.entries(state.presets.scales || {}).map(([id, t]) => new Option(t.label, id)));
  }

  function currentLlmPreset() {
    return (state.presets.llms || []).find((p) => p.id === el.selLlmPreset.value);
  }

  function showLlmPresetDetails(preset) {
    el.chatModelList.replaceChildren(...(preset?.suggestions || []).map((id) => new Option(id, id)));
    el.inpChatApiKey.placeholder = preset?.needsKey ? 'ใส่ API Key ของผู้ให้บริการนี้' : 'เว้นว่างได้สำหรับ Ollama / LM Studio';
    el.llmProviderHint.textContent = !preset
      ? ''
      : preset.provider === 'anthropic'
        ? 'ใช้ Claude Messages API โดยตรง · เลือกรุ่นจากรายการหรือกดดึงรายชื่อโมเดล'
        : preset.group === 'Cloud'
          ? 'ใช้รูปแบบ OpenAI-compatible · ชื่อรุ่นเปลี่ยนบ่อย กดดึงรายชื่อโมเดลเพื่อดูรุ่นล่าสุดที่บัญชีใช้ได้'
          : 'เซิร์ฟเวอร์ในเครื่องหรือปลายทางที่รองรับ /chat/completions';
  }

  // หา preset จากค่าที่บันทึกไว้ (รองรับการตั้งค่ารุ่นเก่าที่ไม่มี chat.preset)
  function presetIdFromSettings(chat) {
    const llms = state.presets.llms || [];
    if (chat.preset && llms.some((p) => p.id === chat.preset)) return chat.preset;
    const base = String(chat.apiBaseUrl || '').replace(/\/+$/, '');
    return (llms.find((p) => p.apiBaseUrl && p.apiBaseUrl === base) || llms.find((p) => p.id === 'custom'))?.id || '';
  }

  function renderSpritePickers() {
    const moods = [
      { id: 'happy', label: 'HAPPY (>50%)' },
      { id: 'thinking', label: 'THINKING (High TPS)' },
      { id: 'warning', label: 'WARNING (<20%)' },
      { id: 'sleepy', label: 'SLEEPY (Idle >10m)' },
    ];
    el.spritePickers.innerHTML = '';
    const custom = state.settings?.mascot?.customSprites || {};

    for (const m of moods) {
      const row = document.createElement('div');
      row.className = 'sprite-row';

      const left = document.createElement('div');
      left.className = 'sprite-row-left';

      const thumb = document.createElement('img');
      thumb.className = 'sprite-thumb';
      thumb.src = state.mascotUrls[m.id] || '';
      thumb.alt = m.id;

      const meta = document.createElement('div');
      meta.className = 'sprite-meta';

      const name = document.createElement('span');
      name.className = 'sprite-mood-name';
      name.textContent = m.label;

      const hint = document.createElement('span');
      hint.className = 'sprite-file-hint';
      const customPath = custom[m.id];
      hint.textContent = customPath ? customPath.split(/[\\/]/).pop() : 'Built-in Cyber-Mascot PNG';

      meta.append(name, hint);
      left.append(thumb, meta);

      const btns = document.createElement('div');
      btns.className = 'sprite-btns';

      const pickBtn = document.createElement('button');
      pickBtn.type = 'button';
      pickBtn.className = 'secondary-btn sm';
      if (icons) {
        pickBtn.append(icons.createIconSpan('line-md:image-twotone'), document.createTextNode('เลือก PNG'));
      } else {
        pickBtn.textContent = 'เลือก PNG';
      }
      pickBtn.addEventListener('click', async () => {
        const res = await api.pickSpriteFile(m.id);
        if (res && res.ok) {
          state.settings = res.settings;
          state.mascotUrls = res.mascotUrls;
          renderSpritePickers();
          renderMascotSprite(state.mood);
        }
      });

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'ghost-btn sm';
      if (icons) {
        resetBtn.append(icons.createIconSpan('line-md:rotate-270'), document.createTextNode('รีเซ็ต'));
      } else {
        resetBtn.textContent = 'รีเซ็ต';
      }
      resetBtn.addEventListener('click', async () => {
        const res = await api.clearCustomSprite(m.id);
        if (res && res.ok) {
          state.settings = res.settings;
          state.mascotUrls = res.mascotUrls;
          renderSpritePickers();
          renderMascotSprite(state.mood);
        }
      });

      btns.append(pickBtn, resetBtn);
      row.append(left, btns);
      el.spritePickers.appendChild(row);
    }
  }

  function hydrateSettingsForm() {
    const s = state.settings;
    if (!s) return;

    el.inpEndpointUrl.value = s.usage.endpointUrl || '';
    el.selHttpMethod.value = s.usage.httpMethod || 'GET';
    el.inpPollMs.value = s.usage.pollIntervalMs || 2000;
    el.inpHeaderName.value = s.usage.customHeaderName || '';
    el.inpHeaderValue.value = s.usage.customHeaderValue || '';
    el.inpRequestBody.value = s.usage.requestBody || '';
    el.chkSelfSigned.checked = Boolean(s.usage.allowSelfSignedLocalhost);
    el.testEndpointResult.textContent = '';
    el.testEndpointResult.className = 'test-result';

    el.selLlmPreset.value = presetIdFromSettings(s.chat);
    showLlmPresetDetails(currentLlmPreset());
    el.inpChatBaseUrl.value = s.chat.apiBaseUrl || '';
    el.inpChatModel.value = s.chat.model || '';
    el.inpChatApiKey.value = s.chat.apiKey || '';
    el.inpChatMaxTokens.value = s.chat.maxTokens || 800;
    el.inpChatTimeout.value = s.chat.timeoutSec || 60;
    el.modelFetchResult.textContent = '';
    el.selUiFont.value = s.ui?.font || 'anuphan';
    el.selDisplayFont.value = s.ui?.displayFont || 'cinzel';
    el.chkOfflineFallback.checked = s.chat.offlineFallback !== false;
    el.inpSystemPrompt.value = s.chat.systemPrompt || '';

    const opPct = Math.round((s.window.opacity ?? 0.96) * 100);
    el.rngOpacity.value = opPct;
    el.opacityValLabel.textContent = `${opPct}%`;
    el.chkAlwaysOnTop.checked = Boolean(s.window.alwaysOnTop);
    el.chkSkipTaskbar.checked = Boolean(s.window.skipTaskbar);
    el.chkAlertsEnabled.checked = s.thresholds.alertsEnabled !== false;
    el.inpWarnPct.value = s.thresholds.warningQuotaPercent ?? 20;
    el.selTheme.value = s.ui?.theme || 'forest';
    el.selHudSize.value = s.window.size || 'standard';
    el.chkDimIdle.checked = s.window.dimIdle !== false;
    const idlePct = Math.round((s.window.idleOpacity ?? 0.5) * 100);
    el.rngIdleOpacity.value = idlePct;
    el.idleOpacityLabel.textContent = `${idlePct}%`;
    const notify = s.notify || {};
    el.inpCriticalPct.value = notify.criticalPercent ?? 5;
    el.chkNotifyDesktop.checked = notify.desktop !== false;
    el.chkNotifyReset.checked = notify.onReset !== false;
    el.chkNotifySound.checked = notify.sound !== false;
    el.chkNotifySpeak.checked = Boolean(notify.speak);
    el.testNotifyResult.textContent = '';
    el.inpHighTps.value = s.thresholds.highTpsThreshold ?? 45;
    el.inpSleepyMin.value = s.thresholds.sleepyIdleMinutes ?? 10;

    renderSpritePickers();
  }

  function openSettings() {
    hydrateSettingsForm();
    el.settingsModal.classList.remove('hidden');
  }

  function closeSettings() {
    el.settingsModal.classList.add('hidden');
    applyFonts(state.settings?.ui?.font, state.settings?.ui?.displayFont); // ยกเลิกพรีวิวที่ยังไม่บันทึก
    applyTheme(state.settings?.ui?.theme);
  }

  async function saveSettingsFromForm() {
    const preset = currentLlmPreset();
    const partial = {
      ui: {
        font: el.selUiFont.value,
        displayFont: el.selDisplayFont.value,
        theme: el.selTheme.value,
      },
      window: {
        alwaysOnTop: el.chkAlwaysOnTop.checked,
        skipTaskbar: el.chkSkipTaskbar.checked,
        opacity: Number(el.rngOpacity.value) / 100,
        size: el.selHudSize.value,
        dimIdle: el.chkDimIdle.checked,
        idleOpacity: Number(el.rngIdleOpacity.value) / 100,
      },
      notify: {
        desktop: el.chkNotifyDesktop.checked,
        criticalPercent: Math.max(1, Math.min(30, Number(el.inpCriticalPct.value) || 5)),
        onReset: el.chkNotifyReset.checked,
        sound: el.chkNotifySound.checked,
        speak: el.chkNotifySpeak.checked,
      },
      usage: {
        endpointUrl: el.inpEndpointUrl.value.trim(),
        httpMethod: el.selHttpMethod.value,
        pollIntervalMs: Math.max(800, Number(el.inpPollMs.value) || 2000),
        customHeaderName: el.inpHeaderName.value.trim(),
        customHeaderValue: el.inpHeaderValue.value.trim(),
        requestBody: el.inpRequestBody.value.trim(),
        allowSelfSignedLocalhost: el.chkSelfSigned.checked,
      },
      thresholds: {
        warningQuotaPercent: Math.max(5, Math.min(50, Number(el.inpWarnPct.value) || 20)),
        highTpsThreshold: Math.max(10, Number(el.inpHighTps.value) || 45),
        sleepyIdleMinutes: Math.max(1, Number(el.inpSleepyMin.value) || 10),
        alertsEnabled: el.chkAlertsEnabled.checked,
      },
      chat: {
        apiBaseUrl: el.inpChatBaseUrl.value.trim() || 'http://127.0.0.1:11434/v1',
        model: el.inpChatModel.value.trim() || 'qwen2.5-coder:7b',
        apiKey: el.inpChatApiKey.value.trim(),
        preset: preset?.id || 'custom',
        provider: preset?.provider || (/api\.anthropic\.com/i.test(el.inpChatBaseUrl.value) ? 'anthropic' : 'openai'),
        maxTokens: Math.max(64, Math.min(8192, Number(el.inpChatMaxTokens.value) || 800)),
        timeoutSec: Math.max(10, Math.min(300, Number(el.inpChatTimeout.value) || 60)),
        offlineFallback: el.chkOfflineFallback.checked,
        systemPrompt: el.inpSystemPrompt.value.trim(),
      },
    };

    const res = await api.updateSettings(partial);
    state.settings = res.settings;
    state.mascotUrls = res.mascotUrls;
    applyThemeAndWindowUI(state.settings);
    closeSettings();
    showSpeechBubble('บันทึกการตั้งค่าเรียบร้อย! ระบบ HUD ซิงค์ใหม่แล้ว ', 4000);
  }

  // ================= CHAT SUBMISSION =================
  async function handleSendChat(rawText) {
    const message = String(rawText || '').trim();
    if (!message || state.sendingChat) return;

    state.sendingChat = true;
    el.btnSendChat.disabled = true;
    el.chatInput.value = '';

    appendChatMessage('user', message);
    el.btnClearChat.disabled = true;
    document.body.classList.add('aura-thinking');
    const typingEl = appendChatMessage('bot', 'ออร่ากำลังคิดค่ะ', 'typing');

    try {
      const res = await api.sendChat(message);
      typingEl.remove();
      if (res && res.ok) {
        if (res.warning) {
          appendChatMessage('bot', `เรียก AI ไม่สำเร็จ จึงตอบจากข้อมูลในเครื่องแทน · ${res.warning}`, 'note');
        }
        showAuraReply(res.reply, res.provider, res.model);
      } else {
        appendChatMessage('bot', `เชื่อมต่อ LLM ไม่สำเร็จ: ${res?.error || 'Unknown error'}`);
      }
    } catch (err) {
      typingEl.remove();
      appendChatMessage('bot', `เกิดข้อผิดพลาด: ${err.message}`);
    } finally {
      state.sendingChat = false;
      document.body.classList.remove('aura-thinking');
      el.btnSendChat.disabled = false;
      el.btnClearChat.disabled = false;
      el.chatInput.focus();
    }
  }

  // ================= EVENT BINDINGS =================
  function bindEvents() {
    el.btnPin.addEventListener('click', async () => {
      const next = !state.settings?.window?.alwaysOnTop;
      await api.setAlwaysOnTop(next);
      state.settings.window.alwaysOnTop = next;
      applyThemeAndWindowUI(state.settings);
    });

    el.btnMiniPin.addEventListener('click', async () => {
      const next = !state.settings?.window?.alwaysOnTop;
      await api.setAlwaysOnTop(next);
      state.settings.window.alwaysOnTop = next;
      applyThemeAndWindowUI(state.settings);
    });

    el.btnMiniMode.addEventListener('click', async () => {
      syncMiniModeClass(true);
      const active = await api.setWindowMode(true);
      syncMiniModeClass(active);
    });
    el.btnExpandMode.addEventListener('click', async () => {
      const active = await api.setWindowMode(false);
      syncMiniModeClass(active);
      if (!active) requestAnimationFrame(() => drawTpsGraph());
    });
    el.btnSettings.addEventListener('click', openSettings);
    el.sourceBadge.addEventListener('click', openSettings);
    el.btnCloseSettings.addEventListener('click', closeSettings);
    el.btnHide.addEventListener('click', () => api.minimizeWindow());
    el.btnClose.addEventListener('click', () => api.closeWindow());
    el.btnRefresh.addEventListener('click', () => api.refreshUsageNow());
    el.btnMiniRefresh?.addEventListener('click', () => api.refreshUsageNow());

    el.speechBubble.addEventListener('click', hideSpeechBubble);

    el.mascotBtn.addEventListener('click', async () => {
      greetMascot(el.mascotBtn);
      if (!reducedMotion.matches) {
        const spark = document.createElement('span');
        spark.className = 'mascot-spark field-icon';
        if (icons) {
          icons.setIcon(spark, 'line-md:star-pulsating-twotone-loop');
        } else {
          spark.setAttribute('aria-hidden', 'true');
        }
        el.mascotBtn.appendChild(spark);
        spark.addEventListener('animationend', () => spark.remove(), { once: true });
      }
      const bubble = await api.pokeMascot();
      if (bubble && bubble.text) showSpeechBubble(bubble.text, bubble.durationMs);
    });

    el.miniMascotBtn.addEventListener('click', async () => {
      greetMascot(el.miniMascotBtn);
      const bubble = await api.pokeMascot();
      if (bubble && bubble.text) showSpeechBubble(bubble.text, bubble.durationMs);
    });

    el.miniMascotBtn.addEventListener('dblclick', async () => {
      const active = await api.setWindowMode(false);
      syncMiniModeClass(active);
      if (!active) requestAnimationFrame(() => drawTpsGraph());
    });

    // Chat
    speakButton.addEventListener('click', speakAuraReply);
    el.chatForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      handleSendChat(el.chatInput.value);
    });

    document.querySelectorAll('.prompt-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        handleSendChat(chip.dataset.prompt);
      });
    });

    el.btnClearChat.addEventListener('click', async () => {
      await api.clearChat();
      stopAuraSpeech();
      el.chatMessages.innerHTML = '';
      showAuraReply('เริ่มบทสนทนาใหม่แล้วค่ะ มีอะไรให้ออร่าช่วยไหมคะ ');
    });

    // Settings Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const target = document.getElementById(btn.dataset.tab);
        if (target) target.classList.add('active');
      });
    });

    el.selEndpointPreset.addEventListener('change', () => {
      const preset = (state.presets.endpoints || []).find((p) => p.id === el.selEndpointPreset.value);
      if (!preset) return;
      el.inpEndpointUrl.value = preset.endpointUrl;
      el.selHttpMethod.value = preset.httpMethod;
      el.inpRequestBody.value = preset.requestBody || '';
      el.inpHeaderName.value = preset.customHeaderName || '';
      if (preset.customHeaderValue) el.inpHeaderValue.value = preset.customHeaderValue;
    });

    el.selLlmPreset.addEventListener('change', () => {
      const preset = currentLlmPreset();
      showLlmPresetDetails(preset);
      if (!preset || preset.id === 'custom') return;
      el.inpChatBaseUrl.value = preset.apiBaseUrl;
      el.inpChatModel.value = preset.model;
      el.modelFetchResult.textContent = '';
    });

    el.btnFetchModels.addEventListener('click', async () => {
      const preset = currentLlmPreset();
      el.btnFetchModels.disabled = true;
      el.modelFetchResult.textContent = 'กำลังดึงรายชื่อโมเดล…';
      try {
        const res = await api.listModels({
          apiBaseUrl: el.inpChatBaseUrl.value.trim(),
          apiKey: el.inpChatApiKey.value.trim(),
          provider: preset?.provider,
        });
        if (!res.ok) {
          el.modelFetchResult.textContent = `ดึงรายชื่อไม่ได้: ${res.error}`;
          return;
        }
        el.chatModelList.replaceChildren(...res.models.map((id) => new Option(id, id)));
        el.modelFetchResult.textContent = res.models.length
          ? `พบ ${res.models.length} โมเดล · คลิกช่อง Model เพื่อเลือก`
          : 'ปลายทางไม่ส่งรายชื่อโมเดลกลับมา';
        const current = el.inpChatModel.value.trim();
        if (res.models.length && !res.models.includes(current)) {
          if (res.models.includes(preset?.model)) {
            el.inpChatModel.value = preset.model;
            el.modelFetchResult.textContent += ` · เปลี่ยนเป็น ${preset.model} เพราะบัญชีนี้ไม่มี ${current || 'โมเดลที่ตั้งไว้'}`;
          } else {
            el.modelFetchResult.textContent += ` · บัญชีนี้ไม่มี ${current || 'โมเดลที่ตั้งไว้'} โปรดเลือกจากรายการ`;
          }
        }
      } finally {
        el.btnFetchModels.disabled = false;
      }
    });

    // ส่งข้อความสั้นหนึ่งครั้งด้วยค่าในฟอร์ม เพื่อบอกได้ทันทีว่า Key/โมเดลใช้ได้หรือไม่
    el.btnTestChat.addEventListener('click', async () => {
      const preset = currentLlmPreset();
      el.btnTestChat.disabled = true;
      el.modelFetchResult.textContent = 'กำลังทดสอบการเชื่อมต่อ…';
      try {
        const res = await api.testChat({
          apiBaseUrl: el.inpChatBaseUrl.value.trim(),
          apiKey: el.inpChatApiKey.value.trim(),
          model: el.inpChatModel.value.trim(),
          provider: preset?.provider,
          timeoutSec: Number(el.inpChatTimeout.value) || 60,
        });
        el.modelFetchResult.textContent = res && res.ok && res.provider === 'llm'
          ? `เชื่อมต่อสำเร็จ · ${res.model || el.inpChatModel.value.trim()} · ${(res.ms / 1000).toFixed(1)} วินาที`
          : `เชื่อมต่อไม่สำเร็จ: ${res?.error || res?.warning || 'ไม่ทราบสาเหตุ'}`;
      } catch (err) {
        el.modelFetchResult.textContent = `เชื่อมต่อไม่สำเร็จ: ${err.message}`;
      } finally {
        el.btnTestChat.disabled = false;
      }
    });

    el.selTheme.addEventListener('change', () => applyTheme(el.selTheme.value));
    el.rngIdleOpacity.addEventListener('input', () => {
      el.idleOpacityLabel.textContent = `${el.rngIdleOpacity.value}%`;
    });
    el.btnTestNotify.addEventListener('click', async () => {
      const res = await api.testNotification();
      el.testNotifyResult.textContent = res?.ok ? 'ส่งแจ้งเตือนแล้ว ดูมุมขวาล่างของจอ' : 'Windows ปิดการแจ้งเตือนของแอปนี้อยู่';
    });

    const previewFonts = () => applyFonts(el.selUiFont.value, el.selDisplayFont.value);
    el.selUiFont.addEventListener('change', previewFonts);
    el.selDisplayFont.addEventListener('change', previewFonts);

    el.rngOpacity.addEventListener('input', () => {
      el.opacityValLabel.textContent = `${el.rngOpacity.value}%`;
    });

    function setTestResult(statusClass, iconName, text) {
      el.testEndpointResult.className = `test-result ${statusClass}`.trim();
      el.testEndpointResult.textContent = '';
      if (icons && iconName) {
        el.testEndpointResult.append(icons.createIconSpan(iconName));
      }
      el.testEndpointResult.append(document.createTextNode(stripEmojis(text)));
    }

    el.btnTestEndpoint.addEventListener('click', async () => {
      setTestResult('', 'line-md:loading-twotone-loop', 'กำลังเชื่อมต่อ...');
      const result = await api.testEndpoint({
        endpointUrl: el.inpEndpointUrl.value.trim(),
        httpMethod: el.selHttpMethod.value,
        requestBody: el.inpRequestBody.value.trim(),
        customHeaderName: el.inpHeaderName.value.trim(),
        customHeaderValue: el.inpHeaderValue.value.trim(),
        allowSelfSignedLocalhost: el.chkSelfSigned.checked,
      });
      if (result && result.ok) {
        const detail =
          typeof result.lowestQuotaPercent === 'number'
            ? `ต่ำสุด ${Math.round(result.lowestQuotaPercent)}%`
            : `รวม ${formatCompactTokens(result.totalWindowTokens)} tok`;
        setTestResult(
          'ok',
          'line-md:confirm-circle-twotone',
          `สำเร็จ! พบ ${result.modelCount} โมเดล • ${result.tps ?? '—'} TPS • ${detail}`
        );
      } else {
        setTestResult(
          'err',
          'line-md:alert-circle-twotone',
          `ไม่สำเร็จ: ${result?.error || 'Connection failed'}`
        );
      }
    });

    el.btnSaveSettings.addEventListener('click', saveSettingsFromForm);

    el.btnResetSettings.addEventListener('click', async () => {
      const res = await api.resetSettings();
      state.settings = res.settings;
      state.mascotUrls = res.mascotUrls;
      applyThemeAndWindowUI(state.settings);
      hydrateSettingsForm();
      showSpeechBubble('คืนค่าเริ่มต้นทั้งหมดเรียบร้อยแล้วจ้า! ', 4000);
    });

    // IPC subscriptions
    api.onUsageUpdate((payload) => renderTelemetry(payload));
    api.onSettingsChanged((settings) => {
      state.settings = settings;
      applyThemeAndWindowUI(settings);
    });
    api.onModeChanged((miniMode) => {
      const isMini = syncMiniModeClass(miniMode);
      if (!isMini) {
        requestAnimationFrame(() => drawTpsGraph());
      }
    });
    api.onOpenSettings(() => openSettings());

    window.addEventListener('resize', () => {
      const viewportMini = window.innerHeight <= 220; // Mini สูง 128px (Compact HUD กว้าง 344px แต่สูงกว่ามาก)
      syncMiniModeClass(viewportMini);
      if (!state.miniMode) drawTpsGraph();
    });
  }

  // ================= BOOTSTRAP =================
  async function init() {
    icons?.hydrateIcons();
    bindEvents();
    const initial = await api.getInitialState();
    state.settings = initial.settings;
    state.mascotUrls = initial.mascotUrls || {};
    state.presets = initial.presets || { endpoints: [], llms: [] };

    populatePresets();
    applyThemeAndWindowUI(state.settings);
    renderMascotSprite('happy');

    showAuraReply('สวัสดีค่ะ ออร่าเอง  วันนี้อยากให้ออร่าเช็กโควตา หรือเล่ามุกให้ฟังดีคะ?');

    if (initial.telemetry) {
      renderTelemetry(initial.telemetry);
    }
  }

  init().catch((err) => {
    console.error('[Renderer] Init error:', err);
  });
})();

document.querySelector('.journal-nav').addEventListener('click', event => {
  const selected = event.target.closest('button[data-page]');
  if (!selected) return;
  document.body.dataset.page = selected.dataset.page;
  for (const tab of selected.parentElement.querySelectorAll('button')) {
    tab.setAttribute('aria-pressed', String(tab === selected));
  }
  if (selected.dataset.page === 'chat') document.getElementById('chatInput').focus();
});
