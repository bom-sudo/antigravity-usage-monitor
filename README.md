# Antigravity Cyber-Mascot Monitor · Hunter Field Journal

**Standalone Windows Cyberpunk HUD Desktop Widget** สร้างด้วย Electron สำหรับติดตามโควตาโมเดล AI (Claude Opus, Claude Sonnet, Gemini), ความเร็วการเจนโค้ด (TPS), เวลานับถอยหลังรอบรีเซ็ตโควตา พร้อมน้องมาสคอต AI Cyberpunk (**AURA-01 / น้องกราวิตี้**) ที่เปลี่ยนอารมณ์อัตโนมัติ เด้งเตือนผ่าน Speech Bubble และพิมพ์แชทโต้ตอบผ่าน OpenAI-compatible API / Local LLM (Ollama) ได้ทันทีบนหน้าจอ Windows

---

## Hunter Field Journal สำหรับ Windows

ดับเบิลคลิก **`Hunter\AURA-Hunter.exe`** ไฟล์เดียว ไม่ต้องติดตั้ง แอปเดียวนี้รวม **Antigravity Monitor** และ **Hunter x Pet: Desktop Nen Companion** ไว้ด้วยกัน ใช้ไอคอนเดียวและ System Tray เดียว (ครั้งแรกอาจเปิดช้าเล็กน้อยเพราะต้องแตกไฟล์ลง Temp และ Windows SmartScreen อาจถามก่อนเปิดเพราะไฟล์ไม่ได้เซ็นรับรอง ให้กด More info → Run anyway) แท็บ **บันทึกภารกิจ** แสดงโควตาและกราฟ TPS ส่วนแท็บ **คุยกับออร่า** เปิดบทสนทนา ตั้งค่าแหล่งข้อมูลด้วยปุ่มรูปเฟือง ซอร์สทั้งหมดอยู่ในโฟลเดอร์นี้ (`src/`) เปิด PowerShell ที่รากโปรเจกต์เพื่อใช้คำสั่ง npm

ธีมนี้ใช้สีเขียวป่า ครีม และทอง คู่กับชุดฟอนต์สไตล์สมุดบันทึกนักล่า (**Cinzel** + **Noto Serif Thai** สำหรับหัวข้อ, **Anuphan** สำหรับเนื้อหาและแชทภาษาไทย, **Outfit** สำหรับตัวเลข KPI และ **IBM Plex Mono** สำหรับนาฬิกานับถอยหลังและ Endpoint) รวมถึงใช้ชุดไอคอนลายเส้นจาก **Material Line Icons (`line-md`)** ผ่าน https://icones.js.org/collection/line-md เท่านั้นโดยไม่ใช้อิโมจิ ภาพออร่าทั้งสี่อารมณ์สวมเสื้อนักล่าและเข็มทิศ สำหรับ Prompt สร้างเฟรมด้านล่าง ให้ใช้ออร่าในชุดนักล่าเป็นภาพอ้างอิงและระบุ “forest-green explorer jacket, violet circuit embroidery, amber compass necklace, consistent costume across all frames”.

## คุณสมบัติเด่น (Features)

### 1. หน้าต่างและดีไซน์สไตล์ Cyberpunk HUD
- **Frameless & Transparent Glassmorphism**: หน้าต่างไร้ขอบ พื้นหลังกระจกโปร่งใสโทน `#0B0F19` ตัดกับแสง **Neon Cyan (`#00F0FF`)** และ **Electric Purple (`#A855F7`)**
- **Always-on-Top & Free Drag**: ปักหมุดลอยทับหน้าต่าง IDE / เบราว์เซอร์ได้ตลอดเวลา ลากย้ายตำแหน่งได้อิสระ และจำตำแหน่งล่าสุดอัตโนมัติ
- **Mini-Mode**: กดปุ่มย่อขนาดให้เหลือเฉพาะน้องมาสคอต + หลอดพลังโควตา + ค่า TPS + Countdown (ดับเบิลคลิกที่น้องมาสคอตหรือกดปุ่มขยายเพื่อกลับ Full HUD)
- **System Tray Support**: ย่อเก็บลงถาดมุมขวาล่างของ Windows ได้ พร้อมเมนูคลิกขวาควบคุมด่วน

### 2. ระบบอ่านข้อมูลจริงจาก Antigravity (Real Telemetry Only — Zero Mockup)
- **ไม่มีระบบจำลองข้อมูล (No Mockup)**: แอปพลิเคชันแสดงเฉพาะข้อมูลจริงทั้งหมดและปฏิเสธ Payload จำลองทุกชนิด
- **โหมดอัตโนมัติบนเครื่อง (`antigravity://local`)**:
  - อ่านความเร็ว **TPS จริง**, ค่าเฉลี่ย **AVG / PEAK**, กราฟความเร็วรายรอบ, จำนวน **Input / Output / Cache Tokens** และเวลานับถอยหลังรอบหน้าต่างการใช้งาน 5 ชั่วโมงจากบันทึกจริงใน `%USERPROFILE%\.gemini\antigravity\brain\*\logs\transcript.jsonl` ทันทีที่เปิดโปรแกรม
  - ซิงค์เปอร์เซ็นต์โควตาคงเหลือรายบัญชี (`Gemini`, `Claude / GPT`) อัตโนมัติจากหน้า `Antigravity > Settings > Models` ผ่าน Windows UIAutomation และจดจำค่าจริงล่าสุดไว้ใช้งานต่อเนื่องจนถึงเวลารีเซ็ต
- **รองรับ Local HTTP/RPC Endpoint จริง** (ตั้งค่าได้ในหน้า Settings → API & Data):
  - `antigravity-usage-monitor` Local Standalone Server (เช่น `http://127.0.0.1:8787/api/usage`)
  - Local Proxy `/account-limits` (เช่น `http://127.0.0.1:8080/account-limits`)
  - Antigravity Local Language Server (`GetUserStatus` JSON/Connect-RPC บน `127.0.0.1`)
- **HUD Telemetry Visualizations**:
  - หลอดพลังโควตาแบบ Segmented Neon Power Bar แยกแต่ละโมเดล (`Claude Opus`, `Claude Sonnet`, `Gemini`)
  - กราฟวิ่งเรียลไทม์ (Real-time Canvas Stream) แสดงความเร็ว **Tokens Per Second (TPS)** พร้อมค่าเฉลี่ย (AVG) และจุดสูงสุด (PEAK)
  - นาฬิกานับถอยหลังรอบรีเซ็ตโควตา (`HH:MM:SS`) อัปเดตทุกวินาที

### 3. ระบบมาสคอต 4 อารมณ์ & แชท AI โต้ตอบ
- **4 Transparent PNG Mascot Sprites** (แถมมาให้ครบใน `assets/mascots/` และเปลี่ยนไฟล์ PNG ของตัวเองได้ในหน้า Settings):
  - `happy.png`: โควตาปกติ (`> 50%`)
  - `thinking.png`: กำลังเจนโค้ดความเร็วสูง (`TPS >= 45`) หรือกำลังคิดคำตอบในแชท
  - `warning.png`: โควตาโมเดลใดโมเดลหนึ่งต่ำกว่าเกณฑ์ (`< 20%`)
  - `sleepy.png`: ไม่ได้ใช้งานเกิน 10 นาที (`Idle >= 10m`)
- **32 PNG Animation Frames**: แยกเป็น 4 อารมณ์ อารมณ์ละ 8 เฟรม เล่นวนที่ 8 เฟรมต่อวินาทีทั้ง Full HUD และ Mini-mode เฟรมที่ให้มาขยับด้วยการเลื่อนและเอียงภาพต้นฉบับตามอารมณ์ เมื่อ Windows ตั้งค่าให้ลดการเคลื่อนไหว วิดเจ็ตจะแสดงภาพนิ่ง
- **Auto Speech Bubble Alerts**: เด้งกล่องข้อความเตือนอัตโนมัติเมื่อโควตาใกล้หมด, ใช้ Token หนักเกินไป หรือหายไปนานจนน้องง่วง (คลิกจิ้มตัวมาสคอตเพื่อหยอกล้อและดูสถานะได้ด้วย!)
- **Compact AI Chat Dock**: พิมพ์คุยเรื่องโค้ดหรือถามโควตาได้ทันที เชื่อมต่อ **Ollama**, **LM Studio**, หรือ **OpenAI API** พร้อมฉีดข้อมูล `[LIVE TELEMETRY]` เข้า System Prompt อัตโนมัติ (และมีโหมด **Offline Smart Fallback** ตอบสถานะโควตาได้แม้ยังไม่ได้เปิด Ollama)

---

### 4. Hunter x Pet: Desktop Nen Companion (อยู่ในแอปเดียวกัน)

มาสคอตนักล่าออริจินัล ค่าเริ่มต้นคือ **ออร่า** (สาวฮู้ดม่วงลายเส้นอนิเมะ ใช้เฟรมจาก `assets/mascots/frames` รวมเป็น `assets/sprites/aura-6x13.png`) และเลือกแอสเตอร์ เรน ซูนะ ได้ พร้อมคู่หูจิ๋ว เดินอยู่บนแถบ Taskbar บนหน้าต่างโปร่งใสไร้ขอบ คลิกผ่านพื้นที่ว่างได้

- **คุยกับมาสคอตบนเดสก์ท็อป (แบบ GPT pet):** คลิกที่มาสคอตหนึ่งครั้ง (หรือกด **Ctrl+Shift+Space** / เมนู Tray → คุยกับมาสคอต) จะมีกล่องแชทลอยเหนือหัว พิมพ์แล้วกด Enter มาสคอตจะหยุดยืนรอและตอบตามบุคลิกตัวละคร กด Esc หรือคลิกมาสคอตอีกครั้งเพื่อปิด ดับเบิลคลิก = ปล่อยออร่า · ใช้ผู้ให้บริการ AI เดียวกับ "คุยกับออร่า" แต่ประวัติแยกกัน
- **เดินบน Taskbar:** ค่าเริ่มต้นมาสคอตยืนเดินทับแถบงานด้านล่าง (เท้าชิดขอบล่างจอ) และลอยเหนือ Taskbar เสมอ ปิดได้ที่ **ตั้งค่ามาสคอต → เดินบนแถบงาน** เพื่อกลับไปยืนบนขอบบนของแถบงาน
- **แท็บ Hunter x Pet:** อยู่ในหน้าต่างหลักต่อจาก **บันทึกภารกิจ**, **คุยกับออร่า** และ **คลังสถิติ** (ธีมเดียวกัน ไม่มีหน้าต่างแยก) มีบัตรฮันเตอร์ ปุ่มโหมด พิธีแก้วน้ำ ภารกิจ และตั้งค่ามาสคอต เปิดได้จากแท็บโดยตรง คลิกขวาที่มาสคอต กด **Ctrl+Shift+H** หรือเมนู System Tray
- **คลิก** ทักทาย · **ดับเบิลคลิก** ปล่อยออร่า · **กดค้างแล้วลาก** หิ้วตัวมาสคอต ปล่อยแล้วร่วงลงพื้น · เมื่อกระโดดใกล้หน้าต่างที่ใช้งานอยู่จะเกาะขอบหน้าต่าง
- **โหมดแอป** (ปุ่มในแท็บ Hunter x Pet และใน Tray): **Monitor + Pet**, **Pet อย่างเดียว**, **Monitor อย่างเดียว**
- **โหมดมาสคอต** (ปุ่มข้างตัวมาสคอตกดวน หรือเลือกตรงจากแท็บ Hunter x Pet / Tray):

| โหมด | พฤติกรรม |
| --- | --- |
| สำรวจ | เดิน วิ่ง กระโดด นั่ง งีบ และเกาะขอบหน้าต่างเอง |
| ตามเมาส์ | เดินหรือวิ่งตามแนว Taskbar ไปหาเคอร์เซอร์ |
| พัก / นอน | นั่งพัก / หลับอยู่กับที่ (โหมดนอนงดข้อความให้กำลังใจ) |
| โฟกัส | ยืนนิ่ง งดข้อความให้กำลังใจ แต่ยังเตือนพักสายตา |
| ออร่า | ปล่อยออร่าตามสายเน็นต่อเนื่อง |

- **ทดสอบสายเน็น (พิธีแก้วน้ำ):** แท็บ **ภารกิจเน็น** → **ปล่อยออร่าใส่แก้ว** สุ่มหนึ่งในหกสาย แก้วน้ำแสดงผลตามสาย และออร่ารอบมาสคอตเปลี่ยนทั้งสีและรูปแบบ (เพื่อความบันเทิง)

| สาย | ผลในแก้วน้ำ | ออร่ารอบมาสคอต |
| --- | --- | --- |
| เสริมพลัง | น้ำเพิ่มจนล้น | เปลวพลังพุ่งขึ้น |
| แผ่พุ่ง | น้ำเปลี่ยนสี | ลูกพลังแผ่ออก |
| เปลี่ยนแปลง | รสเปลี่ยน มีฟองซ่า | สายฟ้ากระตุก |
| ควบคุม | ใบไม้หมุนเป็นวง | ใบไม้โคจร |
| แปรสภาพ | ผลึกก่อตัวในน้ำ | โซ่วนรอบตัว |
| พิเศษ | น้ำและใบไม้เปล่งแสงหลากสี | ประกายสีรุ้ง |

- **Hunter Quest & Level:** 2 EXP ต่อนาทีที่มาสคอตอยู่บนจอ, 8 EXP ต่อคำตอบใน **คุยกับออร่า**, โบนัส 20 EXP เมื่อครบ 15 นาทีและครบ 5 บทสนทนา · 100 EXP = 2 ดาว (ปลดล็อกท่า Flare) · 300 EXP = 3 ดาว (ปลดล็อกท่า Nova)
- **แชท:** ใช้แท็บ **คุยกับออร่า** ช่องเดียว (ตั้งค่า Ollama / OpenAI-compatible ที่ Settings → AI Chat) · มาสคอตเตือนพักสายตาทุก 20 นาที และให้กำลังใจทุก 45 นาที (ปรับได้ใน **ตั้งค่ามาสคอต** ใส่ 0 เพื่อปิด)
- **ฟอนต์กล่องข้อความมาสคอต:** ตั้งค่ามาสคอต → ฟอนต์ (ค่าเริ่มต้น Anuphan รองรับภาษาไทย หรือ Noto Serif Thai, Cinzel, IBM Plex Mono, Leelawadee UI, Segoe UI, Tahoma)
- **สไปรต์ PNG ของตัวเอง:** ตั้งค่ามาสคอต → นำเข้าสไปรต์ PNG · แนะนำ **6 คอลัมน์ × 13 แถว** เรียงแถว Idle, Walk, Run, Jump, Fall, Sit, Sleep, Dragged, Climb, Greet, Aura, Flare, Nova (PNG โปร่งใส ไม่เกิน 4096 × 4096 px / 12 MB ช่องเท่ากันทุกช่อง) หรือแบบย่อ 3 × 2 · ตัวอย่างชีตจากมาสคอตในตัวอยู่ที่ `assets/sprites/*-6x13.png` และส่งออกใหม่ได้จากปุ่ม **ส่งออกสไปรต์ตัวอย่าง** · Prompt สำหรับเจนภาพอยู่ใน [SPRITE-PROMPTS.md](SPRITE-PROMPTS.md)
- ความคืบหน้าจากแอป Hunter x Pet รุ่นแยกเดิมถูกย้ายมาให้อัตโนมัติในการเปิดครั้งแรก (ยกเว้น API Key ต้องกรอกใหม่)

---

### 5. คลังสถิติภาคสนาม กราฟโต้ตอบ แจ้งเตือน และเครื่องมือด่วน

- **แท็บคลังสถิติ:** สรุปจาก Transcript จริงบนเครื่อง (`~/.gemini/antigravity/brain/*/.system_generated/logs/transcript.jsonl`) เลือก **วันนี้ / 7 วัน / ทั้งหมด** ได้ แสดง Input, Output, จำนวนรอบ และจำนวนแชท, **Cache Efficiency** = Cache Read ÷ (Input + Cache Read), กราฟแท่ง 7 วันแยกสีตามโมเดล (ชี้เมาส์ดูรายละเอียด) และ 5 แชทล่าสุดพร้อมเวลาทำงานจริง (ไม่นับช่วงทิ้งแชทเกิน 10 นาที) โมเดลหลัก และจำนวน Token อัปเดตเองทุก 30 วินาทีขณะเปิดแท็บ
- **โมเดลที่บัญชีใช้ได้จริง:** กล่อง **agy models** ในแท็บคลังสถิติ ไฮไลต์โมเดลที่ใช้ใน 7 วันล่าสุดและติดป้าย "กำลังใช้" ให้รุ่นล่าสุด
- **คัดลอกรายงานสถานะ:** ปุ่มคลิปบอร์ดในแท็บคลังสถิติ คัดลอกโควตาคงเหลือ เวลารีเซ็ต อัตราการเผา TPS Token จริง และสรุปจาก Transcript เป็นข้อความล้วน
- **กราฟ TPS แบบชี้ดูค่า:** เลื่อนเมาส์บนกราฟความเร็วเพื่อดู TPS, โมเดล, Output Tokens และเวลา HH:MM:SS ของแต่ละรอบ
- **อัตราการเผาโควตาและ ETA:** แอปเก็บเปอร์เซ็นต์จาก `agy usage --json` ไว้ที่ `quota-trend.json` (26 ชั่วโมงล่าสุด) แล้วแสดงใต้แถบโควตา เช่น "ลดลง 6.5%/ชม. · ใช้ได้อีกราว 3.2 ชม." หรือ "รีเซ็ตก่อนหมด" (ต้องมีข้อมูลอย่างน้อย 10 นาที)
- **แจ้งเตือนของ Windows:** Settings → **แจ้งเตือน** ตั้งเกณฑ์ Warning และเกณฑ์วิกฤตได้ เด้งมุมขวาล่างหนึ่งครั้งต่อระดับเมื่อโควตาลดข้ามเกณฑ์ และเมื่อโควตารีเซ็ตกลับมาเกือบ 100% เลือกเปิดเสียงคลิกเบา ๆ หรือให้ออร่าอ่านออกเสียงตอนเข้าโควตาวิกฤตได้ มีปุ่มทดสอบแจ้งเตือน
- **ขนาดและปุ่มลัด:** Settings → Mascot & HUD เลือก **Standard** หรือ **Compact** · **Ctrl+Shift+A** ซ่อน/เรียก HUD · **Ctrl+Shift+M** สลับ Mini-Mode
- **หรี่เมื่อไม่ได้ใช้:** หน้าต่างจางลงเมื่อเมาส์ออกนอกหน้าต่าง และกลับมาชัดทันทีเมื่อชี้กลับ ปรับความเข้มหรือปิดได้
- **ธีม:** Hunter Forest (ค่าเริ่มต้น), Parchment Light, Night Watch

## โครงสร้างโปรเจกต์ (Project Structure)

```text
antigravity-usage-monitor/
├── package.json                    # สคริปต์รัน/ทดสอบ/แพ็กเกจ .exe บน Windows
├── README.md                       # คู่มือติดตั้งและใช้งานทีละขั้นตอน
├── assets/
│   ├── icons/
│   │   └── tray-icon.png           # ไอคอน System Tray & แอป
│   └── mascots/
│       ├── frames/                # 4 โฟลเดอร์อารมณ์ แต่ละโฟลเดอร์มี PNG 01–08
│       ├── happy.png               # มาสคอตอารมณ์ปกติ (PNG พื้นหลังใส)
│       ├── thinking.png            # มาสคอตกำลังใช้ Token สูง / คิดคำตอบ
│       ├── warning.png             # มาสคอตเตือนโควตาต่ำ < 20%
│       └── sleepy.png              # มาสคอตง่วงเมื่อ Idle > 10 นาที
├── SPRITE-PROMPTS.md               # Prompt เจนสไปรต์ชีต Hunter x Pet
├── Hunter/AURA-Hunter.exe          # ไฟล์โปรแกรมเดียวสำหรับใช้งาน (portable)
├── assets/sprites/                 # ตัวอย่างสไปรต์ชีต 6 × 13 ของมาสคอต Hunter x Pet
├── src/pet/                        # Hunter x Pet: core.js, pet-main.js, หน้าต่างมาสคอต pet.html/js/css, foreground.ps1
├── src/renderer/pet-panel.js       # แท็บ Hunter x Pet ในหน้าต่างหลัก
├── src/
│   ├── shared/
│   │   ├── defaults.js             # ค่าเริ่มต้น Settings, Presets และ System Prompt
│   │   ├── normalizer.js           # ตัวแปลง Payload JSON และสถิติ Token จริงให้เป็นมาตรฐานเดียว
│   │   └── mascot-engine.js        # State Machine สลับ 4 อารมณ์ + ระบบ Speech Bubble Alerts
│   ├── main/
│   │   ├── main.js                 # Electron Main Process (Frameless, Transparent, Tray, IPC)
│   │   ├── preload.js              # Secure ContextBridge API สำหรับ Renderer
│   │   ├── local-server.js         # อ่านข้อมูล TPS/Tokens จริงจาก Transcript และโควตา UIAutomation
│   │   ├── read-account-quota.ps1  # สคริปต์อ่านโควตาบัญชีจริงจากหน้า Models & Usage
│   │   ├── settings-store.js       # บันทึก/โหลด Settings ถาวรลง %APPDATA%
│   │   ├── usage-service.js        # ระบบ Poll ข้อมูลจริง (Local Antigravity / HTTP Loopback)
│   │   └── chat-service.js         # เชื่อมต่อ OpenAI-Compatible / Ollama API + ตอบสถิติจริงจากเครื่อง
│   └── renderer/
│       ├── index.html              # โครงสร้าง Full HUD, Mini-Mode และ Settings Modal
│       ├── line-md-icons.js        # คลังไอคอน SVG จาก Material Line Icons (line-md)
│       ├── styles.css              # ดีไซน์ Hunter Field Journal + ฟอนต์ Cinzel / Noto Serif Thai / Anuphan / Outfit / IBM Plex Mono
│       └── app.js                  # UI Controller, Real-time Canvas Graph, Countdown & Chat
└── test/
    └── monitor.test.js             # ชุด Unit & Integration Test (Node built-in test runner)
```

---

## วิธีติดตั้งและรันบน Windows (Step-by-Step)

### สิ่งที่ต้องมีก่อนเริ่ม (Prerequisites)
1. **Windows 10 / Windows 11**
2. **Node.js เวอร์ชัน 20 ขึ้นไป** (แนะนำ LTS หรือ v24) — ดาวน์โหลดได้จาก https://nodejs.org
   ตรวจสอบใน PowerShell ด้วยคำสั่ง:
   ```powershell
   node -v
   npm -v
   ```

### ขั้นตอนที่ 1: ติดตั้ง Dependencies
เปิด PowerShell หรือ Windows Terminal แล้วเข้าไปที่โฟลเดอร์โปรเจกต์:
```powershell
cd d:\demo\antigravity-usage-monitor
npm install
```

### ขั้นตอนที่ 2: รันตัว Desktop Widget
```powershell
npm start
```
หน้าต่าง **Antigravity Cyber-Mascot Monitor** แบบไร้ขอบพื้นหลังใสจะลอยขึ้นที่มุมขวาบนของหน้าจอ Windows ทันที!
- **ลากย้ายตำแหน่ง**: กดลากบริเวณแถบหัวข้อด้านบน หรือบริเวณรอบตัวมาสคอต
- **ย่อเป็น Mini-Mode**: กดปุ่มย่อขนาดมุมขวาบน (หรือคลิกขวาที่ไอคอน System Tray → `Mini-Mode`)

---

## การซิงค์ข้อมูลจริง (Real Telemetry Modes)

### แบบที่ A: โหมดอัตโนมัติบนเครื่อง (`antigravity://local` — ค่าเริ่มต้น)
- แสดงความเร็ว **TPS จริง**, กราฟ **AVG / PEAK**, จำนวน **Tokens จริงรายโมเดล** และเวลานับถอยหลังรอบหน้าต่าง 5 ชั่วโมงจากประวัติการใช้งาน Antigravity บนเครื่องทันที
- เมื่อเปิดหน้า `Antigravity > Settings > Models` วิดเจ็ตจะซิงค์เปอร์เซ็นต์โควตาคงเหลือจริงและจดจำค่าไว้จนถึงรอบรีเซ็ตโดยอัตโนมัติ

### แบบที่ B: เชื่อมต่อกับ Antigravity Usage Monitor / Local Proxy / Language Server
เปิด **Settings (`line-md:cog-loop`) → API & Data** แล้วเลือกจาก **Endpoint Preset**:
1. **Antigravity Usage Monitor (`127.0.0.1:8787`)**: ชี้ไปที่พอร์ตที่ตั้งค่าไว้ใน `USAGE_MONITOR_STANDALONE_PORT` (ใส่ `Authorization` token หากตั้ง `--token` ไว้)
2. **Local Proxy Account Limits (`127.0.0.1:8080`)**: ชี้ไปที่ `http://127.0.0.1:8080/account-limits`
3. **Antigravity Local Language Server (`GetUserStatus`)**: ตั้ง Method เป็น `POST`, ใส่ URL พอร์ต Local Language Server ของคุณ, ใส่ Header `X-Codeium-Csrf-Token` และติ๊กเปิด **อนุญาต Self-Signed HTTPS เฉพาะ 127.0.0.1**

โหมด Live อ่านข้อมูลเป็นรอบ ค่าเริ่มต้นทุก 2 วินาที ใช้ URL พอร์ต และสิทธิ์ตามการตั้งค่าของโปรแกรมต้นทาง หากแหล่งข้อมูลส่งเฉพาะโควตาและเวลารีเซ็ต ค่า TPS จะเป็น 0 ตามค่าเริ่มต้นของตัวแปลงข้อมูล หากต้องการ TPS จริง ให้ใช้แหล่งข้อมูลที่ส่งค่า TPS มาด้วย

---

## ผู้ให้บริการ AI ที่รองรับ (Settings → AI Chat)

เลือกจากรายการ **ผู้ให้บริการ AI** แล้วใส่ API Key และกด **ดึงรายชื่อโมเดล** เพื่อเลือกรุ่นล่าสุดที่บัญชีใช้ได้ (ชื่อรุ่นในรายการเป็นค่าเริ่มต้นเท่านั้น)

| กลุ่ม | ผู้ให้บริการ |
| --- | --- |
| Cloud เรือธง | Anthropic Claude (Messages API โดยตรง), OpenAI, Google Gemini, xAI Grok, DeepSeek, Mistral AI, Groq, OpenRouter, Together AI, Perplexity |
| Local / กำหนดเอง | Ollama, LM Studio, ปลายทางใดก็ได้ที่รองรับ `/chat/completions` |

ปรับ **Max tokens ต่อคำตอบ** (ค่าเริ่มต้น 800) และ **เวลารอคำตอบ** (ค่าเริ่มต้น 60 วินาที) ได้ โมเดลรุ่นใหม่ที่ไม่รับพารามิเตอร์ `max_tokens`/`temperature` แอปจะลองส่งใหม่ด้วย `max_completion_tokens` ให้อัตโนมัติ API Key เก็บในไฟล์ตั้งค่าของแอปบนเครื่องนี้

**ฟอนต์:** Settings → Mascot & HUD → ฟอนต์เนื้อหา / ฟอนต์หัวข้อ (เห็นตัวอย่างทันที กดบันทึกเพื่อใช้ถาวร) ฟอนต์เนื้อหาใช้กับกล่องข้อความและกล่องแชทของมาสคอตด้วย

**การใช้ทรัพยากร:** มาสคอตวาดภาพที่ ~25 fps ขณะเคลื่อนไหวและ 15 fps ขณะยืนนิ่ง ส่งข้อมูลระหว่างหน้าต่างเฉพาะเมื่อมีการเปลี่ยนแปลง และคืนหน่วยความจำของกล่องแชทเมื่อปิดไว้เกิน 1 นาที (วัดด้วย `--smoke`: CPU รวมลดจากราว 12% เหลือราว 8–9% ขณะมาสคอตเดิน)

## วิธีเชื่อมต่อ AI Chat กับ Ollama / Local LLM

ออร่า (AURA-01) ใช้บุคลิกผู้ช่วยสาวภาษาไทย ทั้งในแชทและข้อความแจ้งเตือน แตะมาสคอตเพื่อทักทายและดูสถานะ หรือใช้ปุ่มคำถามด่วนเพื่อเช็กโควตา ขอเคล็ดลับ หรือฟังมุก โหมดออฟไลน์ตอบคำถามในกลุ่มนี้ได้ทันทีหลังการเชื่อมต่อ LLM ล้มเหลว

กดปุ่มรูปเสียงข้างชื่อแชทเพื่ออ่านคำตอบล่าสุด และกดอีกครั้งเพื่อหยุด ระบบเลือกเสียงไทยที่ Windows และ Electron ตรวจพบ โดยให้ลำดับแรกกับเสียงที่ระบุว่าเป็นเสียงผู้หญิง หากไม่มีเสียงภาษาไทย ปุ่มจะแจ้งให้เพิ่มเสียงใน **Settings → Time & language → Speech** ของ Windows

1. ติดตั้ง [Ollama for Windows](https://ollama.com/download/windows) แล้วโหลดโมเดลที่ต้องการ เช่น:
   ```powershell
   ollama pull qwen2.5-coder:7b
   ```
2. ตรวจสอบว่า Ollama รันอยู่ที่ `http://127.0.0.1:11434`
3. ใน Widget เปิด **Settings (`line-md:cog-loop`) → AI Chat**:
   - **LLM Provider Preset**: เลือก `Ollama (Local 11434)`
   - **Base URL**: `http://127.0.0.1:11434/v1`
   - **Model Name**: `qwen2.5-coder:7b` (หรือชื่อโมเดลที่มีใน `ollama list`)
   - **API Key**: เว้นว่างไว้ได้เลยสำหรับ Ollama (หรือใส่ `sk-...` หากใช้ OpenAI API)
   - สามารถแก้ไข **Mascot System Prompt** เพื่อปรับบุคลิกน้องมาสคอตได้ตามใจชอบ
4. กด **บันทึกและใช้งาน** แล้วลองพิมพ์คุยในช่องแชทด้านล่างได้เลย!

---

## วิธีเปลี่ยนรูปมาสคอต PNG ของคุณเอง

- **ภาพนิ่ง** เปิด **Settings (`line-md:cog-loop`) → Mascot & HUD** แล้วเลือก PNG พื้นหลังโปร่งใสแยกตามอารมณ์ ภาพที่เลือกจะแสดงแทนแอนิเมชันของอารมณ์นั้น
- **แอนิเมชัน** วาง PNG พื้นหลังโปร่งใสชื่อ `01.png` ถึง `08.png` ใน `assets/mascots/frames/<mood>/` โดยใช้ชื่ออารมณ์ `happy`, `thinking`, `warning` หรือ `sleepy` ใช้ขนาดภาพและจุดยึดตัวละครเหมือนกันทั้งชุด (เฟรมที่ให้มาใช้ 352 × 352 พิกเซล) ล้างภาพนิ่งที่เลือกเองใน Settings แล้วเปิดแอปใหม่ หากต้องการเปลี่ยนภาพนิ่งเริ่มต้นด้วย ให้แทนที่ `assets/mascots/<mood>.png`

### Prompt สำหรับสร้างมาสคอตและเฟรม

ใช้ภาพอ้างอิงตัวเดียวกันทุกครั้ง เติมคำสั่งอารมณ์จากตารางท้าย Prompt แล้วส่งออกแต่ละช่องเป็น PNG พื้นหลังโปร่งใสแยกไฟล์ เรียงจากซ้ายไปขวาและบนลงล่าง

```text
Create a 4-column × 2-row sprite sheet of eight sequential frames for an
original 2D Japanese anime cyber-neko tech assistant. Use the attached
character portrait as the identity reference. Short silver-blue lavender
bob, glowing cyan cat-ear headphones, oversized charcoal hoodie with
electric-purple circuit lines, large sparkling cyan-violet eyes. Clean
line art and crisp cel shading. One waist-up character per square cell,
transparent background, equal cell sizes, fixed camera and lighting, fixed
character scale and shoulder anchor, generous identical padding. Make a
seamless loop at 8 fps. The pose in frame 8 naturally leads into frame 1.
No text, labels, panel borders, watermark, or background decorations.
```

| โฟลเดอร์ | เติมท้าย Prompt |
| --- | --- |
| `happy` | Playful smile, a small head bob, and one gentle blink mid-loop. |
| `thinking` | Focused eyes, one hand resting under her chin, a slight head tilt, and a cyan light pulse. |
| `warning` | Concerned eyes, a quick head shake, and a pulsing purple circuit accent. |
| `sleepy` | Heavy eyelids, a slow nod, and a small yawn before returning to the first pose. |

---

## การทดสอบและแพ็กเกจเป็นไฟล์ `.exe` (Optional)

### รันชุดทดสอบอัตโนมัติ (Unit & Integration Tests)
```powershell
npm test
```

### รันโหมด Developer (เปิด DevTools)
```powershell
npm run dev
```

### สร้างไฟล์ Standalone Windows `.exe` (Portable)
```powershell
npm run build:win
```
ไฟล์ `dist/AURA-Hunter.exe` (ไฟล์เดียว มีไอคอนแอป) จะถูกสร้างขึ้น คัดลอกไปไว้ที่ `Hunter\AURA-Hunter.exe` แล้วลบโฟลเดอร์ `dist/` ได้

ทดสอบ exe หรือซอร์สแบบอัตโนมัติด้วย `AURA-Hunter.exe --smoke` หรือ `npx electron . --smoke` (ใช้ข้อมูลชั่วคราว เปิดทั้ง Monitor และ Pet ตรวจแล้วปิดเอง exit code 0 = ผ่าน)
