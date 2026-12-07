
const SIZE = 144;
// [ชื่อสาย, สีออร่า, ผลในแก้วน้ำ, รหัสเอฟเฟกต์ที่ใช้ทั้งแก้วน้ำและออร่ารอบตัวมาสคอต]
const nen = [
  ['สายเสริมพลัง', '#88ed75', 'ระดับน้ำสูงขึ้นจนล้นแก้ว', 'rise'],
  ['สายแผ่พุ่ง', '#49d8ff', 'น้ำเปลี่ยนสี', 'orbs'],
  ['สายเปลี่ยนแปลง', '#ffd36b', 'รสของน้ำเปลี่ยนไปและมีฟองซ่า', 'spark'],
  ['สายควบคุม', '#b096ff', 'ใบไม้หมุนเป็นวง', 'leaf'],
  ['สายแปรสภาพ', '#ff8dab', 'มีผลึกก่อตัวในน้ำ', 'chain'],
  ['สายพิเศษ', '#77ffdb', 'น้ำและใบไม้เปล่งแสงหลากสี', 'prism']
];
const cheers = {
  aura: ['ออร่าอยู่ตรงนี้นะ ภารกิจนี้เราผ่านไปด้วยกัน!', 'เก่งมากเลย ทำต่ออีกนิดแล้วพักดื่มน้ำกันนะ',
    'ลองเลือกงานชิ้นที่เล็กที่สุด แล้วลุยไปทีละก้าว', 'จิ้งจอกน้อยบอกว่าวันนี้โชคดี ไปต่อกันเลย!'],
  aster: ['ภารกิจใหญ่แค่ไหนก็เริ่มจากก้าวแรก ไปต่อกัน', 'โฟกัสให้นิ่งเหมือนฝึกเท็น งานนี้ผ่านแน่',
    'ลองจดสามขั้นถัดไปไว้ จะได้ไม่หลงทาง', 'ทำมาไกลแล้วนะ ดื่มน้ำสักแก้วก่อนลุยต่อ'],
  ren: ['เฮ้ ยังไหวอยู่ใช่ไหม? อีกนิดเดียวเอง!', 'ติดตรงไหนลองมองจากอีกมุมดูสิ',
    'จังหวะดีมาก รักษาความเร็วนี้ไว้', 'ยืดเส้นยืดสายหน่อย แล้ววิ่งต่อกัน'],
  suna: ['ทุกบรรทัดที่เขียนคือแผนที่ที่ชัดขึ้น เก่งมาก', 'ค่อย ๆ ไปก็ถึงนะ ฉันอยู่ตรงนี้',
    'ลองจัดลำดับงาน สำคัญสุดก่อนแล้วค่อยเก็บรายละเอียด', 'หายใจลึก ๆ สักครั้ง ใจเย็นแล้วงานจะไหลเอง']
};
const pick = (list, random = Math.random) => list[Math.floor(random() * list.length) % list.length];
const skins = {
  // ออร่า: ใช้ภาพอนิเมะจาก assets/mascots/frames (รวมเป็น assets/sprites/aura-6x13.png)
  aura: ['ออร่า', '#5b3b8c', '#e9c46a', 'นักล่าสาวฮู้ดม่วงร่าเริง มีจิ้งจอกวิญญาณเป็นคู่หู ช่างสังเกต ชอบชวนออกสำรวจ และคอยเชียร์ให้ไปต่อ'],
  aster: ['แอสเตอร์', '#317c69', '#f5ca75', 'นักสำรวจใจเย็น ช่างสังเกต และช่วยแตกงานให้เป็นขั้นตอน'],
  ren: ['เรน', '#63549d', '#aef3ff', 'นักลาดตระเวนขี้เล่น ตอบกระชับ และชอบชวนลองไอเดียใหม่'],
  suna: ['ซูนะ', '#aa5637', '#ffe991', 'นักทำแผนที่อบอุ่น ให้กำลังใจและคอยช่วยจัดลำดับงาน']
};
const poses = ['idle','walk','run','jump','fall','sit','sleep','dragged','climb','greet','aura','flare','nova'];
// โหมดทั้งหมดของมาสคอต ปุ่มข้างตัวมาสคอตวนตามลำดับนี้ และบัตรฮันเตอร์มีปุ่มเลือกตรงทุกโหมด
const modes = { roam: 'สำรวจ', follow: 'ตามเมาส์', rest: 'พัก', sleep: 'นอน', focus: 'โฟกัส', aura: 'ออร่า' };
// ท่าประจำของโหมดที่ยืนอยู่กับที่
const modePose = { rest: 'sit', sleep: 'sleep', focus: 'idle', aura: 'aura' };
// ฟอนต์ที่เลือกได้ ชุดแรกแนบมากับแอป (รองรับภาษาไทย) ชุดหลังเป็นฟอนต์ระบบของ Windows
const fonts = {
  anuphan: ['Anuphan (แนบมากับแอป)', "Anuphan, 'Leelawadee UI', sans-serif"],
  serif: ['Noto Serif Thai (แนบมากับแอป)', "'Noto Serif Thai', Georgia, serif"],
  guild: ['Cinzel + Anuphan (สไตล์กิลด์)', "Cinzel, Anuphan, serif"],
  mono: ['IBM Plex Mono + Anuphan', "'IBM Plex Mono', Anuphan, monospace"],
  leelawadee: ['Leelawadee UI (Windows)', "'Leelawadee UI', 'Segoe UI', sans-serif"],
  segoe: ['Segoe UI (Windows)', "'Segoe UI', Tahoma, sans-serif"],
  tahoma: ['Tahoma (Windows)', 'Tahoma, sans-serif']
};
const nextMode = mode => Object.keys(modes)[(Object.keys(modes).indexOf(mode) + 1) % Object.keys(modes).length];
const stars = xp => xp >= 300 ? 3 : xp >= 100 ? 2 : 1;
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
// onTaskbar: ยืนเดินบนแถบงานด้านล่าง (เท้าชิดขอบล่างจอ ทับแถบงาน) แทนการยืนบนขอบบนของแถบงาน
function track(display, onTaskbar = false) {
  const b = display.bounds;
  const w = display.workArea;
  const bottomBar = b.y + b.height - (w.y + w.height);
  const floor = onTaskbar && bottomBar > 0
    ? b.y + b.height - 124 - 4
    : w.y + w.height - 124 + clamp(bottomBar - 5, 0, 22);
  return { left: w.x, right: Math.max(w.x, w.x + w.width - SIZE), top: w.y, floor };
}
function endpoint(value) {
  const url = new URL(value);
  const loopback = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))) {
    throw new Error('ใช้ HTTPS หรือ HTTP บน localhost เท่านั้น');
  }
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/(?:\/chat\/completions|\/api\/chat)$/, '');
  url.pathname = url.pathname.replace(/\/$/, '') + (url.pathname.endsWith('/api') ? '/chat' : '/chat/completions');
  if (url.pathname === '/chat/completions') url.pathname = '/v1/chat/completions';
  return url;
}
module.exports = { SIZE, nen, cheers, pick, skins, poses, modes, modePose, fonts, nextMode, stars, clamp, track, endpoint };

