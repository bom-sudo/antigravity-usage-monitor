'use strict';

(() => {
  const ALLOWED_THEMES = new Set(['forest', 'parchment', 'night']);
  const THEME_COLORS = {
    forest: '#1d3b2f',
    parchment: '#f5ebd2',
    night: '#08110e',
  };

  const HERO_TABS = {
    mission: {
      src: 'assets/screenshots/hud-mission.png',
      alt: 'หน้าจอโปรแกรม AURA-Hunter แท็บบันทึกภารกิจ แสดงโควตาโมเดล Gemini และ Claude พร้อมกราฟความเร็ว TPS แบบเรียลไทม์',
      caption: 'แท็บบันทึกภารกิจ: ดูโควตาคงเหลือรายบัญชี เวลารีเซ็ต และกราฟ TPS แบบเรียลไทม์',
    },
    stats: {
      src: 'assets/screenshots/hud-stats.png',
      alt: 'หน้าจอโปรแกรม AURA-Hunter แท็บคลังสถิติภาคสนาม แสดงยอด Input, Output, Cache Efficiency และกราฟ 7 วัน',
      caption: 'แท็บคลังสถิติภาคสนาม: สรุป Token 7 วัน, Cache Efficiency และกราฟแยกตามโมเดล',
    },
    chat: {
      src: 'assets/screenshots/hud-chat.png',
      alt: 'หน้าจอโปรแกรม AURA-Hunter แท็บคุยกับออร่า พร้อมคำถามด่วนและคำตอบโควตาจริงจากเครื่อง',
      caption: 'แท็บคุยกับออร่า: เชื่อมต่อ 13 ค่าย AI พร้อมแนบ Telemetry จริงและโหมด Offline Fallback',
    },
    pet: {
      src: 'assets/screenshots/hud-pet.png',
      alt: 'หน้าจอโปรแกรม AURA-Hunter แท็บ Hunter x Pet แสดงบัตรฮันเตอร์ โหมดแอป และโหมดมาสคอตบน Taskbar',
      caption: 'แท็บ Hunter x Pet: บัตรฮันเตอร์ EXP, โหมดแอป 3 แบบ และโหมดมาสคอต 6 แบบบน Taskbar',
    },
  };

  const ALLOWED_SHOT_PREFIX = 'assets/screenshots/';
  const GITHUB_RELEASES_API = 'https://api.github.com/repos/bom-sudo/antigravity-usage-monitor/releases/latest';
  const ALLOWED_DOWNLOAD_PREFIX = 'https://github.com/bom-sudo/antigravity-usage-monitor/releases/download/';

  // ================= 1. THEME SWITCHER =================
  const themeButtons = Array.from(document.querySelectorAll('[data-theme-choice]'));
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(themeId, persist) {
    const safeTheme = ALLOWED_THEMES.has(themeId) ? themeId : 'forest';
    document.body.dataset.theme = safeTheme;
    if (themeMeta) {
      themeMeta.setAttribute('content', THEME_COLORS[safeTheme]);
    }
    for (const btn of themeButtons) {
      const isSelected = btn.dataset.themeChoice === safeTheme;
      btn.setAttribute('aria-pressed', String(isSelected));
    }
    if (persist) {
      try {
        window.localStorage.setItem('aura-hunter-site-theme', safeTheme);
      } catch {
        // Ignore storage restrictions in private browsing
      }
    }
  }

  try {
    const saved = window.localStorage.getItem('aura-hunter-site-theme');
    if (saved && ALLOWED_THEMES.has(saved)) {
      applyTheme(saved, false);
    }
  } catch {
    // Default theme remains forest
  }

  for (const btn of themeButtons) {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.themeChoice, true);
    });
  }

  // ================= 2. MOBILE MENU DRAWER =================
  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');

  function setMenuOpen(open) {
    if (!menuToggle || !mobileDrawer) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    mobileDrawer.hidden = !open;
  }

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const currentlyOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!currentlyOpen);
    });

    for (const link of mobileDrawer.querySelectorAll('a')) {
      link.addEventListener('click', () => setMenuOpen(false));
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  // ================= 3. HERO INTERACTIVE 4-TAB PREVIEW =================
  const previewTabs = Array.from(document.querySelectorAll('[data-preview-tab]'));
  const previewImg = document.getElementById('heroPreviewImg');
  const previewCaption = document.getElementById('heroPreviewCaption');

  function activatePreviewTab(tabKey) {
    const entry = Object.prototype.hasOwnProperty.call(HERO_TABS, tabKey) ? HERO_TABS[tabKey] : null;
    if (!entry || !previewImg || !previewCaption) return;

    previewImg.setAttribute('src', entry.src);
    previewImg.setAttribute('alt', entry.alt);
    previewCaption.textContent = entry.caption;

    for (const tab of previewTabs) {
      const selected = tab.dataset.previewTab === tabKey;
      tab.setAttribute('aria-selected', String(selected));
      tab.setAttribute('tabindex', selected ? '0' : '-1');
    }
  }

  for (let i = 0; i < previewTabs.length; i += 1) {
    const tab = previewTabs[i];
    tab.addEventListener('click', () => activatePreviewTab(tab.dataset.previewTab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      const nextIndex = (i + delta + previewTabs.length) % previewTabs.length;
      const nextTab = previewTabs[nextIndex];
      activatePreviewTab(nextTab.dataset.previewTab);
      nextTab.focus();
    });
  }

  // ================= 4. SCREENSHOT GALLERY FILTERS =================
  const filterButtons = Array.from(document.querySelectorAll('[data-gallery-filter]'));
  const galleryCards = Array.from(document.querySelectorAll('#galleryGrid .gallery-card'));

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      const chosen = btn.dataset.galleryFilter || 'all';
      for (const b of filterButtons) {
        b.setAttribute('aria-pressed', String(b === btn));
      }
      for (const card of galleryCards) {
        const categories = (card.dataset.category || '').split(/\s+/);
        card.hidden = chosen !== 'all' && !categories.includes(chosen);
      }
    });
  }

  // ================= 5. ACCESSIBLE LIGHTBOX DIALOG =================
  const lightbox = document.getElementById('lightboxDialog');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxDesc = document.getElementById('lightboxDesc');
  const lightboxClose = document.getElementById('lightboxClose');
  let lastFocusedTrigger = null;

  function isSafeShotPath(value) {
    return (
      typeof value === 'string' &&
      value.startsWith(ALLOWED_SHOT_PREFIX) &&
      value.endsWith('.png') &&
      !value.includes('..') &&
      !value.includes('\\')
    );
  }

  function openLightbox(trigger) {
    if (!lightbox || !lightboxImg || !lightboxTitle || !lightboxDesc) return;
    const src = trigger.dataset.lightboxSrc || '';
    if (!isSafeShotPath(src)) return;

    lastFocusedTrigger = trigger;
    lightboxImg.setAttribute('src', src);
    lightboxImg.setAttribute('alt', trigger.dataset.lightboxTitle || 'ตัวอย่างหน้าจอโปรแกรม AURA-Hunter');
    lightboxTitle.textContent = trigger.dataset.lightboxTitle || 'ตัวอย่างหน้าจอ';
    lightboxDesc.textContent = trigger.dataset.lightboxDesc || '';

    if (typeof lightbox.showModal === 'function') {
      lightbox.showModal();
    } else {
      lightbox.setAttribute('open', '');
    }
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    if (typeof lightbox.close === 'function' && lightbox.open) {
      lightbox.close();
    } else {
      lightbox.removeAttribute('open');
    }
    if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
      lastFocusedTrigger.focus();
    }
  }

  for (const trigger of document.querySelectorAll('.gallery-trigger')) {
    trigger.addEventListener('click', () => openLightbox(trigger));
  }

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }

  if (lightbox) {
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });
    lightbox.addEventListener('close', () => {
      if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
        lastFocusedTrigger.focus();
      }
    });
  }

  // ================= 6. COPY POWERSHELL COMMANDS =================
  const copyStatus = document.getElementById('copyStatus');
  let copyTimer = null;

  async function copyCommandText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.className = 'skip-link';
    document.body.appendChild(helper);
    helper.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(helper);
    return copied;
  }

  for (const btn of document.querySelectorAll('[data-copy-target]')) {
    btn.addEventListener('click', async () => {
      const targetId = btn.dataset.copyTarget;
      const codeEl = targetId ? document.getElementById(targetId) : null;
      if (!codeEl) return;

      const text = codeEl.textContent || '';
      try {
        await copyCommandText(text);
        const originalText = btn.textContent;
        btn.textContent = 'คัดลอกแล้ว';
        if (copyStatus) {
          copyStatus.textContent = 'คัดลอกคำสั่งแล้ว วางใน PowerShell ได้เลย';
        }
        window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(() => {
          btn.textContent = originalText;
          if (copyStatus) copyStatus.textContent = '';
        }, 2400);
      } catch {
        if (copyStatus) {
          copyStatus.textContent = 'คัดลอกอัตโนมัติไม่ได้ ลากคลุมคำสั่งแล้วกด Ctrl+C แทน';
        }
      }
    });
  }

  // ================= 7. PROGRESSIVE GITHUB RELEASE ENHANCEMENT =================
  async function syncLatestRelease() {
    const heroBtn = document.getElementById('heroDownloadBtn');
    const heroLabel = document.getElementById('heroDownloadLabel');
    const cardBtn = document.getElementById('cardDownloadBtn');
    const cardLabel = document.getElementById('cardDownloadLabel');
    const releaseMeta = document.getElementById('releaseMeta');
    const cardMeta = document.getElementById('cardDownloadMeta');

    if (!heroBtn || !cardBtn || typeof window.fetch !== 'function') return;

    try {
      const res = await window.fetch(GITHUB_RELEASES_API, {
        method: 'GET',
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) return;

      const data = await res.json();
      const rawTag = typeof data?.tag_name === 'string' ? data.tag_name.trim() : '';
      const safeTag = /^v?[0-9A-Za-z._-]{1,32}$/.test(rawTag) ? rawTag : '';
      const assets = Array.isArray(data?.assets) ? data.assets : [];
      const exeAsset = assets.find(
        (item) =>
          typeof item?.browser_download_url === 'string' &&
          item.browser_download_url.startsWith(ALLOWED_DOWNLOAD_PREFIX) &&
          item.browser_download_url.toLowerCase().endsWith('.exe')
      );

      if (exeAsset) {
        heroBtn.setAttribute('href', exeAsset.browser_download_url);
        cardBtn.setAttribute('href', exeAsset.browser_download_url);
        const sizeMb =
          typeof exeAsset.size === 'number' && exeAsset.size > 0
            ? `${Math.round(exeAsset.size / (1024 * 1024))} MB`
            : '~113 MB';
        const verLabel = safeTag ? ` (${safeTag})` : '';
        if (heroLabel) heroLabel.textContent = `ดาวน์โหลด AURA-Hunter.exe${verLabel}`;
        if (cardLabel) cardLabel.textContent = `ดาวน์โหลด AURA-Hunter.exe${verLabel} (${sizeMb})`;
        if (releaseMeta) {
          releaseMeta.textContent = `เวอร์ชันล่าสุด ${safeTag || 'v1.0.0'} · ไฟล์ Portable .exe (${sizeMb}) · รองรับ Windows 10 / 11 (64-bit)`;
        }
        if (cardMeta) {
          cardMeta.textContent = `Windows 10 / 11 (64-bit) · ไฟล์เดี่ยวขนาด ${sizeMb} · ใบอนุญาต MIT`;
        }
      }
    } catch {
      // Offline or no published GitHub Release yet — static fallback links remain active
    }
  }

  syncLatestRelease();
})();
