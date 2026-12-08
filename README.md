# Antigravity Cyber-Mascot Monitor (AURA-Hunter)

แอปพลิเคชันเดสก์ท็อปสำหรับ Windows (สร้างด้วย Electron) ในธีม **Hunter Field Journal** ที่รวม **วิดเจ็ตติดตามการใช้งาน Antigravity** และ **Hunter x Pet: Desktop Nen Companion** ไว้ในโปรแกรมเดียวและไฟล์ `.exe` เดียว (`AURA-Hunter.exe`) เพื่อติดตามโควตาโมเดล AI จริงบนเครื่อง ความเร็ว **TPS** แบบเรียลไทม์ นาฬิกานับถอยหลังรอบรีเซ็ต สถิติย้อนหลัง 7 วัน พร้อมผู้ช่วยมาสคอต **ออร่า (AURA-01)** ที่พูดคุยผ่าน LLM และเดินเล่นบนแถบ Taskbar ได้ทันที

- **เว็บไซต์และหน้าดาวน์โหลด**: https://aura-hunter.pages.dev
- **ดาวน์โหลดเวอร์ชันล่าสุด (Portable .exe)**: https://github.com/bom-sudo/antigravity-usage-monitor/releases/latest
- **Real Telemetry Only**: แสดงเฉพาะข้อมูลจริงจากเครื่องและ Local Endpoint เท่านั้น ปฏิเสธ Payload จำลองทุกชนิด
- **Zero Emoji Design**: ใช้ชุดไอคอนลายเส้นจาก **Material Line Icons (`line-md`)** คู่กับฟอนต์ในตัวแอป (**Cinzel**, **Noto Serif Thai**, **Anuphan**, **Outfit**, **IBM Plex Mono**) โดยไม่ใช้อิโมจิในหน้าจอหรือเอกสาร

---

## ภาพหน้าจอโปรแกรม (Program Screenshots)

### หน้าต่างหลัก 4 แท็บ (Hunter Forest Theme)

| บันทึกภารกิจ (Mission Log) | คลังสถิติภาคสนาม (Field Stats) |
| :---: | :---: |
| <img src="docs/screenshots/hud-mission.png" width="320" alt="แท็บบันทึกภารกิจ แสดงโควตาและกราฟ TPS แบบเรียลไทม์" /> | <img src="docs/screenshots/hud-stats.png" width="320" alt="แท็บคลังสถิติภาคสนาม แสดง Token, Cache Efficiency และกราฟ 7 วัน" /> |

| คุยกับออร่า (AI Chat) | Hunter x Pet (บัตรฮันเตอร์และโหมด) |
| :---: | :---: |
| <img src="docs/screenshots/hud-chat.png" width="320" alt="แท็บคุยกับออร่า พร้อมคำถามด่วนและข้อมูล Telemetry จริง" /> | <img src="docs/screenshots/hud-pet.png" width="320" alt="แท็บ Hunter x Pet แสดงบัตรฮันเตอร์ โหมดแอป และโหมดมาสคอต" /> |

### ฟีเจอร์เสริม ธีม และโหมดกะทัดรัด

| พิธีแก้วน้ำและภารกิจฮันเตอร์ | หน้าต่างตั้งค่า (Settings) | Mini-Mode และมาสคอตบนเดสก์ท็อป |
| :---: | :---: | :---: |
| <img src="docs/screenshots/hud-pet-ritual.png" width="260" alt="ทดสอบสายเน็นผ่านพิธีแก้วน้ำและภารกิจฮันเตอร์" /> | <img src="docs/screenshots/hud-settings.png" width="260" alt="หน้าต่างตั้งค่า API & Data, AI Chat, Mascot & HUD และแจ้งเตือน" /> | <img src="docs/screenshots/hud-mini.png" width="280" alt="โหมด Mini-Mode ขนาดกะทัดรัด" /><br/><br/><img src="docs/screenshots/desktop-pet.png" width="128" alt="มาสคอตออร่าบนเดสก์ท็อปขณะปล่อยออร่า" /> |

### ธีมทั้งหมดที่มีให้เลือก

| Hunter Forest (ค่าเริ่มต้น) | Parchment Light | Night Watch |
| :---: | :---: | :---: |
| <img src="docs/screenshots/hud-mission.png" width="260" alt="ธีม Hunter Forest" /> | <img src="docs/screenshots/theme-parchment.png" width="260" alt="ธีม Parchment Light" /> | <img src="docs/screenshots/theme-night.png" width="260" alt="ธีม Night Watch" /> |

---

## คุณสมบัติหลัก (Features)

### 1. หน้าต่างลอยและธีม Hunter Field Journal
- **Frameless & Transparent Window**: หน้าต่างไร้ขอบปรับความโปร่งใสได้ รองรับโหมด **Standard (`400 x 690`)**, **Compact (`344 x 594`)** และ **Mini-Mode (`368 x 128`)**
- **3 ธีมในตัว**: **Hunter Forest** (ค่าเริ่มต้น), **Parchment Light** (สมุดกระดาษครีม), และ **Night Watch** (เขียวเข้มถนอมสายตา)
- **Always-on-Top & Smart Idle Dim**: ปักหมุดทับหน้าต่าง IDE หรือเบราว์เซอร์ได้ ลากย้ายตำแหน่งอิสระพร้อมจำตำแหน่งล่าสุด ซ่อนจาก Taskbar ไปไว้ที่ System Tray และหรี่ความสว่างอัตโนมัติเมื่อไม่ได้ชี้เมาส์
- **ปรับแต่งฟอนต์ได้ทันที**: รองรับการเปลี่ยนฟอนต์เนื้อหา (`Anuphan`, `Noto Serif Thai`, `Leelawadee UI`, `Segoe UI`, `Tahoma`, `IBM Plex Mono`) และฟอนต์หัวข้อ (`Cinzel + Noto Serif Thai`, `Noto Serif Thai`, `Anuphan`, `Outfit + Anuphan`, `Leelawadee UI`)

### 2. ระบบอ่านข้อมูลจริงจากเครื่อง (Real Telemetry Only)
- **โหมดอัตโนมัติบนเครื่อง (`antigravity://local`)**:
  - อ่านค่าความเร็ว **TPS จริง**, ค่าเฉลี่ย **AVG / PEAK**, กราฟความเร็วแบบเรียลไทม์ (ชี้เมาส์บนกราฟเพื่อดู TPS, โมเดล, Output Tokens และเวลาของแต่ละรอบ), จำนวน **Input / Output / Cache Tokens** และเวลานับถอยหลังรอบหน้าต่างจาก `%USERPROFILE%\.gemini\antigravity\brain\*\.system_generated\logs\transcript.jsonl`
  - ดึงเปอร์เซ็นต์โควตาคงเหลือรายบัญชี (`Gemini`, `Claude / GPT` ทั้งรอบ 5 ชั่วโมงและรายสัปดาห์) ผ่าน `agy usage --json` และ Windows UIAutomation (`src/main/read-account-quota.ps1`) พร้อมจำค่าจริงล่าสุดไว้จนถึงเวลารีเซ็ต
  - คำนวณอัตราการเผาโควตา (`quota-trend.json` เก็บข้อมูลย้อนหลัง 26 ชั่วโมง) เพื่อแสดงอัตราการใช้ต่อชั่วโมงและเวลาที่คาดว่าจะหมดหรือรีเซ็ตก่อนหมด
- **รองรับ Local HTTP / RPC Endpoints** (ตั้งค่าใน Settings -> **API & Data**):
  - `Antigravity Usage Monitor`: `http://127.0.0.1:8787/api/usage`
  - `Local Proxy Account Limits`: `http://127.0.0.1:8080/account-limits`
  - `Antigravity Local Language Server (GetUserStatus)`: POST `https://127.0.0.1:42100/exa.language_server_pb.LanguageServerService/GetUserStatus` พร้อม Header `X-Codeium-Csrf-Token` และตัวเลือกอนุญาต Self-Signed HTTPS เฉพาะ `127.0.0.1` / `localhost`

### 3. มาสคอต 4 อารมณ์และการแจ้งเตือน
- **4 อารมณ์อัตโนมัติ**: `happy` (ปกติ), `thinking` (TPS สูงกว่าเกณฑ์หรือกำลังรอคำตอบแชท), `warning` (โควตาต่ำกว่าเกณฑ์), และ `sleepy` (ไม่ได้ใช้งานเกินระยะเวลาที่ตั้งไว้)
- **32 เฟรมแอนิเมชัน PNG**: แยก 4 อารมณ์ อารมณ์ละ 8 เฟรมใน `assets/mascots/frames/<mood>/` (สามารถเลือกภาพ PNG พื้นหลังโปร่งใสของตัวเองแยกตามอารมณ์ได้ใน Settings -> **Mascot & HUD**)
- **Speech Bubble & แจ้งเตือนของ Windows**: เด้งข้อความอัตโนมัติเมื่อโควตาเข้าเกณฑ์ Warning หรือวิกฤต, เมื่อโควตารีเซ็ตกลับมา 100%, พร้อมตัวเลือกเสียงคลิกเบา ๆ และเสียงอ่านออกเสียงภาษาไทย (TTS)

### 4. แชทกับออร่า (AI Chat) และโหมด Offline Smart Fallback
- **ผู้ให้บริการที่รองรับ** (Settings -> **AI Chat**):
  - **Cloud**: Anthropic Claude (Messages API โดยตรง), OpenAI, Google Gemini, xAI Grok, DeepSeek, Mistral AI, Groq, OpenRouter, Together AI, Perplexity
  - **Local / กำหนดเอง**: Ollama (`http://127.0.0.1:11434/v1`), LM Studio (`http://127.0.0.1:1234/v1`), และปลายทางที่รองรับ `/chat/completions`
- แนบบริบท `[LIVE TELEMETRY]` เข้า System Prompt อัตโนมัติ มีปุ่มดึงรายชื่อโมเดล, ปุ่มทดสอบการเชื่อมต่อ, ปรับ `Max tokens` / `Timeout` ได้ และรองรับโมเดลที่เปลี่ยนมาใช้ `max_completion_tokens`
- **Offline Smart Fallback**: หากยังไม่เปิดเซิร์ฟเวอร์ LLM หรือเชื่อมต่อไม่ได้ ออร่ายังสามารถตอบสถานะโควตา ความเร็ว TPS และเวลารีเซ็ตจากข้อมูลจริงในเครื่องได้ทันที

### 5. คลังสถิติภาคสนาม (Field Stats)
- สรุปปริมาณ **Input**, **Output**, **จำนวนรอบ** และ **จำนวนแชท** แยกช่วงเวลา **วันนี้ / 7 วัน / ทั้งหมด**
- คำนวณ **Cache Efficiency** (`Cache Read / (Input + Cache Read)`)
- แสดงกราฟแท่งกิจกรรม 7 วันย้อนหลังแยกสีตามโมเดล, รายชื่อ 5 ภารกิจล่าสุดพร้อมเวลาทำงานจริง (ตัดช่วงพักเกิน 10 นาทีออก), รายชื่อโมเดลที่บัญชีใช้ได้จริงจาก `agy models` และปุ่มคัดลอกรายงานสถานะเป็นข้อความล้วน

### 6. Hunter x Pet: Desktop Nen Companion
- **4 ตัวละครเริ่มต้น**: ออร่า (ใช้สไปรต์ `assets/sprites/aura-6x13.png`), แอสเตอร์, เรน และซูนะ เดินบนแถบ Taskbar ได้อย่างโปร่งใสและคลิกทะลุพื้นที่ว่างได้
- **โหมดแอป 3 แบบ**: `Monitor + Pet`, `Pet อย่างเดียว`, และ `Monitor อย่างเดียว`
- **โหมดมาสคอต 6 แบบ**:

| โหมด | พฤติกรรม |
| --- | --- |
| สำรวจ | เดิน วิ่ง กระโดด นั่ง งีบ และเกาะขอบหน้าต่างอัตโนมัติ |
| ตามเมาส์ | เดินหรือวิ่งตามแนว Taskbar ไปหาเคอร์เซอร์ |
| พัก / นอน | นั่งพักหรือหลับอยู่กับที่ (โหมดนอนงดข้อความให้กำลังใจ) |
| โฟกัส | ยืนนิ่ง งดข้อความให้กำลังใจ แต่ยังเตือนพักสายตา |
| ออร่า | ยืนปล่อยออร่าตามสายเน็นต่อเนื่อง |

- **กล่องแชทลอยเหนือหัวมาสคอต**: คลิกที่มาสคอตหรือกด `Ctrl+Shift+Space` เพื่อเปิดกล่องแชทแบบย่อบนเดสก์ท็อป
- **พิธีแก้วน้ำทดสอบสายเน็น 6 สาย**: เสริมพลัง, แผ่พุ่ง, เปลี่ยนแปลง, ควบคุม, แปรสภาพ และพิเศษ ซึ่งเปลี่ยนเอฟเฟกต์ทั้งในแก้วน้ำและออร่ารอบตัวมาสคอต
- **ภารกิจฮันเตอร์และ EXP**: ได้รับ 2 EXP ต่อนาทีที่อยู่บนจอ, 8 EXP ต่อคำตอบแชท, โบนัส 20 EXP เมื่อครบ 15 นาทีและครบ 5 บทสนทนา (100 EXP = 2 ดาว ปลดล็อกท่า Flare, 300 EXP = 3 ดาว ปลดล็อกท่า Nova)
- **สไปรต์ PNG ของตัวเอง**: นำเข้าสไปรต์ชีตขนาด 6 คอลัมน์ x 13 แถว (หรือแบบย่อ 3 x 2) ได้ในส่วนตั้งค่ามาสคอต ดูรายละเอียด Prompt ได้ที่ [SPRITE-PROMPTS.md](SPRITE-PROMPTS.md)

---

## ปุ่มลัดคีย์บอร์ด (Keyboard Shortcuts)

| ปุ่มลัด | คำสั่ง |
| --- | --- |
| `Ctrl+Shift+A` | ซ่อนหรือแสดงหน้าต่าง HUD หลัก |
| `Ctrl+Shift+M` | สลับระหว่าง Full HUD และ Mini-Mode |
| `Ctrl+Shift+Space` | เปิดหรือปิดกล่องแชทลอยเหนือมาสคอตบนเดสก์ท็อป |
| `Ctrl+Shift+H` | เปิดหน้าต่างหลักไปยังแท็บ Hunter x Pet |

---

## การใช้งานไฟล์ `.exe` (Portable)

1. เปิดไฟล์ **`dist\AURA-Hunter.exe`** (หรือ **`Hunter\AURA-Hunter.exe`** หากคัดลอกแยกไว้) เพื่อใช้งานได้ทันทีโดยไม่ต้องติดตั้ง
2. หาก Windows SmartScreen แสดงหน้าต่างแจ้งเตือนเนื่องจากไฟล์ยังไม่ได้ลงลายเซ็นดิจิทัล ให้กด **More info** -> **Run anyway**
3. สามารถคลิกขวาที่ไอคอนใน System Tray เพื่อสลับโหมดแอป, Mini-Mode, Always on Top, เปิด Settings หรือออกจากโปรแกรม

---

## การติดตั้ง รัน และบิ้วไฟล์ `.exe` จากซอร์สโค้ด

### สิ่งที่ต้องมี (Prerequisites)
- **Windows 10 / Windows 11**
- **Node.js เวอร์ชัน 22.12 ขึ้นไป** (แนะนำ LTS เช่น v22.18+)

ตรวจสอบเวอร์ชันใน PowerShell:
```powershell
node -v
npm -v
```

### 1. ติดตั้ง Dependencies
```powershell
cd D:\Bom\demo\antigravity-usage-monitor
npm install
```

### 2. รันโปรแกรมจากซอร์สโค้ด
```powershell
# รันโหมดปกติ
npm start

# รันโหมด Developer (เปิด DevTools)
npm run dev
```

*(หมายเหตุ: หากรันจากเทอร์มินัลภายในแอป Electron/IDE ที่มีตัวแปร `ELECTRON_RUN_AS_NODE=1` ให้เคลียร์ตัวแปรก่อนรันด้วย `Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue`)*

### 3. รันชุดทดสอบ (Tests)
```powershell
# Unit & Integration Tests (Node built-in test runner)
npm test

# Smoke Test แบบอัตโนมัติ (เปิดทั้ง Monitor และ Pet ด้วยข้อมูลชั่วคราวแล้วปิดเอง)
npx electron . --smoke
```

### 4. บิ้วไฟล์ Portable Windows `.exe`
```powershell
npm run build:win
```
คำสั่งนี้จะสร้างไฟล์ `dist\AURA-Hunter.exe` แบบไฟล์เดียวจบ สามารถทดสอบไฟล์ที่บิ้วได้ด้วย:
```powershell
.\dist\AURA-Hunter.exe --smoke
```
หากต้องการแยกไฟล์ใช้งานเพียงไฟล์เดียว สามารถคัดลอก `dist\AURA-Hunter.exe` ไปไว้ที่ `Hunter\AURA-Hunter.exe` ได้

---

## โครงสร้างโปรเจกต์ (Project Structure)

```text
antigravity-usage-monitor/
├── package.json                    # สคริปต์รัน ทดสอบ และตั้งค่า electron-builder
├── README.md                       # คู่มือการใช้งานและโครงสร้างโปรเจกต์
├── SPRITE-PROMPTS.md               # Prompt สำหรับสร้างสไปรต์ชีต Hunter x Pet
├── docs/
│   └── screenshots/                # ภาพหน้าจอโปรแกรมจริงสำหรับเอกสาร
├── assets/
│   ├── fonts/                      # ฟอนต์ Cinzel, Noto Serif Thai, Anuphan, Outfit, IBM Plex Mono
│   ├── icons/                      # app-icon.ico, tray-icon.png และไลเซนส์ line-md
│   ├── illustrations/              # ภาพประกอบฉากหลังและแก้วน้ำพิธีเน็น (.webp)
│   ├── mascots/                    # ภาพมาสคอต 4 อารมณ์ + เฟรมแอนิเมชัน 32 ไฟล์
│   └── sprites/                    # สไปรต์ชีต 6 x 13 ของออร่า แอสเตอร์ เรน และซูนะ
├── src/
│   ├── main/
│   │   ├── main.js                 # Electron Main Process, Tray, Global Shortcuts, IPC
│   │   ├── preload.js              # ContextBridge API สำหรับหน้าต่างหลัก
│   │   ├── local-server.js         # อ่าน Transcript JSONL, agy CLI และ UIAutomation
│   │   ├── read-account-quota.ps1  # สคริปต์อ่านโควตาบัญชีจากหน้าต่าง Antigravity
│   │   ├── field-stats.js          # สรุปสถิติย้อนหลัง 7 วันและ Cache Efficiency
│   │   ├── quota-watch.js          # คำนวณอัตราการเผาโควตาและเกณฑ์แจ้งเตือน
│   │   ├── settings-store.js       # จัดเก็บ Settings ลง %APPDATA%
│   │   ├── usage-service.js        # จัดการ Polling และรวม Telemetry
│   │   └── chat-service.js         # เชื่อมต่อ Anthropic / OpenAI / Ollama + Offline Fallback
│   ├── pet/
│   │   ├── core.js                 # ข้อมูลตัวละคร สายเน็น โหมด ฟอนต์ และคำนวณ Taskbar
│   │   ├── pet-main.js             # หน้าต่างมาสคอตบนเดสก์ท็อป กล่องแชทลอย และ Smoke Runner
│   │   ├── pet.html / pet.js / pet.css
│   │   ├── chat.html / chat.js / chat.css
│   │   ├── fonts.css / preload.js / foreground.ps1
│   ├── renderer/
│   │   ├── index.html              # โครงสร้าง Full HUD, Mini-Mode, แท็บทั้ง 4 และ Settings
│   │   ├── styles.css              # ธีม Hunter Forest, Parchment Light และ Night Watch
│   │   ├── line-md-icons.js        # ไอคอน SVG จาก Material Line Icons (line-md)
│   │   ├── app.js                  # ตัวควบคุม UI หลัก กราฟ TPS และแชท
│   │   ├── field-tools.js          # คลังสถิติภาคสนาม Tooltip กราฟ และคัดลอกรายงาน
│   │   └── pet-panel.js            # แท็บ Hunter x Pet และแอนิเมชันพิธีแก้วน้ำ
│   └── shared/
│       ├── defaults.js             # ค่าเริ่มต้น Presets ผู้ให้บริการ AI และตัวกรองอิโมจิ
│       ├── normalizer.js           # แปลง Telemetry Payload และปฏิเสธข้อมูลจำลอง
│       ├── mascot-engine.js        # State Machine 4 อารมณ์และ Speech Bubble Alerts
│       └── companion-sound.js      # เสียงคลิกแจ้งเตือนของระบบ
└── test/
    ├── monitor.test.js             # ทดสอบ Telemetry, Mascot Engine, No-Mockup & No-Emoji
    ├── field-tools.test.js         # ทดสอบ Field Stats, Burn Rate, Quota Alerts, agy models
    ├── chat-providers.test.js      # ทดสอบ Anthropic/OpenAI Presets และ Model Discovery
    └── pet-core.test.js            # ทดสอบ Core Logic ของ Hunter x Pet
```
