# คู่มือการเผยแพร่เว็บไซต์ (Deployment & SEO Checklist)

โฟลเดอร์ `website/` ถูกออกแบบให้เป็น Static Site แบบสมบูรณ์ในตัวเอง (Self-Contained) ไม่มี Dependency ภายนอก ไม่ต้องบิ้วเพิ่มเติม และแนบฟอนต์กับภาพหน้าจอครบทั้งหมดใน `website/assets/`

## 1. อัปโหลดไฟล์ AURA-Hunter.exe ขึ้น GitHub Releases
เพื่อให้ปุ่มดาวน์โหลดบนหน้าเว็บชี้ตรงไปที่ไฟล์ `.exe` อัตโนมัติ:
1. ไปที่ https://github.com/bom-sudo/antigravity-usage-monitor/releases/new
2. ตั้ง Tag เวอร์ชัน เช่น `v1.0.0`
3. แนบไฟล์ `dist\AURA-Hunter.exe` (หรือ `Hunter\AURA-Hunter.exe`) ในช่อง Assets แล้วกด **Publish release**
4. สคริปต์ `app.js` จะดึงลิงก์และขนาดไฟล์จาก GitHub Releases ล่าสุดให้อัตโนมัติ (หากยังไม่มี Release ปุ่มจะลิงก์ไปยังหน้า Releases อย่างปลอดภัย)

## 2. วิธีนำเว็บไซต์ขึ้นออนไลน์ (เลือกได้ 1 วิธี)

### วิธี A: Cloudflare Pages (แนะนำ — รองรับไฟล์ `_headers` เต็มรูปแบบ)
1. เชื่อมต่อ Repository `bom-sudo/antigravity-usage-monitor` ใน Cloudflare Pages
2. ตั้ง **Build command** เป็นค่าว่าง และ **Build output directory** เป็น `website`
3. หากใช้โดเมนส่วนตัวหรือ `*.pages.dev` ให้แทนที่ URL `https://bom-sudo.github.io/antigravity-usage-monitor/` ใน `index.html`, `robots.txt` และ `sitemap.xml` ด้วยโดเมนจริงของคุณ

### วิธี B: GitHub Pages
1. ตั้งค่า GitHub Actions (หรือคัดลอกโฟลเดอร์ `website/` ไปยัง branch `gh-pages`) เพื่อเผยแพร่ที่ `https://bom-sudo.github.io/antigravity-usage-monitor/`
2. URL ใน `canonical`, `og:url`, `sitemap.xml` และ `robots.txt` ถูกตั้งค่าไว้สำหรับโดเมน GitHub Pages นี้เรียบร้อยแล้ว

## 3. ขั้นตอนทำให้ติด SEO บน Google เร็วขึ้น
1. สมัครและยืนยันเว็บไซต์ใน **Google Search Console** (https://search.google.com/search-console)
2. ส่งไฟล์ **`sitemap.xml`** ในเมนู Sitemaps ของ Google Search Console
3. ตรวจสอบ Rich Results (`SoftwareApplication`, `HowTo`, `FAQPage`) ด้วย **Google Rich Results Test**
4. ตรวจสอบ Core Web Vitals และ Accessibility ด้วย **PageSpeed Insights** / **Lighthouse**
5. ใส่ลิงก์เว็บไซต์ในช่อง Website ของ GitHub Repository และใน `README.md` เพื่อสร้าง Backlink คุณภาพสูง

## 4. ทดสอบเปิดดูบนเครื่องก่อนเผยแพร่
เปิด PowerShell ที่โฟลเดอร์โปรเจกต์แล้วรัน:
```powershell
npx --yes serve website -l tcp://127.0.0.1:4173
```
แล้วเปิดเบราว์เซอร์ไปที่ `http://127.0.0.1:4173`
