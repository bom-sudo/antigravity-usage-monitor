# คู่มือการเผยแพร่เว็บไซต์ (Cloudflare Pages & SEO Checklist)

เว็บไซต์แนะนำและดาวน์โหลดโปรแกรมในโฟลเดอร์ `website/` ถูกเผยแพร่บน Cloudflare Pages ที่ `https://aura-hunter.pages.dev` และไฟล์ `AURA-Hunter.exe` ถูกเผยแพร่บน GitHub Releases

## 1. อัปเดตเว็บไซต์ขึ้น Cloudflare Pages
```powershell
npx wrangler pages deploy website --project-name=aura-hunter --branch=main
```

## 2. อัปเดตไฟล์ AURA-Hunter.exe เวอร์ชันใหม่
1. บิ้วไฟล์ใหม่ด้วย `npm run build:win`
2. สร้าง Release ใหม่บน GitHub (`https://github.com/bom-sudo/antigravity-usage-monitor/releases`) พร้อมแนบ `dist\AURA-Hunter.exe`
3. หน้าเว็บ `https://aura-hunter.pages.dev` จะดึงแท็กเวอร์ชัน ลิงก์ดาวน์โหลด และขนาดไฟล์ล่าสุดจาก GitHub Releases API ให้อัตโนมัติ

## 3. ขั้นตอนทำให้ติดอันดับค้นหาบน Google (SEO)
1. สมัครและยืนยันเว็บไซต์ `https://aura-hunter.pages.dev` ใน **Google Search Console** (https://search.google.com/search-console) ด้วยวิธี HTML tag หรือ Google Analytics
2. ส่งไฟล์ **`https://aura-hunter.pages.dev/sitemap.xml`** ในเมนู Sitemaps ของ Google Search Console
3. ตรวจสอบ Rich Results (`SoftwareApplication`, `HowTo`, `FAQPage`) ด้วย **Google Rich Results Test**
4. ตรวจสอบ Core Web Vitals และ Accessibility ด้วย **PageSpeed Insights** / **Lighthouse**
5. ใส่ลิงก์ `https://aura-hunter.pages.dev` ในช่อง Website ของ GitHub Repository เพื่อเพิ่มความน่าเชื่อถือและ Backlink
