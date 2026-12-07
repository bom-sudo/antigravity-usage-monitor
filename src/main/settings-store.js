'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_SETTINGS, DEFAULT_SYSTEM_PROMPT, LEGACY_SYSTEM_PROMPT, mergeSettings } = require('../shared/defaults');

class SettingsStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.settings = mergeSettings(DEFAULT_SETTINGS, null);
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed?.usage) {
          delete parsed.usage.mode;
          delete parsed.usage.autoFallbackToMock;
          if (!parsed.usage.endpointUrl || /^mock:/i.test(parsed.usage.endpointUrl)) {
            parsed.usage.endpointUrl = DEFAULT_SETTINGS.usage.endpointUrl;
          }
        }
        if (
          parsed?.chat?.systemPrompt === LEGACY_SYSTEM_PROMPT ||
          (typeof parsed?.chat?.systemPrompt === 'string' &&
            parsed.chat.systemPrompt.startsWith('คุณคือออร่า (AURA-01) ผู้ช่วยสาว AI ไซเบอร์เนโกะ') &&
            (!parsed.chat.systemPrompt.includes('ห้ามใช้อิโมจิ') ||
              parsed.chat.systemPrompt.includes('ข้อมูลจำลอง')))
        ) {
          parsed.chat.systemPrompt = DEFAULT_SYSTEM_PROMPT;
        }
        // ค่า maxTokens เดิม 280 สั้นเกินไปสำหรับโมเดลเรือธง (โดยเฉพาะรุ่น reasoning)
        if (parsed?.chat?.maxTokens === 280) parsed.chat.maxTokens = 800;
        this.settings = mergeSettings(DEFAULT_SETTINGS, parsed);
      }
    } catch (err) {
      console.warn('[SettingsStore] Failed to load settings, using defaults:', err.message);
      this.settings = mergeSettings(DEFAULT_SETTINGS, null);
    }
    delete this.settings.usage.mode;
    delete this.settings.usage.autoFallbackToMock;
    return this.settings;
  }

  get() {
    return this.settings;
  }

  update(partial) {
    this.settings = mergeSettings(this.settings, partial);
    this.save();
    return this.settings;
  }

  reset() {
    this.settings = mergeSettings(DEFAULT_SETTINGS, null);
    this.save();
    return this.settings;
  }

  save() {
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.settings, null, 2), 'utf8');
    } catch (err) {
      console.error('[SettingsStore] Failed to persist settings:', err.message);
    }
  }
}

module.exports = { SettingsStore };
