'use strict';
// Hunter x Pet: Desktop Nen Companion — ทำงานเป็นส่วนหนึ่งของ AURA-Hunter (src/main/main.js เรียก startPet)
const { app, BrowserWindow, ipcMain, screen, nativeImage, globalShortcut, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const readline = require('node:readline');
const { SIZE, skins, nen, cheers, pick, poses, modes, modePose, fonts, nextMode, stars, clamp, track } = require('./core');

let pet, timer, probe, file, state, world, foreground, drag;
// hooks จากแอปหลัก: onChange (สร้างเมนู tray ใหม่), showMonitor(bool), openPanel() เปิดแท็บ Hunter x Pet,
// panel() คืน webContents ของหน้าต่างหลัก (แท็บ Hunter x Pet อยู่ในหน้าต่างนั้น)
let hooks = { onChange() {}, showMonitor() {}, openPanel() {}, panel: () => null };
// โหมดแอป: แสดงทั้ง Monitor และ Pet, เฉพาะ Pet หรือเฉพาะ Monitor
const views = { both: 'Monitor + Pet', pet: 'Pet อย่างเดียว', monitor: 'Monitor อย่างเดียว' };
let ignores = true;
let quitting = false;
// หยุดลูปแอนิเมชันและตัวช่วย PowerShell ก่อนหน้าต่างถูกทำลาย ทุกเส้นทางการปิดต้องผ่านที่นี่
function shutdown() {
  quitting = true;
  clearInterval(timer);
  timer = null;
  probe?.kill();
  probe = null;
  globalShortcut.unregisterAll();
}
function exit(code) {
  shutdown();
  app.exit(code);
}
const alive = win => Boolean(win && !win.isDestroyed());
let lastBreak = Date.now();
let lastCheer = Date.now();
let brief = '';
let briefUntil = 0;
let minutes = 0;
const defaults = { xp: 0, chats: 0, minutes: 0, nen: 0, skin: 'aura', roam: true, mode: 'roam',
  reminder: 20, cheer: 45, font: 'anuphan', divined: false, view: 'both', custom: null, taskbar: true };
function save() {
  fs.writeFileSync(file + '.tmp', JSON.stringify(state));
  fs.renameSync(file + '.tmp', file);
}
function publicState() {
  const { secret, url, model, ...visible } = state; // ค่า API ของรุ่นแยกเดิมไม่ใช้แล้ว แชทใช้ "คุยกับออร่า"
  return { ...visible, stars: stars(state.xp), skins, nen, nenIndex: state.nen, poses, views,
    modes, fonts, fontFamily: (fonts[state.font] || fonts.anuphan)[1] };
}
function panelSend(channel, data) {
  const panel = hooks.panel();
  if (panel && !panel.isDestroyed()) panel.send(channel, data);
}
function publish() { panelSend('hunter:stats', publicState()); }
function windowOptions(extra) {
  return { frame: false, alwaysOnTop: true, autoHideMenuBar: true, show: false, icon: hooks.icon,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true,
      contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }, ...extra };
}
// ---------- กล่องแชทลอยเหนือมาสคอต (แบบ GPT pet) ----------
let chatWin = null;
let chatHeight = 120;
let chatPending = false;
let tapTimer = null;
let uiFont = ''; // ฟอนต์จาก Settings ของแอปหลัก (ใช้กับกล่องข้อความมาสคอตและกล่องแชท)
const CHAT_W = 320;
const chatting = () => alive(chatWin) && chatWin.isVisible();
function personaPrompt() {
  const [name,,,persona] = skins[state.skin] || skins.aura;
  return 'คุณคือ ' + name + ' นักล่า (Hunter) ตัวละครออริจินัลจากโลกแฟนตาซีที่ใช้พลังเน็น ' +
    'เป็นมาสคอตที่เดินอยู่บนเดสก์ท็อปและเป็นคู่หูของผู้ใช้ ' + persona +
    ' พูดเป็นกันเองแบบเพื่อนร่วมทีมล่า ใช้ศัพท์โลกนักล่าได้บ้างเมื่อเข้ากับบริบท เช่น ภารกิจ ออร่า เท็น เร็น ' +
    'ตอบตามภาษาของผู้ใช้ สั้นกระชับไม่เกินสี่ประโยคเพราะแสดงในกล่องข้อความเล็ก เว้นแต่ผู้ใช้ขอรายละเอียด ' +
    'ช่วยคิดงาน เตือนพักเมื่อเหมาะสม และให้กำลังใจ ห้ามใช้อิโมจิ ผู้ใช้ทดสอบแล้วได้' + nen[state.nen][0];
}
function chatBounds() {
  const area = screen.getDisplayNearestPoint({ x: Math.round(world.x + SIZE / 2), y: Math.round(world.y) }).workArea;
  const x = clamp(Math.round(world.x + SIZE / 2 - CHAT_W / 2), area.x, area.x + area.width - CHAT_W);
  let y = Math.round(world.y - chatHeight + 22); // ภาพมาสคอตมีขอบใสด้านบน ให้กล่องซ้อนเล็กน้อย
  if (y < area.y) y = Math.round(world.y + SIZE - 8); // ชิดขอบบนจอ: แสดงใต้มาสคอตแทน
  return { x, y: clamp(y, area.y, area.y + area.height - chatHeight), width: CHAT_W, height: chatHeight };
}
function placeChat() {
  if (!chatting()) return;
  const next = chatBounds();
  const current = chatWin.getBounds();
  if (current.x !== next.x || current.y !== next.y || current.height !== next.height) chatWin.setBounds(next);
}
function chatInfo() {
  const [name, coat, trim] = skins[state.skin] || ['สกินของฉัน', '#5b3b8c', '#e9c46a'];
  return { name, coat, trim, font: uiFont || (fonts[state.font] || fonts.anuphan)[1], pending: chatPending };
}
async function openChat() {
  if (!alive(pet)) return;
  clearTimeout(chatReleaseTimer);
  if (!alive(chatWin)) {
    chatWin = new BrowserWindow(windowOptions({ width: CHAT_W, height: chatHeight, transparent: true,
      resizable: false, skipTaskbar: true, hasShadow: false, minimizable: false, maximizable: false }));
    chatWin.setAlwaysOnTop(true, 'screen-saver');
    chatWin.on('closed', () => { chatWin = null; });
    await chatWin.loadFile(path.join(__dirname, 'chat.html'));
  }
  chatWin.setBounds(chatBounds());
  chatWin.show();
  chatWin.focus();
  chatWin.webContents.send('hunter:chat-open', chatInfo());
  if (!['jump', 'fall', 'climb', 'dragged'].includes(world.pose)) play('greet', 900);
  hooks.onChange();
}
let chatReleaseTimer = null;
function closeChat() {
  if (chatting()) chatWin.hide();
  // ปิดไว้นานเกิน 1 นาที: คืนหน่วยความจำของหน้าต่างแชท (ประวัติคุยยังเก็บไว้ใน main)
  clearTimeout(chatReleaseTimer);
  chatReleaseTimer = setTimeout(() => {
    if (alive(chatWin) && !chatWin.isVisible() && !chatPending) chatWin.destroy();
  }, 60000);
  hooks.onChange();
}
function toggleChat() { if (chatting()) closeChat(); else openChat().catch(error => console.error(error)); }
async function chatCommand(name, data) {
  switch (name) {
    case 'info': return chatInfo();
    case 'close': closeChat(); return null;
    case 'clear': hooks.clearPetChat?.(); return null;
    case 'size':
      chatHeight = clamp(Math.round(Number(data) || 120), 80, 420);
      placeChat();
      return null;
    case 'send': {
      const text = String(data || '').trim().slice(0, 1000);
      if (!text || chatPending) return null;
      chatPending = true;
      play('idle', 800);
      try {
        const result = await hooks.chat(text, personaPrompt());
        if (result?.ok) {
          addChatExp();
          play('greet', 1300);
        }
        return result;
      } finally { chatPending = false; }
    }
    default: return null;
  }
}
function setFont(family) {
  uiFont = family || '';
  if (chatting()) chatWin.webContents.send('hunter:chat-open', chatInfo());
}
// เปิดแท็บ Hunter x Pet ในหน้าต่างหลักของ AURA-Hunter
function openHud() { hooks.openPanel(); }
function notify(message) {
  brief = message;
  briefUntil = Date.now() + 4700;
  panelSend('hunter:reminder', message);
}
function play(pose, duration) {
  Object.assign(world, { pose, until: Date.now() + duration });
}
function setMode(mode) {
  if (!Object.hasOwn(modes, mode)) return;
  state.mode = mode;
  state.roam = mode === 'roam';
  if (!drag && !['jump','fall','climb'].includes(world.pose)) play(modePose[mode] || 'idle', 0);
  save();
  publish();
  hooks.onChange();
}
function cycleMode() { setMode(nextMode(state.mode)); }
function showPet(visible) {
  if (!alive(pet)) return;
  drag = null;
  if (visible && !pet.isVisible()) { play('idle', 300); pet.showInactive(); }
  if (!visible && pet.isVisible()) pet.hide();
}
function setView(view) {
  if (!Object.hasOwn(views, view)) return;
  state.view = view;
  showPet(view !== 'monitor');
  hooks.showMonitor(view !== 'pet');
  save();
  publish();
  hooks.onChange();
}
// รายการเมนูของ Pet ที่แอปหลักนำไปใส่ใน System Tray
function menuItems() {
  if (!state) return [];
  return [
    { label: 'คุยกับมาสคอต (Ctrl+Shift+Space)', click: () => openChat().catch(error => console.error(error)) },
    { label: 'เปิดแท็บ Hunter x Pet (Ctrl+Shift+H)', click: openHud },
    { label: 'โหมดแอป', submenu: Object.entries(views).map(([id, label]) => ({
      label, type: 'radio', checked: state.view === id, click: () => setView(id) })) },
    { label: 'โหมดมาสคอต', submenu: Object.entries(modes).map(([id, label]) => ({
      label, type: 'radio', checked: state.mode === id, click: () => setMode(id) })) },
    { label: alive(pet) && pet.isVisible() ? 'ซ่อนมาสคอต' : 'แสดงมาสคอต', click: () => {
      showPet(!pet.isVisible());
      hooks.onChange();
    } }
  ];
}
// โหมดตามเมาส์: เดินหรือวิ่งตามแนวพื้นไปยังตำแหน่งเคอร์เซอร์
function steer(bounds, now) {
  if (now < world.until && !['walk','run','idle'].includes(world.pose)) return;
  const target = clamp(screen.getCursorScreenPoint().x - SIZE / 2, bounds.left, bounds.right);
  const gap = target - world.x;
  if (Math.abs(gap) < 18) {
    if (world.pose !== 'idle') play('idle', 300);
    return;
  }
  world.dir = Math.sign(gap);
  play(Math.abs(gap) > 260 ? 'run' : 'walk', 300);
}
function clickThrough(value) {
  if (value === ignores) return;
  ignores = value;
  pet.setIgnoreMouseEvents(value, { forward: true });
}
function getTrack() {
  return track(screen.getDisplayNearestPoint({ x: Math.round(world.x + SIZE / 2),
    y: Math.round(world.y + SIZE / 2) }), state.taskbar !== false);
}
function windowLedge(bounds, now) {
  if (!foreground || now - foreground.time > 1200) return null;
  const { left, right, top, bottom } = foreground;
  const x = Math.abs(world.x + SIZE / 2 - left) < Math.abs(world.x + SIZE / 2 - right)
    ? left - 103 : right - 41;
  const y = clamp(world.y, top - 55, Math.max(top - 55, bottom - 95));
  if (right - left < 120 || x < bounds.left || x > bounds.right ||
      y < bounds.top || y > bounds.floor - 12 || Math.abs(world.x - x) > 200 ||
      Math.abs(world.y - y) > 210) return null;
  return { x, y };
}
function choose(bounds, now) {
  const roll = Math.random();
  if (roll < .13) return play('sit', 1700);
  if (roll < .22) return play('sleep', 4100);
  if (roll < .32) return play('idle', 1100);
  if (roll < .48) {
    world.vy = -365;
    return play('jump', 1200);
  }
  play(roll < .69 ? 'run' : 'walk', 2100 + Math.random() * 3400);
}
function move(dt, now) {
  if (drag) return;
  const bounds = getTrack();
  world.x = clamp(world.x, bounds.left, bounds.right);
  if (world.pose === 'climb') {
    const ledge = windowLedge(bounds, now);
    if (ledge && now < world.until && state.roam) {
      world.x = ledge.x;
      world.y = ledge.y;
      return;
    }
    play('fall', 2000);
  }
  if (world.pose === 'jump' || world.pose === 'fall') {
    world.vy += 900 * dt;
    world.y += world.vy * dt;
    world.x = clamp(world.x + world.dir * 75 * dt, bounds.left, bounds.right);
    if (world.y <= bounds.top) {
      world.y = bounds.top;
      world.vy = Math.max(0, world.vy);
    }
    if (state.roam && world.vy >= 0 && Math.random() < dt * 2) {
      const ledge = windowLedge(bounds, now);
      if (ledge) {
        world.vy = 0;
        return play('climb', 2300);
      }
    }
    if (world.y >= bounds.floor) {
      world.y = bounds.floor;
      world.vy = 0;
      play('idle', 330);
    } else if (world.vy >= 0) world.pose = 'fall';
    return;
  }
  world.y = bounds.floor;
  if (chatting()) { // คุยอยู่: ยืนรอข้างกล่องแชท ไม่เดินหนี
    if (now >= world.until || ['walk', 'run'].includes(world.pose)) play('idle', 600);
    return;
  }
  if (state.mode === 'follow') steer(bounds, now);
  else if (!state.roam && ['walk','run'].includes(world.pose)) play('idle', 300);
  if (now >= world.until) {
    if (state.roam) choose(bounds, now);
    else if (state.mode !== 'follow') play(modePose[state.mode] || 'idle', 500);
  }
  if (world.pose === 'walk' || world.pose === 'run') {
    world.x += world.dir * dt * (world.pose === 'walk' ? 52 : 162);
    if (world.x <= bounds.left || world.x >= bounds.right) {
      world.x = clamp(world.x, bounds.left, bounds.right);
      world.dir *= -1;
    }
  }
}
let lastTick = Date.now();
let tickFailed = false;
// ห่อ tick ไว้ เพื่อให้ข้อผิดพลาดที่ไม่คาดคิดถูกบันทึกครั้งเดียว ไม่เด้งกล่อง error ทุก 32 ms
function safeTick() {
  try { tick(); }
  catch (error) {
    if (!tickFailed) console.error(error);
    tickFailed = true;
  }
}
// Taskbar ของ Windows ดันตัวเองขึ้นบนสุดเมื่อถูกคลิก จึงต้องยกมาสคอตกลับขึ้นเหนือ Taskbar
// (เรียกเมื่อหน้าต่างที่ใช้งานเปลี่ยน และทุก 2 วินาทีเผื่อพลาด)
let lastRaise = 0;
function keepOnTop(now = Date.now()) {
  if (!alive(pet) || !pet.isVisible() || drag) return;
  lastRaise = now;
  pet.setAlwaysOnTop(true, 'screen-saver');
  pet.moveTop();
  if (alive(chatWin) && chatWin.isVisible()) {
    chatWin.setAlwaysOnTop(true, 'screen-saver');
    chatWin.moveTop();
  }
}
let lastPayload = '';
function tick() {
  const now = Date.now();
  const dt = clamp((now - lastTick) / 1000, 0, .08);
  lastTick = now;
  if (quitting || !alive(pet) || !pet.isVisible()) return;
  minutes += dt;
  if (minutes >= 60) {
    minutes -= 60;
    state.minutes++;
    state.xp += 2 + (state.minutes === 15 ? 20 : 0);
    save();
    publish();
  }
  if (state.reminder && now - lastBreak >= state.reminder * 60000) {
    lastBreak = now;
    notify('พักสายตาสักครู่ มองไกลและผ่อนคลายไหล่');
  }
  if (state.cheer && !['focus','sleep'].includes(state.mode) && now - lastCheer >= state.cheer * 60000) {
    lastCheer = now;
    notify(pick(cheers[state.skin] || cheers.aura));
  }
  move(dt, now);
  if (now - lastRaise > 2000) keepOnTop(now);
  const x = Math.round(world.x), y = Math.round(world.y);
  const current = pet.getBounds();
  if (current.x !== x || current.y !== y) pet.setPosition(x, y);
  const p = screen.getCursorScreenPoint();
  const inside = p.x >= x && p.x < x + SIZE && p.y >= y && p.y < y + SIZE;
  if (!drag && !inside) clickThrough(true);
  placeChat();
  // ส่งให้หน้าต่างมาสคอตเฉพาะเมื่อข้อมูลเปลี่ยน ลดงาน IPC ขณะยืนนิ่ง
  const payload = JSON.stringify({ pose: world.pose, dir: world.dir, skin: state.skin,
    revision: state.custom?.revision, color: nen[state.nen][1], fx: nen[state.nen][3],
    font: uiFont || (fonts[state.font] || fonts.anuphan)[1], message: now < briefUntil ? brief : '',
    mode: state.mode, modeLabel: modes[state.mode], chatting: alive(chatWin) && chatWin.isVisible(),
    cursor: inside ? [p.x - x, p.y - y] : null });
  if (payload !== lastPayload) {
    lastPayload = payload;
    pet.webContents.send('hunter:update', JSON.parse(payload));
  }
}
function startProbe() {
  if (process.platform !== 'win32') return;
  probe = spawn('powershell.exe', ['-NoLogo','-NoProfile','-NonInteractive','-File',
    path.join(__dirname.replace(/app\.asar([\\/]|$)/, 'app.asar.unpacked$1'), 'foreground.ps1')], { windowsHide: true, stdio: ['ignore','pipe','ignore'] });
  probe.on('error', () => { foreground = null; });
  let lastPid = -1;
  readline.createInterface({ input: probe.stdout }).on('line', line => {
    const [pid, left, top, right, bottom] = line.split(',').map(Number);
    if (pid !== lastPid) { lastPid = pid; keepOnTop(); }
    if (!pid || pid === process.pid || !Number.isFinite(bottom)) { foreground = null; return; }
    const rect = screen.screenToDipRect(null, { x: left, y: top, width: right-left, height: bottom-top });
    foreground = { left: rect.x, right: rect.x + rect.width, top: rect.y, bottom: rect.y + rect.height, time: Date.now() };
  });
}
// แชทกับออร่าในหน้าต่างหลักได้ EXP ของบัตรฮันเตอร์
function addChatExp() {
  if (!state) return;
  state.chats++;
  state.xp += 8 + (state.chats === 5 ? 20 : 0);
  save();
  publish();
}
function bundledSheet(skin) {
  if (!Object.hasOwn(skins, skin)) return null;
  try {
    return fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'sprites', skin + '-6x13.png'));
  } catch { return null; }
}

async function sheetPng(skin) {
  const bundled = bundledSheet(skin);
  if (bundled) return bundled;
  const url = await pet.webContents.executeJavaScript('buildSheet(' + JSON.stringify(skin) + ')');
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}
function customSprite() {
  if (!state.custom) return null;
  try {
    return { ...state.custom, data: 'data:image/png;base64,' +
      fs.readFileSync(path.join(app.getPath('userData'), 'custom.png')).toString('base64') };
  } catch { return null; }
}
ipcMain.handle('hunter:command', async (event, name, data) => {
  if (alive(chatWin) && event.sender === chatWin.webContents) return chatCommand(name, data);
  if (event.sender === pet?.webContents && name === 'sprite') {
    if (state.skin === 'custom') return customSprite();
    const png = bundledSheet(state.skin);
    return png && { cols: 6, rows: 13, fps: 8, data: 'data:image/png;base64,' + png.toString('base64') };
  }
  if (!state || event.sender !== hooks.panel()) return null;
  const owner = BrowserWindow.fromWebContents(event.sender);
  switch (name) {
    case 'state': return publicState();
    case 'mode': setMode(data); return publicState();
    case 'view': setView(data); return publicState();
    case 'exportSheet': {
      const skin = Object.hasOwn(skins, state.skin) ? state.skin : 'aura';
      const { filePath, canceled } = await dialog.showSaveDialog(owner, {
        defaultPath: path.join(app.getPath('pictures'), 'hunter-' + skin + '-6x13.png'),
        filters: [{ name: 'PNG sprite sheet', extensions: ['png'] }] });
      if (canceled || !filePath) return publicState();
      fs.writeFileSync(filePath, await sheetPng(skin));
      return { ...publicState(), exported: filePath };
    }
    case 'divine':
      state.nen = Math.floor(Math.random() * nen.length);
      state.divined = true;
      play('aura', 2000);
      break;
    case 'special':
      if (stars(state.xp) >= data && [2,3].includes(data)) play(data === 2 ? 'flare' : 'nova', 2200);
      return;
    case 'settings': {
      Object.assign(state, {
        skin: Object.hasOwn(skins, data.skin) || (data.skin === 'custom' && state.custom) ? data.skin : 'aura',
        reminder: clamp(Number(data.reminder) || 0, 0, 180), cheer: clamp(Number(data.cheer) || 0, 0, 240),
        font: Object.hasOwn(fonts, data.font) ? data.font : state.font,
        taskbar: data.taskbar !== false });
      lastCheer = Date.now();
      lastBreak = Date.now();
      break;
    }
    case 'import': {
      const { filePaths, canceled } = await dialog.showOpenDialog(owner, {
        properties: ['openFile'], filters: [{ name: 'PNG sprite sheet', extensions: ['png'] }] });
      if (canceled) return publicState();
      const png = fs.readFileSync(filePaths[0]);
      if (png.length < 24 || png.length > 12 * 1024 * 1024 ||
          png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('เลือก PNG ขนาดไม่เกิน 12 MB');
      const cols = Number(data.cols), rows = Number(data.rows), fps = Number(data.fps);
      const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
      if (![cols,rows,fps].every(Number.isInteger) || cols < 1 || cols > 16 || rows < 1 || rows > 16 ||
          fps < 1 || fps > 24 || !width || !height || width > 4096 || height > 4096 ||
          width % cols || height % rows || nativeImage.createFromBuffer(png).isEmpty()) {
        throw new Error('PNG ต้องแบ่งตามตารางได้พอดีและมีขนาดไม่เกิน 4096 × 4096');
      }
      fs.writeFileSync(path.join(app.getPath('userData'), 'custom.png'), png);
      state.custom = { cols, rows, fps, revision: Date.now() };
      state.skin = 'custom';
      break;
    }
    default: return null;
  }
  save();
  publish();
  return publicState();
});
ipcMain.on('hunter:pointer', (event, name, data) => {
  if (event.sender !== pet?.webContents) return;
  if (name === 'hit' && !drag) clickThrough(!data);
  if (name === 'menu') openHud();
  if (name === 'mode') cycleMode();
  // คลิกเดียว = เปิด/ปิดกล่องแชท (รอเผื่อเป็นดับเบิลคลิก), ดับเบิลคลิก = ปล่อยออร่า
  if (name === 'tap') {
    clearTimeout(tapTimer);
    tapTimer = setTimeout(toggleChat, 380);
  }
  if (name === 'double') { clearTimeout(tapTimer); play('aura', 2200); briefUntil = 0; }
  if (name === 'start') {
    const p = screen.getCursorScreenPoint();
    drag = { x: p.x - world.x, y: p.y - world.y };
    clickThrough(false);
    play('dragged', 1000);
  }
  if (drag && name === 'move') {
    const p = screen.getCursorScreenPoint();
    world.x = p.x - drag.x;
    world.y = p.y - drag.y;
  }
  if (drag && name === 'end') {
    drag = null;
    world.vy = 0;
    play('fall', 2000);
  }
});
if (process.argv.includes('--smoke')) {
  app.setPath('userData', fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'hunter-smoke-')));
}
// ย้ายความคืบหน้าจากแอป Hunter x Pet รุ่นแยกเดิม (ครั้งเดียว) คีย์ API เดิมย้ายไม่ได้เพราะเข้ารหัสผูกกับแอปเก่า
function migrate() {
  if (fs.existsSync(file)) return;
  const old = path.join(app.getPath('appData'), 'Hunter x Pet - Desktop Nen Companion');
  try {
    const previous = JSON.parse(fs.readFileSync(path.join(old, 'hunter.json'), 'utf8'));
    delete previous.secret;
    fs.writeFileSync(file, JSON.stringify(previous));
    if (previous.custom) fs.copyFileSync(path.join(old, 'custom.png'), path.join(app.getPath('userData'), 'custom.png'));
  } catch { /* ไม่มีข้อมูลเดิม */ }
}
// เรียกจาก app.whenReady() ของแอปหลัก
async function startPet(options = {}) {
  hooks = { ...hooks, ...options };
  app.on('before-quit', shutdown);
  app.on('will-quit', shutdown);
  file = path.join(app.getPath('userData'), 'hunter.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  migrate();
  try { state = { ...defaults, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
  catch { state = { ...defaults }; }
  if (!Object.hasOwn(views, state.view)) state.view = 'both';
  // ภาพอนิเมะชุดใหม่: เปลี่ยนสกินเดิมเป็นออร่าหนึ่งครั้ง (สกิน PNG ของผู้ใช้คงไว้)
  if (state.art !== 2) {
    if (state.skin !== 'custom' || !state.custom) state.skin = 'aura';
    state.art = 2;
  }
  if (!Object.hasOwn(skins, state.skin) && !(state.skin === 'custom' && state.custom)) state.skin = 'aura';
  if (!Object.hasOwn(modes, state.mode)) state.mode = state.roam ? 'roam' : 'rest';
  state.roam = state.mode === 'roam';
  const bounds = track(screen.getPrimaryDisplay(), state.taskbar !== false);
  world = { x: Math.max(bounds.left, bounds.right - 55), y: bounds.floor,
    pose: state.roam ? 'walk' : 'idle', until: Date.now() + (state.roam ? 4000 : 0), vy: 0, dir: -1 };
  pet = new BrowserWindow(windowOptions({ width: SIZE, height: SIZE, transparent: true,
    resizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
    x: Math.round(world.x), y: Math.round(world.y) }));
  pet.setAlwaysOnTop(true, 'screen-saver');
  pet.setIgnoreMouseEvents(true, { forward: true });
  pet.on('closed', () => { shutdown(); pet = null; app.quit(); });
  const smoke = process.argv.includes('--smoke');
  await pet.loadFile(path.join(__dirname, 'pet.html'));
  const exportDir = process.argv.find(arg => arg.startsWith('--export-sheets='))?.slice(16);
  if (exportDir) {
    fs.mkdirSync(exportDir, { recursive: true });
    for (const skin of Object.keys(skins)) {
      fs.writeFileSync(path.join(exportDir, skin + '-6x13.png'), await sheetPng(skin));
    }
    return exit(0);
  }
  if (state.view !== 'monitor') pet.showInactive();
  if (state.view === 'pet') hooks.showMonitor(false);
  hooks.onChange();
  globalShortcut.register('Ctrl+Shift+H', openHud);
  globalShortcut.register('Ctrl+Shift+Space', toggleChat);
  startProbe();
  timer = setInterval(safeTick, 40); // 25 ครั้ง/วินาที พอสำหรับการเดินที่ลื่นและประหยัดกว่า 60 fps
  if (smoke) {
    openHud();
    setTimeout(async () => {
      try {
        const pixels = await pet.webContents.executeJavaScript('document.querySelector("canvas").getContext("2d").getImageData(0,0,144,144).data.some((v,i)=>i%4===3&&v>0)');
        const artwork = await pet.webContents.executeJavaScript('sprite?.image.naturalWidth === 768 && sprite?.image.naturalHeight === 1664');
        const panel = hooks.panel();
        // แท็บ Hunter x Pet ในหน้าต่างหลักต้องเรนเดอร์ตัวเลือกสกินและปุ่มโหมดครบ
        const ready = await panel.executeJavaScript('document.querySelector("#petSkin").options.length >= 3 && document.querySelectorAll("#petModes button").length === 6 && document.querySelectorAll("#petViews button").length === 3');
        const before = state.xp;
        addChatExp();
        const reply = state.xp > before;
        // เปิดแท็บ Hunter x Pet ด้วยปุ่มในแถบเมนูของหน้าต่างหลัก
        await panel.executeJavaScript('document.querySelector(".journal-nav button[data-page=pet]").click()');
        await new Promise(resolve => setTimeout(resolve, 800));
        // ตรวจเลย์เอาต์ของแท็บ: แผงแสดงอยู่ ไม่ล้นแนวนอน และข้อความในปุ่มไม่ถูกตัด
        const layout = await panel.executeJavaScript(`(() => {
          const box = document.querySelector('#petPanel');
          const clipped = [...box.querySelectorAll('button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent);
          const nav = [...document.querySelectorAll('.journal-nav button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent.trim());
          const ok = document.body.dataset.page === 'pet' && box.offsetHeight > 200 && box.scrollWidth <= box.clientWidth + 1 && !clipped.length && !nav.length;
          return { ok, page: document.body.dataset.page, height: box.offsetHeight, scrollWidth: box.scrollWidth, clientWidth: box.clientWidth, clipped, nav };
        })()`);
        const tab = layout.ok;
        if (!tab) console.log(JSON.stringify(layout));
        // แท็บคลังสถิติภาคสนาม: ตัวเลขจริงจาก Transcript, กราฟ 7 วัน และไม่ล้นแนวนอน
        const statsCheck = await panel.executeJavaScript(`(async () => {
          document.querySelector('.journal-nav button[data-page=stats]').click();
          for (let i = 0; i < 60 && !document.querySelectorAll('#statsRecent li').length; i++) await new Promise(r => setTimeout(r, 100));
          const box = document.querySelector('#statsPanel');
          const clipped = [...box.querySelectorAll('button')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent);
          const ok = document.querySelector('#statInput').textContent !== '—' && document.querySelectorAll('.stats-day').length === 7 &&
            box.scrollWidth <= box.clientWidth + 1 && box.offsetHeight > 200 && !clipped.length;
          return { ok, chats: document.querySelector('#statChats').textContent, overflow: box.scrollWidth - box.clientWidth, clipped };
        })()`);
        const statsTab = statsCheck.ok;
        if (!statsTab) console.log(JSON.stringify(statsCheck));
        const shots = process.env.AURA_SMOKE_SHOTS;
        const themed = await panel.executeJavaScript(`(() => {
          const out = {};
          for (const theme of ['forest', 'parchment', 'night']) {
            document.body.dataset.theme = theme;
            out[theme] = getComputedStyle(document.querySelector('#statsPanel')).backgroundColor;
          }
          return out;
        })()`);
        const themes = new Set(Object.values(themed)).size === 3;
        if (shots) try {
          fs.mkdirSync(shots, { recursive: true });
          for (const theme of ['forest', 'parchment', 'night']) {
            for (const page of ['stats', 'mission']) {
              await panel.executeJavaScript(`document.body.dataset.theme = '${theme}'; document.querySelector('.journal-nav button[data-page=${page}]').click()`);
              await new Promise(resolve => setTimeout(resolve, 500));
              fs.writeFileSync(path.join(shots, theme + '-' + page + '.png'), (await panel.capturePage()).toPNG());
              if (page === 'stats') {
                await panel.executeJavaScript(`document.querySelector('#agyModelsBox').open = true; document.querySelector('.speech-bubble')?.classList.add('hidden')`);
                await new Promise(resolve => setTimeout(resolve, 9000));
                await panel.executeJavaScript(`document.querySelector('#statsPanel').scrollTop = 99999`);
                await new Promise(resolve => setTimeout(resolve, 300));
                fs.writeFileSync(path.join(shots, theme + '-stats-bottom.png'), (await panel.capturePage()).toPNG());
                await panel.executeJavaScript(`document.querySelector('#statsPanel').scrollTop = 0`);
              }
            }
          }
          // Compact (CSS zoom) + ชี้เมาส์บนกราฟ TPS
          await panel.executeJavaScript(`document.documentElement.style.zoom = '0.86'; document.querySelector('.journal-nav button[data-page=mission]').click()`);
          await new Promise(resolve => setTimeout(resolve, 600));
          const hover = await panel.executeJavaScript(`(() => {
            const c = document.querySelector('#tpsCanvas'); const r = c.getBoundingClientRect();
            const pts = window.hudState.tpsCoords; const target = pts[pts.length - 6] || pts[0];
            c.dispatchEvent(new MouseEvent('mousemove', { clientX: r.left + (target ? target.x : r.width / 2), clientY: r.top + 10, bubbles: true }));
            const tip = document.querySelector('#tpsTip');
            const tr = tip.getBoundingClientRect();
            return { points: pts.length, tip: tip.classList.contains('hidden') ? '' : tip.textContent, innerWidth, innerHeight, mini: document.body.classList.contains('mini-mode'),
              canvas: [r.left, r.top, r.width, r.height].map(Math.round), tipRect: [tr.left, tr.top, tr.width, tr.height].map(Math.round), x: target && Math.round(target.x), left: tip.style.left, top: tip.style.top };
          })()`);
          console.log(JSON.stringify({ hover }));
          fs.writeFileSync(path.join(shots, 'compact-hover.png'), (await panel.capturePage()).toPNG());
          await panel.executeJavaScript(`document.documentElement.style.zoom = ''`);
        } catch (error) { console.log('screenshot skipped: ' + error.message); }
        await panel.executeJavaScript(`document.body.dataset.theme = 'forest'; document.querySelector('.journal-nav button[data-page=pet]').click()`);
        const visited = [];
        const sheet = await sheetPng('aster');
        const anime = await sheetPng('aura');
        const sized = [sheet, anime].every(png => png.readUInt32BE(16) === 768 && png.readUInt32BE(20) === 1664) && state.skin === 'aura';
        const font = await pet.webContents.executeJavaScript('document.fonts.load("16px Anuphan", "ภารกิจ").then(faces => faces.length > 0)');
        for (const expected of [...Object.keys(modes).slice(1), 'roam']) {
          await pet.webContents.executeJavaScript('document.querySelector("#mode").click()');
          const deadline = Date.now() + 1500;
          while (Date.now() < deadline) {
            const mode = await pet.webContents.executeJavaScript('document.querySelector("#mode").dataset.mode');
            if (mode === expected) { visited.push(mode); break; }
            await new Promise(resolve => setTimeout(resolve, 40));
          }
        }
        // กล่องแชทบนมาสคอต: เปิด พิมพ์ ส่ง และได้คำตอบกลับ (ไม่มี AI = ตอบจากข้อมูลในเครื่อง)
        await openChat();
        await chatWin.webContents.executeJavaScript('document.querySelector("#input").value = "สวัสดี"; document.querySelector("#form").requestSubmit()');
        let petChat = false;
        for (const deadline = Date.now() + 20000; Date.now() < deadline && !petChat;) {
          await new Promise(resolve => setTimeout(resolve, 200));
          petChat = await chatWin.webContents.executeJavaScript('document.querySelectorAll(".msg.pet:not(.typing)").length >= 2 && !document.querySelector(".msg.typing")');
        }
        const box = chatWin.getBounds();
        const chatPlaced = box.y + box.height <= Math.round(world.y) + 40 || box.y >= Math.round(world.y) + SIZE - 20;
        closeChat();
        const uiFontApplied = await panel.executeJavaScript('getComputedStyle(document.documentElement).getPropertyValue("--font-ui").includes("Anuphan")');
        // วัดการใช้ทรัพยากรขณะมาสคอตเดินสำรวจ 6 วินาที (ไม่ใช่เกณฑ์ผ่าน แสดงไว้เปรียบเทียบ)
        app.getAppMetrics();
        await new Promise(resolve => setTimeout(resolve, 6000));
        const metrics = app.getAppMetrics();
        console.log(JSON.stringify({ perf: {
          cpuPercent: Math.round(metrics.reduce((sum, m) => sum + m.cpu.percentCPUUsage, 0) * 10) / 10,
          memoryMB: Math.round(metrics.reduce((sum, m) => sum + m.memory.workingSetSize, 0) / 1024),
          processes: metrics.map(m => m.type + ':' + Math.round(m.cpu.percentCPUUsage * 10) / 10).join(' ') } }));
        const passed = { pixels, artwork, ready, tab, statsTab, themes, petChat, chatPlaced, uiFontApplied, reply: Boolean(reply), modes: visited.length === Object.keys(modes).length, sized, font };
        console.log(JSON.stringify(passed));
        // ผ่านแล้วปิดด้วย app.quit() เส้นทางเดียวกับเมนู "ออกจากโปรแกรม" ใน System Tray
        if (Object.values(passed).every(Boolean)) app.quit(); else exit(1);
      } catch (error) { console.error(error); exit(1); }
    }, 1800);
  }
}
module.exports = { startPet, menuItems, openHud, setView, addChatExp, setFont };
