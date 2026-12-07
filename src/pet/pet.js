
const canvas = document.querySelector('canvas');
const screenCtx = canvas.getContext('2d', { willReadFrequently: true });
let ctx = screenCtx; // buildSheet สลับไปวาดบนแคนวาสชั่วคราว
const speech = document.querySelector('#speech');
const modeButton = document.querySelector('#mode');
const colors = { aura: ['#5b3b8c','#e9c46a'], aster: ['#317c69','#f5ca75'], ren: ['#63549d','#aef3ff'], suna: ['#aa5637','#ffe991'] };
const poses = ['idle','walk','run','jump','fall','sit','sleep','dragged','climb','greet','aura','flare','nova'];
let frame, hit = false, pressed, moved, lastTap = 0;
let sprite, loading = false, retryAt = 0;
const spriteKey = ({ skin, revision }) => skin === 'custom' ? `custom:${revision}` : skin;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = { x: 0, y: 0, tilt: 0, stretch: 0, lastTime: 0 };
let poseStarted = 0, reactionStarted = -Infinity;

function moveSprite(pose, now) {
  const t = (now - poseStarted) / 1000;
  const step = Math.sin(t * Math.PI * (pose === 'run' ? 7 : 4));
  const breath = Math.sin(t * 3);
  let x = 0, y = breath * 1.8, tilt = breath * .026, stretch = breath * .025;

  if (pose === 'walk' || pose === 'run' || pose === 'climb') {
    const running = pose === 'run';
    x = step * (running ? 3 : 1.5);
    y = -Math.abs(step) * (running ? 7 : 4);
    tilt = (running ? .08 : .02) + step * .055;
    stretch = Math.cos(t * Math.PI * (running ? 14 : 8)) * .065;
  } else if (pose === 'sleep' || pose === 'sit') {
    y = 0;
    tilt = breath * .019;
    stretch = breath * .043;
  } else if (pose === 'jump' || pose === 'fall') {
    tilt = pose === 'jump' ? -.12 : .12;
    stretch = pose === 'jump' ? .09 : -.065;
  } else if (pose === 'dragged' || pose === 'greet') {
    tilt = Math.sin(t * 11) * .11;
    y = -Math.abs(Math.sin(t * 8)) * 4;
  } else if (['aura', 'flare', 'nova'].includes(pose)) {
    tilt = Math.sin(t * 15) * .043;
    y = -Math.abs(Math.sin(t * 9)) * 5;
    stretch = Math.sin(t * 15) * .043;
  }

  const reaction = (now - reactionStarted) / 550;
  if (reaction < 1) {
    const arc = Math.sin(Math.PI * reaction);
    y -= Math.abs(Math.sin(reaction * Math.PI * 1.6)) * 9 * arc;
    tilt += Math.sin(reaction * Math.PI * 3) * .16 * arc;
    stretch += Math.sin(reaction * Math.PI * 4 - 1) * .12 * arc;
  }

  const follow = 1 - Math.exp(-Math.min(48, now - motion.lastTime) / 27);
  motion.lastTime = now;
  motion.x += (x - motion.x) * follow;
  motion.y += (y - motion.y) * follow;
  motion.tilt += (tilt - motion.tilt) * follow;
  motion.stretch += (stretch - motion.stretch) * follow;
  ctx.translate(motion.x, 26 + motion.y);
  ctx.rotate(motion.tilt);
  ctx.scale(1 - motion.stretch * .7, 1 + motion.stretch);
  ctx.translate(0, -26);
}
function ellipse(x,y,rx,ry,fill) {
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function line(x,y,a,b,fill,width) {
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(a,b);
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}
function shape(points, fill) {
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function mascot(pose, skin, t) {
  const [coat, trim] = colors[skin] || colors.aster;
  const walk = pose === 'run' || pose === 'walk' || pose === 'climb';
  const low = pose === 'sit' || pose === 'sleep';
  const air = ['jump','fall','dragged'].includes(pose);
  const wave = ['greet','aura','flare','nova'].includes(pose);
  const phase = t * (pose === 'run' ? 19 : 11);
  const stride = walk ? Math.sin(phase) * (pose === 'run' ? 14 : 9) : 0;
  ctx.translate(0,low ? 15 : walk ? -Math.abs(Math.sin(phase)) * 4 : Math.sin(t * 3) * 2);
  if (air) ctx.rotate(Math.sin(t*6) * .12);
  if (pose === 'sleep') ctx.rotate(-.21);
  line(-9,3,-12 + stride,low ? 16 : air ? 15 : 27,'#182830',12);
  line(9,3,12 - stride,low ? 17 : air ? 18 : 27,'#182830',12);
  ellipse(-10 + stride,low ? 17 : air ? 16 : 30,9,5,trim);
  ellipse(14 - stride,low ? 18 : air ? 19 : 30,9,5,trim);
  line(-15,-11,-24 - stride*.22,air ? -20 : 4,coat,11);
  const handY = wave || pose === 'climb' ? -24 + Math.sin(t*13)*5 : air ? -13 : 5;
  line(15,-12,25 + stride*.22,handY,coat,11);
  ellipse(26 + stride*.22,handY,5,5,'#eeb996');
  shape([[-17,-18],[16,-18],[20,9],[-19,9]],'#14272d');
  shape([[-14,-17],[13,-17],[17,6],[-16,6]],coat);
  line(0,-14,0,6,trim,2);
  ellipse(0,-8,5,5,trim);
  ellipse(0,-8,2,2,'#305451');
  ellipse(-21,-33,5,7,'#eeb996');
  ellipse(20,-33,5,7,'#eeb996');
  ellipse(0,-34,22,21,'#162932');
  ellipse(0,-32,19,17,'#f4c4a0');
  shape([[-23,-35],[-24,-48],[-16,-57],[-20,-66],[-6,-60],[5,-68],[12,-61],[24,-62],[20,-51],[23,-35],[13,-48],[1,-42],[-9,-48],[-17,-36]],'#20343c');
  shape([[-19,-49],[-10,-58],[5,-61],[13,-55],[20,-57],[13,-51],[0,-48],[-9,-51]],coat);
  const blink = pose === 'sleep' || Math.sin(t * 1.65) > .989;
  for (const x of [-8,8]) {
    ellipse(x,-32,3,blink ? 1 : 4,'#15242c');
    if (!blink) ellipse(x+1,-33,1,1,'#fff');
  }
  ctx.beginPath();
  ctx.arc(1,-26,4,.15,Math.PI-.15);
  ctx.strokeStyle = '#943f43';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const drift = Math.sin(t*5)*4;
  ellipse(-33,-16+drift,7,6,trim);
  shape([[-39,-19+drift],[-37,-26+drift],[-33,-20+drift],[-28,-25+drift],[-27,-17+drift]],trim);
  ellipse(-31,-17+drift,1,1.5,'#17242b');
}
function drawSprite(pose, t) {
  const { image, cols, rows, fps } = sprite;
  const elapsed = Math.floor(t * fps);
  let row = poses.indexOf(pose);
  let col = elapsed % cols;
  if (cols === 3 && rows === 2) {
    const index = ({ idle: elapsed % 2, walk: 2 + elapsed % 2, run: 2 + elapsed % 2,
      jump: 4, fall: 4, dragged: 4, aura: 5, flare: 5, nova: 5 })[pose] ?? 0;
    col = index % cols;
    row = Math.floor(index / cols);
  } else if (row >= rows || row < 0) return false;
  const w = image.width / cols, h = image.height / rows;
  const scale = Math.min(108/w,108/h);
  ctx.drawImage(image,col*w,row*h,w,h,-w*scale/2,32-h*scale,w*scale,h*scale);
  return true;
}
async function loadSprite(key) {
  loading = true;
  try {
    const info = await hunter.command('sprite');
    if (!info) return;
    const image = new Image();
    image.src = info.data;
    await image.decode();
    if (spriteKey(frame) === key) sprite = { ...info, image };
  } catch { /* Draw the built-in fallback until the image is available. */ }
  finally {
    loading = false;
    retryAt = spriteKey(frame) === key ? performance.now() + 2000 : 0;
  }
}
// ตัวเลขสุ่มแบบคงที่ต่อ seed เพื่อให้สายฟ้ากระตุกเป็นจังหวะแต่ไม่สั่นทุกเฟรม
const noise = seed => { const v = Math.sin(seed * 12.9898) * 43758.5453; return v - Math.floor(v); };
// ออร่าแยกตามสายเน็น: rise = เปลวพลังพุ่งขึ้น, orbs = ลูกพลังแผ่ออก, spark = สายฟ้า,
// leaf = ใบไม้โคจร, chain = โซ่วนรอบตัว, prism = ประกายหลากสี
function aura(x,y,color,fx,pose,t) {
  const active = ['aura','flare','nova'].includes(pose);
  const power = pose === 'nova' ? 1.45 : active ? 1 : .55;
  ctx.save();
  ctx.globalAlpha = active ? .82 : .4;
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  if (active) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
  }
  switch (fx) {
    case 'rise': {
      const n = Math.round(9 * power);
      for (let i = 0; i < n; i++) {
        const life = (t * 1.1 + i * .37) % 1;
        const px = x + (noise(i) - .5) * 70 + Math.sin(t * 4 + i) * 3;
        const py = y + 42 - life * 82 * power;
        ctx.globalAlpha = (active ? .85 : .45) * (1 - life);
        ctx.beginPath();
        ctx.ellipse(px, py, 3.2 * (1 - life) + 1, 7 * (1 - life) + 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'orbs': {
      const n = Math.round(10 * power);
      for (let i = 0; i < n; i++) {
        const life = (t * .8 + i / n) % 1;
        const turn = i * 2.4;
        const r = 18 + life * 50 * Math.min(power, 1.2);
        ctx.globalAlpha = (active ? .9 : .5) * (1 - life);
        ctx.beginPath();
        ctx.arc(x + Math.cos(turn) * r, y + Math.sin(turn) * r * .8, 4 * (1 - life) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'spark': {
      const n = active ? 4 : 2;
      const beat = Math.floor(t * 11);
      ctx.lineWidth = active ? 2 : 1.3;
      for (let i = 0; i < n; i++) {
        const start = noise(beat + i * 7) * Math.PI * 2;
        ctx.beginPath();
        for (let k = 0; k <= 6; k++) {
          const a = start + k * .22;
          const r = 40 + (noise(beat * 3 + i * 11 + k) - .5) * 14;
          const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .85;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      break;
    }
    case 'leaf': {
      const n = Math.round(6 * power);
      for (let i = 0; i < n; i++) {
        const turn = i * Math.PI * 2 / n + t * (active ? 1.8 : .7);
        const r = 44 + Math.sin(t * 2 + i) * 4;
        ctx.save();
        ctx.translate(x + Math.cos(turn) * r, y + Math.sin(turn) * r * .55);
        ctx.rotate(turn + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.quadraticCurveTo(5, 0, 0, 6);
        ctx.quadraticCurveTo(-5, 0, 0, -6);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'chain': {
      const n = Math.round(12 * Math.min(power, 1.2));
      ctx.lineWidth = 1.6;
      for (let i = 0; i < n; i++) {
        const turn = i * Math.PI * 2 / n - t * (active ? 1.4 : .5);
        ctx.save();
        ctx.translate(x + Math.cos(turn) * 46, y + 6 + Math.sin(turn) * 22);
        ctx.rotate(turn + Math.PI / 2 + (i % 2) * .6);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    default: { // prism / สายพิเศษ
      const n = Math.round(14 * power);
      for (let i = 0; i < n; i++) {
        const turn = i * Math.PI * 2 / n + t * (active ? 1.6 : .6);
        const r = 38 + Math.sin(t * 3 + i * 1.7) * 9;
        ctx.fillStyle = `hsl(${(i * 47 + t * 140) % 360} 90% 72%)`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(turn) * r, y + Math.sin(turn) * r * .8, active ? 2.6 : 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (active) {
    ctx.globalAlpha = .18 + Math.sin(t * 6) * .06;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 40 * power, 52 * power, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
// คาบของแต่ละท่า (วินาที) ใช้เลือกเวลาหกจังหวะให้วนได้พอดีในสไปรต์ชีต
const cycle = { walk: Math.PI * 2 / 11, run: Math.PI * 2 / 19, climb: Math.PI * 2 / 11,
  greet: Math.PI * 2 / 13, aura: Math.PI * 2 / 13, flare: Math.PI * 2 / 13, nova: Math.PI * 2 / 13 };
// เรียกจาก main process: วาดมาสคอตในตัวทุกท่าลงชีต 6 คอลัมน์ × 13 แถว (ตามลำดับ poses) แล้วคืน data URL ของ PNG
function buildSheet(skin, cols = 6, cell = 128) {
  const sheet = document.createElement('canvas');
  sheet.width = cols * cell;
  sheet.height = poses.length * cell;
  const previous = ctx;
  ctx = sheet.getContext('2d');
  try {
    poses.forEach((pose, row) => {
      for (let col = 0; col < cols; col++) {
        const t = (cycle[pose] || Math.PI * 2 / 3) * col / cols;
        ctx.save();
        ctx.translate(col * cell + cell / 2, row * cell + 92);
        mascot(pose, skin, t);
        ctx.restore();
      }
    });
  } finally { ctx = previous; }
  return sheet.toDataURL('image/png');
}
hunter.update(data => {
  const key = spriteKey(data);
  if (!frame || spriteKey(frame) !== key) {
    sprite = null;
    retryAt = 0;
  }
  if (data.pose !== frame?.pose) {
    poseStarted = performance.now();
    if (data.pose === 'jump') window.companionSound.play('jump', { gain: .55 });
    if (frame?.pose === 'fall' && ['idle', 'walk', 'run', 'sit'].includes(data.pose)) {
      window.companionSound.play('land', { gain: .65 });
    }
    if (['aura', 'flare', 'nova'].includes(data.pose)) window.companionSound.play('aura');
  }
  frame = data;
  if (!sprite && !loading && performance.now() >= retryAt) loadSprite(key);
});
// จำกัดเฟรมเรต: ~25 fps ขณะเคลื่อนไหว, 15 fps ขณะยืน/นั่ง/หลับ เพื่อลดการใช้ CPU/GPU
let lastPaint = 0;
function render(now) {
  const calm = frame && ['idle', 'sit', 'sleep'].includes(frame.pose) && !frame.cursor && !pressed;
  if (frame && now - lastPaint >= (calm ? 64 : 38)) {
    lastPaint = now;
    const { pose, dir, skin, color, fx, font, cursor, message, mode, modeLabel } = frame;
    if (font && document.body.style.fontFamily !== font) document.body.style.fontFamily = font;
    const t = now/1000;
    speech.textContent = message;
    if (modeButton.dataset.mode !== mode) {
      modeButton.dataset.mode = mode;
      modeButton.textContent = modeLabel;
      modeButton.setAttribute('aria-label', 'เปลี่ยนโหมดมาสคอต ขณะนี้ ' + modeLabel);
    }
    ctx.clearRect(0,0,144,144);
    ctx.save();
    ctx.translate(72,92);
    ctx.scale(dir,1);
    if (!reducedMotion.matches) moveSprite(pose, now);
    const poseTime = reducedMotion.matches ? 0 : Math.max(0, now - poseStarted) / 1000;
    if (!sprite || !drawSprite(pose,poseTime)) mascot(pose,skin,poseTime);
    ctx.restore();
    const next = Boolean(cursor && (document.elementFromPoint(...cursor) === modeButton ||
      ctx.getImageData(cursor[0],cursor[1],1,1).data[3] >= 55));
    if (next !== hit) { hit = next; if (!pressed) hunter.pointer('hit',hit); }
    aura(72,77,color,fx,pose,t);
  }
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
modeButton.onclick = () => {
  window.companionSound.play('mode', { gesture: true });
  reactionStarted = performance.now();
  hunter.pointer('mode');
};
modeButton.oncontextmenu = event => { event.preventDefault(); hunter.pointer('menu'); };
canvas.oncontextmenu = event => { event.preventDefault(); hunter.pointer('menu'); };
canvas.onpointerdown = event => {
  if (event.button !== 0 || !hit) return;
  pressed = [event.screenX,event.screenY];
  moved = false;
  canvas.setPointerCapture(event.pointerId);
  hunter.pointer('start');
};
canvas.onpointermove = event => {
  if (!pressed) return;
  if (!moved && Math.hypot(event.screenX-pressed[0],event.screenY-pressed[1]) > 4) {
    moved = true;
    window.companionSound.play('lift', { gesture: true });
  }
  if (moved) hunter.pointer('move');
};
function release() {
  if (!pressed) return;
  pressed = null;
  hunter.pointer('end'); hunter.pointer('hit',hit);
}
canvas.onpointercancel = release;
canvas.onlostpointercapture = release;
canvas.onpointerup = () => {
  if (!pressed) return;
  release();
  if (moved) return;
  const now = performance.now();
  reactionStarted = now;
  if (lastTap && now-lastTap < 390) {
    hunter.pointer('double');
    lastTap = 0;
  } else {
    window.companionSound.play('greet', { gesture: true });
    hunter.pointer('tap');
    lastTap = now;
  }
};

