'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cyberHud', {
  getInitialState: () => ipcRenderer.invoke('app:get-initial-state'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  resetSettings: () => ipcRenderer.invoke('settings:reset'),
  testEndpoint: (usageConfig) => ipcRenderer.invoke('usage:test-endpoint', usageConfig),
  refreshUsageNow: () => ipcRenderer.invoke('usage:refresh-now'),
  pokeMascot: () => ipcRenderer.invoke('mascot:poke'),
  pickSpriteFile: (mood) => ipcRenderer.invoke('mascot:pick-sprite', mood),
  clearCustomSprite: (mood) => ipcRenderer.invoke('mascot:clear-sprite', mood),
  sendChat: (message) => ipcRenderer.invoke('chat:send', message),
  clearChat: () => ipcRenderer.invoke('chat:clear'),
  listModels: (overrides) => ipcRenderer.invoke('chat:list-models', overrides),
  testChat: (overrides) => ipcRenderer.invoke('chat:test', overrides),
  getFieldStats: () => ipcRenderer.invoke('stats:get'),
  getAgyModels: (force) => ipcRenderer.invoke('agy:models', force),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  testNotification: () => ipcRenderer.invoke('notify:test'),
  onQuotaAlert: (callback) => {
    const handler = (_event, alert) => callback(alert);
    ipcRenderer.on('alert:quota', handler);
    return () => ipcRenderer.removeListener('alert:quota', handler);
  },
  setWindowMode: (miniMode) => ipcRenderer.invoke('window:set-mode', miniMode),
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('window:set-always-on-top', flag),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  // Hunter x Pet (แท็บที่ 3)
  petCommand: (name, data) => ipcRenderer.invoke('hunter:command', name, data),
  onPetStats: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('hunter:stats', handler);
    return () => ipcRenderer.removeListener('hunter:stats', handler);
  },
  onPetReminder: (callback) => {
    const handler = (_event, message) => callback(message);
    ipcRenderer.on('hunter:reminder', handler);
    return () => ipcRenderer.removeListener('hunter:reminder', handler);
  },
  onOpenPage: (callback) => {
    const handler = (_event, page) => callback(page);
    ipcRenderer.on('ui:open-page', handler);
    return () => ipcRenderer.removeListener('ui:open-page', handler);
  },
  onUsageUpdate: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('usage:update', handler);
    return () => ipcRenderer.removeListener('usage:update', handler);
  },
  onSettingsChanged: (callback) => {
    const handler = (_event, settings) => callback(settings);
    ipcRenderer.on('settings:changed', handler);
    return () => ipcRenderer.removeListener('settings:changed', handler);
  },
  onModeChanged: (callback) => {
    const handler = (_event, miniMode) => callback(miniMode);
    ipcRenderer.on('window:mode-changed', handler);
    return () => ipcRenderer.removeListener('window:mode-changed', handler);
  },
  onOpenSettings: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('ui:open-settings', handler);
    return () => ipcRenderer.removeListener('ui:open-settings', handler);
  },
});
