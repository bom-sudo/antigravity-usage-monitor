'use strict';

// Hunter x Pet — แท็บที่ 3 ในหน้าต่างหลักของ AURA-Hunter
(() => {
  const api = window.cyberHud;
  const $ = (id) => document.getElementById(id);
  const command = (name, data) => api.petCommand(name, data);
  const status = (message) => { $('petStatus').textContent = message; };
  const error = (err) => status(String(err?.message || err).replace(/^Error invoking remote method .*?: Error: /, ''));
  let current = null;
  let lastRevision;
  let ritual = null;
  const RITUAL = 1400;
  const REVEAL = 2600;

  // ---------- เปลี่ยนแท็บ ----------
  function openPage(page) {
    const button = document.querySelector(`.journal-nav button[data-page="${page}"]`);
    if (button) button.click();
  }
  api.onOpenPage(openPage);

  // ---------- บัตรฮันเตอร์ / โหมด ----------
  function buttonRow(box, name, list, value) {
    if (box.childElementCount !== Object.keys(list).length) {
      box.replaceChildren(...Object.entries(list).map(([id, label]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.value = id;
        button.textContent = label;
        button.addEventListener('click', () => command(name, id).then(sync).catch(error));
        return button;
      }));
    }
    for (const button of box.children) {
      button.setAttribute('aria-pressed', String(button.dataset.value === value));
    }
  }

  function sync(state) {
    if (!state) return;
    current = state;
    lastRevision = state.custom?.revision;
    $('petName').textContent = state.skins[state.skin]?.[0] || 'สกินของฉัน';
    $('petPanel').dataset.skin = state.skin; // ออร่ามีรูปอนิเมะบนบัตร สกินอื่นแสดงตราเข็มทิศ
    $('petStars').textContent = '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars) + ' · ' + state.stars + ' ดาว';
    $('petXp').max = state.stars === 1 ? 100 : 300;
    $('petXp').value = state.xp;
    $('petExp').textContent = state.xp + ' EXP' + (state.stars < 3 ? ' · ดาวถัดไปที่ ' + $('petXp').max : ' · ระดับสูงสุด');
    $('petQuests').textContent =
      'เดินทางร่วมกัน ' + Math.min(15, state.minutes) + '/15 นาที · +20 EXP\n' +
      'คุยกับออร่า ' + Math.min(5, state.chats) + '/5 ครั้ง · +20 EXP\n' +
      '2 EXP ต่อนาทีที่มาสคอตอยู่บนจอ · 8 EXP ต่อคำตอบแชท';
    $('petFlare').disabled = state.stars < 2;
    $('petNova').disabled = state.stars < 3;
    const [type, color, effect] = state.nen[state.nenIndex];
    if (!ritual) $('petResult').textContent = state.divined ? type + ' · ' + effect : 'ยังไม่ได้ทดสอบสายเน็น';
    $('petPanel').style.setProperty('--nen', state.divined ? color : '#a3e6a9');
    buttonRow($('petViews'), 'view', state.views, state.view);
    buttonRow($('petModes'), 'mode', state.modes, state.mode);
  }

  function fillSettings(state) {
    $('petSkin').replaceChildren(...Object.entries(state.skins).map(([id, [name]]) => new Option(name, id)));
    if (state.custom) $('petSkin').add(new Option('สไปรต์ PNG ของฉัน', 'custom'));
    $('petSkin').value = state.skin;
    $('petReminder').value = state.reminder;
    $('petCheer').value = state.cheer;
    $('petTaskbar').checked = state.taskbar !== false;
  }

  // ---------- พิธีแก้วน้ำ (Water Divination) ----------
  const water = $('petWater').getContext('2d');
  water.scale(2, 2);
  const crystalGlass = new Image();
  crystalGlass.src = '../../assets/illustrations/divination-glass.webp';
  const ease = (p) => 1 - Math.pow(1 - Math.min(Math.max(p, 0), 1), 3);
  function glassPath() {
    water.beginPath();
    water.moveTo(31, 21);
    water.quadraticCurveTo(75, 12, 119, 21);
    water.lineTo(105, 100);
    water.quadraticCurveTo(100, 107, 75, 108);
    water.quadraticCurveTo(50, 107, 45, 100);
    water.closePath();
  }
  function leaf(x, y, angle, fill) {
    water.save();
    water.translate(x, y);
    water.rotate(angle);
    water.beginPath();
    water.moveTo(-12, 0); water.quadraticCurveTo(0, -8, 12, 0); water.quadraticCurveTo(0, 8, -12, 0);
    water.fillStyle = fill; water.fill();
    water.strokeStyle = '#1d4d2a'; water.lineWidth = 1;
    water.beginPath(); water.moveTo(-10, 0); water.lineTo(10, 0); water.stroke();
    water.restore();
  }
  let lastWater = 0;
  function drawWater(now) {
    // แท็บไม่ได้เปิด: ตรวจซ้ำทุกครึ่งวินาทีแทนการปลุกทุกเฟรม · เปิดอยู่: วาดไม่เกิน 30 fps
    if (document.body.dataset.page !== 'pet' || document.body.classList.contains('mini-mode')) {
      setTimeout(() => requestAnimationFrame(drawWater), 500);
      return;
    }
    requestAnimationFrame(drawWater);
    if (now - lastWater < 31) return;
    lastWater = now;
    const t = now / 1000;
    const tested = current?.divined || ritual;
    const [, color, , fx] = current ? current.nen[current.nenIndex] : [0, '#a3e6a9', 0, ''];
    let p = 1;
    let charging = 0;
    if (ritual) {
      const age = now - ritual.start;
      charging = age < RITUAL ? age / RITUAL : 0;
      p = age < RITUAL ? 0 : ease((age - RITUAL) / REVEAL);
      if (age > RITUAL + REVEAL) {
        ritual = null;
        sync(current);
      }
    }
    const effect = tested ? fx : '';
    water.clearRect(0, 0, 150, 126);
    const artworkReady = crystalGlass.complete && crystalGlass.naturalWidth > 0;
    if (artworkReady) water.drawImage(crystalGlass, 25, 5, 100, 116);
    let level = 62;
    if (effect === 'rise') level -= 40 * p;
    water.save();
    glassPath(); water.clip();
    water.globalAlpha = 0.76;
    const liquid = water.createLinearGradient(0, level, 0, 113);
    liquid.addColorStop(0, '#52cdd4');
    liquid.addColorStop(.35, '#197c9a');
    liquid.addColorStop(1, '#0d455d');
    water.fillStyle = liquid;
    const liquidPath = new Path2D();
    liquidPath.moveTo(25, level);
    for (let x = 25; x <= 125; x += 4) liquidPath.lineTo(x, level + Math.sin(t * 3 + x / 9) * 1.5);
    liquidPath.lineTo(125, 126); liquidPath.lineTo(25, 126); liquidPath.closePath();
    water.fill(liquidPath);
    if (effect === 'orbs' || effect === 'prism') {
      water.globalAlpha = 0.7 * p;
      water.fillStyle = effect === 'prism' ? `hsl(${(t * 90) % 360} 60% 45%)` : color;
      water.fill(liquidPath);
    }
    water.globalAlpha = 1;
    water.beginPath();
    water.ellipse(75, level, 44 - (level - 21) * .17, 4, 0, 0, 2 * Math.PI);
    water.fillStyle = '#92f4e459';
    water.fill();
    if (effect === 'spark') { // ฟองซ่า = รสน้ำเปลี่ยน
      for (let i = 0; i < 14; i++) {
        const life = (t * 0.9 + i * 0.173) % 1;
        water.globalAlpha = p * (1 - life);
        water.fillStyle = color;
        water.beginPath(); water.arc(49 + (i * 37) % 52, 105 - life * (105 - level), 1.7, 0, Math.PI * 2); water.fill();
      }
    }
    if (effect === 'chain') { // ผลึกก่อตัวในน้ำ
      for (let i = 0; i < 9; i++) {
        const s = 3 + (i % 3) * 1.4;
        const x = 52 + (i * 23) % 46;
        const y = 73 + (i * 17) % 28;
        water.globalAlpha = Math.max(0, Math.min(1, p * 1.4 - i * 0.08));
        water.fillStyle = color;
        water.beginPath(); water.moveTo(x, y - s * 1.6); water.lineTo(x + s, y); water.lineTo(x, y + s * 1.6); water.lineTo(x - s, y); water.closePath(); water.fill();
      }
    }
    water.restore();
    if (!artworkReady) {
      glassPath();
      water.strokeStyle = '#e9d1a0'; water.lineWidth = 2; water.stroke();
    }
    if (effect === 'rise' && p > 0.55) { // น้ำล้นแก้ว
      for (let i = 0; i < 6; i++) {
        const life = (t * 1.3 + i / 6) % 1;
        const side = i % 2 ? 1 : -1;
        water.globalAlpha = (1 - life) * 0.9;
        water.fillStyle = '#7fc8d8';
        water.beginPath(); water.ellipse(75 + side * (44 + life * 7), 30 + life * 88, 2, 3.4, 0, 0, Math.PI * 2); water.fill();
      }
      water.globalAlpha = 1;
    }
    const spin = effect === 'leaf' ? p * 9 + (p >= 1 ? t * 1.5 : 0) : 0;
    const lx = effect === 'leaf' ? 75 + Math.cos(spin) * 16 * p : 75;
    const leafFill = effect === 'prism' ? `hsl(${(t * 140) % 360} 85% 65%)` : '#5fae5a';
    leaf(lx, level - 2 + Math.sin(t * 3) * 1.2, spin + Math.sin(t * 2) * 0.12, leafFill);
    if (charging) { // ออร่าจากมือขณะทำพิธี
      water.globalAlpha = 0.35 + 0.35 * Math.sin(t * 14);
      water.fillStyle = '#fff7df';
      water.shadowColor = '#fff2ce'; water.shadowBlur = 16;
      water.beginPath(); water.ellipse(75, 15, 30 * charging + 8, 7, 0, 0, Math.PI * 2); water.fill();
      water.shadowBlur = 0; water.globalAlpha = 1;
    } else if (tested && p >= 1) {
      water.save();
      water.fillStyle = effect === 'prism' ? `hsl(${(t * 90) % 360} 90% 70%)` : color;
      water.shadowColor = water.fillStyle;
      water.shadowBlur = 7;
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? 116 + i * 2 : 28 - i * 2;
        const y = 25 + i * 22 + Math.sin(t * 2 + i) * 4;
        const size = 2 + (1 + Math.sin(t * 3 + i)) * .75;
        water.globalAlpha = .35 + (1 + Math.sin(t * 3 + i)) * .25;
        water.beginPath();
        water.moveTo(x, y - size); water.lineTo(x + size * .65, y);
        water.lineTo(x, y + size); water.lineTo(x - size * .65, y);
        water.closePath(); water.fill();
      }
      water.restore();
    }
  }
  requestAnimationFrame(drawWater);

  $('petDivine').addEventListener('click', async () => {
    if (ritual) return;
    $('petDivine').disabled = true;
    $('petResult').textContent = 'กำลังส่งออร่าลงในแก้ว…';
    try {
      const result = await command('divine');
      ritual = { start: performance.now() };
      current = result;
      setTimeout(() => { $('petDivine').disabled = false; }, RITUAL + REVEAL);
      setTimeout(() => {
        const [type, , effect] = result.nen[result.nenIndex];
        $('petResult').textContent = type + ' · ' + effect;
      }, RITUAL + 300);
      sync(result);
    } catch (err) {
      error(err);
      $('petDivine').disabled = false;
    }
  });

  // ---------- ท่าพิเศษ / ตั้งค่า ----------
  $('petFlare').addEventListener('click', () => command('special', 2).catch(error));
  $('petNova').addEventListener('click', () => command('special', 3).catch(error));
  $('petConfig').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const result = await command('settings', {
        skin: $('petSkin').value,
        reminder: $('petReminder').value, cheer: $('petCheer').value,
        taskbar: $('petTaskbar').checked,
      });
      fillSettings(result);
      sync(result);
      status('บันทึกการตั้งค่าแล้ว');
    } catch (err) { error(err); }
  });
  $('petAtlas').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const result = await command('import', { cols: $('petCols').value, rows: $('petRows').value, fps: $('petFps').value });
      const changed = result.custom?.revision !== lastRevision;
      fillSettings(result);
      sync(result);
      if (changed) status('นำเข้าสไปรต์แล้ว');
    } catch (err) { error(err); }
  });
  $('petExport').addEventListener('click', async () => {
    try {
      const result = await command('exportSheet');
      if (result?.exported) status('บันทึกแล้ว: ' + result.exported + ' · นำเข้าด้วย 6 คอลัมน์ 13 แถว');
    } catch (err) { error(err); }
  });

  api.onPetStats(sync);
  api.onPetReminder(status);
  // แอปหลักเริ่ม Pet หลังเปิดหน้าต่าง จึงลองดึงสถานะซ้ำจนพร้อม
  (async function load(attempt = 0) {
    const state = await command('state').catch(() => null);
    if (state) { fillSettings(state); sync(state); }
    else if (attempt < 40) setTimeout(() => load(attempt + 1), 250);
  })();
})();
