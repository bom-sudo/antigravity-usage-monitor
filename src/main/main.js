'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, dialog, screen, Notification, globalShortcut, clipboard } = require('electron');

const { SettingsStore } = require('./settings-store');
const { UsageMonitorService } = require('./usage-service');
const { ChatService } = require('./chat-service');
const { WINDOW_SIZES, HUD_SCALES, THEMES, ENDPOINT_PRESETS, LLM_PRESETS, UI_FONTS, DISPLAY_FONTS } = require('../shared/defaults');
const { collectFieldStats } = require('./field-stats');
const { QuotaTrend, evaluateQuotaAlerts, alertText } = require('./quota-watch');
const { readAgyModels } = require('./local-server');
const hunterPet = require('../pet/pet-main');

let mainWindow = null;
let tray = null;
let settingsStore = null;
let usageService = null;
let chatService = null;
let petChatService = null; // ประวัติแชทของมาสคอตบนเดสก์ท็อปแยกจาก "คุยกับออร่า"
let quotaTrend = null;
let quotaAlertState = null;
let latestBurn = {};
let agyModelsCache = null;

// ขนาด Full HUD ตามที่เลือก (Standard / Compact)
function hudZoom(settings) {
  return (HUD_SCALES[settings?.window?.size] || HUD_SCALES.standard).zoom;
}
function fullSize(settings) {
  const zoom = hudZoom(settings);
  return { width: Math.round(WINDOW_SIZES.full.width * zoom), height: Math.round(WINDOW_SIZES.full.height * zoom) };
}

function uiFontFamily(settings) {
  return (UI_FONTS[settings?.ui?.font] || UI_FONTS.anuphan).ui;
}
let isQuitting = false;

const PROJECT_ROOT = path.resolve(__dirname, '../..');

function resolveAssetPath(...segments) {
  const rel = path.join(...segments);
  const direct = path.join(PROJECT_ROOT, rel);
  if (app.isPackaged) {
    const unpacked = direct.replace(/app\.asar([\\/])/i, 'app.asar.unpacked$1');
    if (fs.existsSync(unpacked)) {
      return unpacked;
    }
  }
  return direct;
}

const MASCOT_DIR = resolveAssetPath('assets', 'mascots');
const TRAY_ICON_PATH = resolveAssetPath('assets', 'icons', 'tray-icon.png');
const APP_ICON_PATH = resolveAssetPath('assets', 'icons', 'app-icon.ico');

function resolveMascotUrls(settings) {
  const moods = ['happy', 'thinking', 'warning', 'sleepy'];
  const custom = settings?.mascot?.customSprites || {};
  const urls = {};

  for (const mood of moods) {
    const customPath = custom[mood];
    if (customPath && fs.existsSync(customPath)) {
      urls[mood] = pathToFileURL(customPath).toString();
    } else {
      const builtIn = path.join(MASCOT_DIR, `${mood}.png`);
      urls[mood] = fs.existsSync(builtIn) ? pathToFileURL(builtIn).toString() : '';
    }
  }
  return urls;
}

function clampWindowPosition(x, y, width, height) {
  const displays = screen.getAllDisplays();
  if (typeof x === 'number' && typeof y === 'number') {
    const insideAny = displays.some((d) => {
      const wa = d.workArea;
      return (
        x + width > wa.x + 40 &&
        x < wa.x + wa.width - 40 &&
        y + height > wa.y + 40 &&
        y < wa.y + wa.height - 40
      );
    });
    if (insideAny) {
      return { x: Math.round(x), y: Math.round(y) };
    }
  }
  const primary = screen.getPrimaryDisplay().workArea;
  return {
    x: Math.round(primary.x + primary.width - width - 24),
    y: Math.round(primary.y + 24),
  };
}

function resizeMainWindow(miniMode) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const target = miniMode ? WINDOW_SIZES.mini : fullSize(settingsStore.get());
  const currentBounds = mainWindow.getBounds();
  const display = screen.getDisplayMatching(currentBounds).workArea;

  // Keep right edge roughly anchored when toggling mini <-> full
  const rightEdge = currentBounds.x + currentBounds.width;
  let nextX = rightEdge - target.width;
  let nextY = currentBounds.y;

  nextX = Math.max(display.x + 8, Math.min(nextX, display.x + display.width - target.width - 8));
  nextY = Math.max(display.y + 8, Math.min(nextY, display.y + display.height - target.height - 8));

  mainWindow.setResizable(true);
  mainWindow.setMinimumSize(1, 1);
  mainWindow.setBounds({
    x: Math.round(nextX),
    y: Math.round(nextY),
    width: target.width,
    height: target.height,
  });
  mainWindow.setMinimumSize(target.width, target.height);
  mainWindow.setResizable(false);
  settingsStore.update({ window: { x: Math.round(nextX), y: Math.round(nextY) } });
}

function applyWindowSettings(settings) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const winCfg = settings.window;
  mainWindow.setAlwaysOnTop(Boolean(winCfg.alwaysOnTop), 'screen-saver');
  mainWindow.setSkipTaskbar(Boolean(winCfg.skipTaskbar));
}

function createTray() {
  let icon = nativeImage.createEmpty();
  if (fs.existsSync(TRAY_ICON_PATH)) {
    icon = nativeImage.createFromPath(TRAY_ICON_PATH).resize({ width: 16, height: 16 });
  }
  tray = new Tray(icon);
  tray.setToolTip('AURA-Hunter · Antigravity Monitor + Hunter x Pet');
  updateTrayMenu();

  tray.on('click', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isVisible()) {
      mainWindow.focus();
    } else {
      mainWindow.show();
    }
  });
}

function updateTrayMenu() {
  if (!tray) return;
  const settings = settingsStore.get();
  const menu = Menu.buildFromTemplate([
    ...hunterPet.menuItems(),
    { type: 'separator' },
    {
      label: mainWindow && mainWindow.isVisible() ? 'Hide Widget' : 'Show Widget',
      click: () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
          mainWindow.focus();
        }
        updateTrayMenu();
      },
    },
    {
      label: 'Mini-Mode',
      type: 'checkbox',
      checked: Boolean(settings.window.miniMode),
      click: (item) => {
        const next = settingsStore.update({ window: { miniMode: item.checked } });
        resizeMainWindow(next.window.miniMode);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('window:mode-changed', next.window.miniMode);
          mainWindow.webContents.send('settings:changed', next);
        }
        updateTrayMenu();
      },
    },
    {
      label: 'Always on Top',
      type: 'checkbox',
      checked: Boolean(settings.window.alwaysOnTop),
      click: (item) => {
        const next = settingsStore.update({ window: { alwaysOnTop: item.checked } });
        applyWindowSettings(next);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('settings:changed', next);
        }
        updateTrayMenu();
      },
    },
    { type: 'separator' },
    {
      label: 'Settings',
      click: () => {
        if (!mainWindow) return;
        mainWindow.show();
        if (settingsStore.get().window.miniMode) {
          const next = settingsStore.update({ window: { miniMode: false } });
          resizeMainWindow(false);
          mainWindow.webContents.send('window:mode-changed', false);
          mainWindow.webContents.send('settings:changed', next);
        }
        mainWindow.webContents.send('ui:open-settings');
      },
    },
    {
      label: 'Reset Window Position',
      click: () => {
        if (!mainWindow) return;
        const bounds = mainWindow.getBounds();
        const pos = clampWindowPosition(null, null, bounds.width, bounds.height);
        mainWindow.setPosition(pos.x, pos.y);
        settingsStore.update({ window: { x: pos.x, y: pos.y } });
      },
    },
    { type: 'separator' },
    {
      label: 'ออกจากโปรแกรม (Quit AURA-Hunter)',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
}

function createWindow() {
  const settings = settingsStore.get();
  const size = settings.window.miniMode ? WINDOW_SIZES.mini : fullSize(settings);
  const pos = clampWindowPosition(settings.window.x, settings.window.y, size.width, size.height);

  mainWindow = new BrowserWindow({
    width: size.width,
    height: size.height,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: Boolean(settings.window.alwaysOnTop),
    skipTaskbar: Boolean(settings.window.skipTaskbar),
    icon: fs.existsSync(APP_ICON_PATH)
      ? APP_ICON_PATH
      : fs.existsSync(TRAY_ICON_PATH)
        ? TRAY_ICON_PATH
        : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  applyWindowSettings(settings);
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'), {
    query: { mini: settings.window.miniMode ? '1' : '0' },
  });

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  let moveTimer = null;
  mainWindow.on('moved', () => {
    if (moveTimer) clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const [x, y] = mainWindow.getPosition();
      settingsStore.update({ window: { x, y } });
    }, 350);
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      updateTrayMenu();
    }
  });
}

// Ctrl+Shift+A: ซ่อน/เรียก HUD
function toggleHud() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isVisible() && mainWindow.isFocused()) {
    mainWindow.hide();
  } else {
    mainWindow.show();
    mainWindow.focus();
  }
  updateTrayMenu();
}

// Ctrl+Shift+M: สลับ Mini-Mode
function toggleMiniMode() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const next = settingsStore.update({ window: { miniMode: !settingsStore.get().window.miniMode } });
  resizeMainWindow(next.window.miniMode);
  mainWindow.show();
  mainWindow.webContents.send('window:mode-changed', next.window.miniMode);
  mainWindow.webContents.send('settings:changed', next);
  updateTrayMenu();
}

function registerHudShortcuts() {
  const failed = [];
  if (!globalShortcut.register('Ctrl+Shift+A', toggleHud)) failed.push('Ctrl+Shift+A');
  if (!globalShortcut.register('Ctrl+Shift+M', toggleMiniMode)) failed.push('Ctrl+Shift+M');
  if (failed.length) console.warn('[Shortcuts] ถูกโปรแกรมอื่นใช้อยู่:', failed.join(', '));
}

function showDesktopNotification(title, body) {
  if (!Notification.isSupported()) return false;
  const note = new Notification({ title, body, silent: true, icon: fs.existsSync(APP_ICON_PATH) ? APP_ICON_PATH : undefined });
  note.on('click', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.show();
    mainWindow.focus();
  });
  note.show();
  return true;
}

// ทุกครั้งที่ได้ข้อมูลโควตาใหม่: เก็บแนวโน้ม คำนวณอัตราการเผา และแจ้งเตือนตามเกณฑ์
function processQuota(payload) {
  const models = payload?.snapshot?.models;
  const now = Date.now();
  if (!Array.isArray(models) || !quotaTrend) return;
  quotaTrend.record(models, now);
  latestBurn = quotaTrend.burnFor(models, now);

  const settings = settingsStore.get();
  const notify = settings.notify || {};
  const { state, events } = evaluateQuotaAlerts(quotaAlertState, models, {
    warningPercent: Number(settings.thresholds.warningQuotaPercent) || 20,
    criticalPercent: Number(notify.criticalPercent) || 5,
  });
  quotaAlertState = state;
  for (const event of events) {
    if (event.type === 'reset' && notify.onReset === false) continue;
    const text = alertText(event);
    if (notify.desktop !== false) showDesktopNotification(text.title, text.body);
    if (event.type === 'critical' && (notify.sound !== false || notify.speak) && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('alert:quota', { ...event, ...text, sound: notify.sound !== false, speak: Boolean(notify.speak) });
    }
  }
}

// เปิดหน้าต่างหลักที่แท็บ Hunter x Pet (คลิกขวามาสคอต, Ctrl+Shift+H, เมนู Tray)
function openPetPanel() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (settingsStore.get().window.miniMode) {
    const next = settingsStore.update({ window: { miniMode: false } });
    resizeMainWindow(false);
    mainWindow.webContents.send('window:mode-changed', false);
    mainWindow.webContents.send('settings:changed', next);
  }
  mainWindow.show();
  mainWindow.focus();
  mainWindow.webContents.send('ui:open-page', 'pet');
  updateTrayMenu();
}

function registerIpc() {
  ipcMain.handle('app:get-initial-state', () => {
    const settings = settingsStore.get();
    return {
      settings,
      mascotUrls: resolveMascotUrls(settings),
      presets: {
        endpoints: ENDPOINT_PRESETS,
        llms: LLM_PRESETS,
        fonts: { ui: UI_FONTS, display: DISPLAY_FONTS },
        themes: THEMES,
        scales: HUD_SCALES,
      },
      telemetry: { ...usageService.getLatestPayload(), burn: latestBurn },
    };
  });

  ipcMain.handle('settings:get', () => settingsStore.get());

  ipcMain.handle('settings:update', (_event, partial) => {
    const prev = settingsStore.get();
    const next = settingsStore.update(partial);

    if (partial?.window) {
      applyWindowSettings(next);
      if (partial.window.size && partial.window.size !== prev.window.size && !next.window.miniMode) {
        resizeMainWindow(false);
      }
      if (
        typeof partial.window.miniMode === 'boolean' &&
        partial.window.miniMode !== prev.window.miniMode
      ) {
        resizeMainWindow(next.window.miniMode);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('window:mode-changed', next.window.miniMode);
        }
      }
      updateTrayMenu();
    }

    if (partial?.usage || partial?.thresholds) {
      usageService.restart();
    }
    if (partial?.ui) hunterPet.setFont(uiFontFamily(next));
    if (partial?.chat) petChatService.clearHistory();

    const mascotUrls = resolveMascotUrls(next);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('settings:changed', next);
    }
    return { settings: next, mascotUrls };
  });

  ipcMain.handle('settings:reset', () => {
    const next = settingsStore.reset();
    hunterPet.setFont(uiFontFamily(next));
    applyWindowSettings(next);
    resizeMainWindow(next.window.miniMode);
    usageService.restart();
    updateTrayMenu();
    const mascotUrls = resolveMascotUrls(next);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:mode-changed', next.window.miniMode);
      mainWindow.webContents.send('settings:changed', next);
    }
    return { settings: next, mascotUrls };
  });

  ipcMain.handle('usage:test-endpoint', (_event, usageConfig) => {
    return usageService.testEndpoint(usageConfig);
  });

  ipcMain.handle('usage:refresh-now', async () => {
    await usageService.pollNow(true);
    return { ...usageService.getLatestPayload(), burn: latestBurn };
  });

  // คลังสถิติภาคสนาม
  ipcMain.handle('stats:get', () => {
    try {
      return collectFieldStats();
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // รายชื่อโมเดลที่บัญชี Antigravity ใช้ได้จริง (agy models) เก็บไว้ 10 นาที
  ipcMain.handle('agy:models', async (_event, force) => {
    if (!force && agyModelsCache && Date.now() - agyModelsCache.at < 10 * 60 * 1000) return agyModelsCache.result;
    const result = await readAgyModels();
    if (result.ok) agyModelsCache = { at: Date.now(), result: { ...result, fetchedAt: Date.now() } };
    return result.ok ? agyModelsCache.result : result;
  });

  ipcMain.handle('clipboard:write', (_event, text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });

  ipcMain.handle('notify:test', () => ({
    ok: showDesktopNotification('ทดสอบแจ้งเตือน AURA-Hunter', 'การแจ้งเตือนของ Windows ใช้งานได้แล้ว'),
  }));

  ipcMain.handle('mascot:poke', () => {
    usageService.recordUserActivity();
    return usageService.getPokeBubble();
  });

  ipcMain.handle('mascot:pick-sprite', async (_event, mood) => {
    const allowed = ['happy', 'thinking', 'warning', 'sleepy'];
    if (!allowed.includes(mood)) return { ok: false };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: `เลือกไฟล์ PNG พื้นหลังใสสำหรับอารมณ์ ${mood.toUpperCase()}`,
      filters: [{ name: 'Transparent PNG / Images', extensions: ['png', 'webp', 'gif'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths[0]) {
      return { ok: false, canceled: true };
    }
    const chosen = result.filePaths[0];
    const next = settingsStore.update({
      mascot: { customSprites: { [mood]: chosen } },
    });
    return {
      ok: true,
      path: chosen,
      settings: next,
      mascotUrls: resolveMascotUrls(next),
    };
  });

  ipcMain.handle('mascot:clear-sprite', (_event, mood) => {
    const allowed = ['happy', 'thinking', 'warning', 'sleepy'];
    if (!allowed.includes(mood)) return { ok: false };
    const next = settingsStore.update({
      mascot: { customSprites: { [mood]: '' } },
    });
    return {
      ok: true,
      settings: next,
      mascotUrls: resolveMascotUrls(next),
    };
  });

  ipcMain.handle('chat:send', async (_event, message) => {
    usageService.recordUserActivity();
    usageService.setChatThinking(true);
    try {
      const latest = usageService.getLatestPayload();
      const response = await chatService.sendMessage(message, latest.snapshot, latest.mood);
      hunterPet.addChatExp(); // คุยกับออร่าได้ EXP ของบัตรฮันเตอร์
      return response;
    } finally {
      usageService.setChatThinking(false);
    }
  });

  ipcMain.handle('chat:list-models', (_event, overrides) => chatService.listModels(overrides || {}));
  ipcMain.handle('chat:test', (_event, overrides) => chatService.testConnection(overrides || {}));

  ipcMain.handle('chat:clear', () => {
    chatService.clearHistory();
    return { ok: true };
  });

  ipcMain.handle('window:set-mode', (_event, miniMode) => {
    const next = settingsStore.update({ window: { miniMode: Boolean(miniMode) } });
    resizeMainWindow(next.window.miniMode);
    updateTrayMenu();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:mode-changed', next.window.miniMode);
      mainWindow.webContents.send('settings:changed', next);
    }
    return next.window.miniMode;
  });

  ipcMain.handle('window:set-always-on-top', (_event, flag) => {
    const next = settingsStore.update({ window: { alwaysOnTop: Boolean(flag) } });
    applyWindowSettings(next);
    updateTrayMenu();
    return next.window.alwaysOnTop;
  });

  ipcMain.handle('window:minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.hide();
      updateTrayMenu();
    }
  });

  ipcMain.handle('window:close', () => {
    isQuitting = true;
    app.quit();
  });
}

// Single-instance lock so user doesn't accidentally spawn duplicate floating HUDs
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.setAppUserModelId('com.antigravity.cybermascot.monitor'); // จำเป็นสำหรับการแจ้งเตือนของ Windows
  app.whenReady().then(() => {
    const settingsPath = path.join(app.getPath('userData'), 'settings.json');
    settingsStore = new SettingsStore(settingsPath);
    chatService = new ChatService(settingsStore);
    petChatService = new ChatService(settingsStore);
    quotaTrend = new QuotaTrend(path.join(app.getPath('userData'), 'quota-trend.json'));
    usageService = new UsageMonitorService(settingsStore, (payload) => {
      try {
        processQuota(payload);
      } catch (err) {
        console.error('[Quota] trend/alert failed', err);
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage:update', { ...payload, burn: latestBurn });
      }
    });

    registerIpc();
    createWindow();
    registerHudShortcuts();
    createTray();
    usageService.start();
    hunterPet.startPet({
      icon: fs.existsSync(APP_ICON_PATH) ? APP_ICON_PATH : undefined,
      onChange: updateTrayMenu,
      chat: async (text, persona) => {
        usageService.recordUserActivity();
        const latest = usageService.getLatestPayload();
        return petChatService.sendMessage(text, latest.snapshot, latest.mood, { systemPrompt: persona });
      },
      clearPetChat: () => petChatService.clearHistory(),
      panel: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null),
      openPanel: openPetPanel,
      showMonitor: (visible) => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (visible) mainWindow.show();
        else mainWindow.hide();
        updateTrayMenu();
      },
    })
      .then(() => hunterPet.setFont(uiFontFamily(settingsStore.get())))
      .catch((error) => console.error('Hunter x Pet failed to start', error));
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (usageService) usageService.stop();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
