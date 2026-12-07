
# Prompt สำหรับสไปรต์ Desktop Nen Companion

ใช้ข้อความ Character Lock เดิมทุกครั้งและแนบภาพต้นแบบเดียวกัน เลือก PNG โปร่งใสโดยตรง หากเครื่องมือรองรับเฉพาะพื้นหลังทึบ ใช้สี #0B0F19 แล้วทำพื้นหลังให้เป็น alpha ก่อนนำเข้า ให้เหลือช่องว่างรอบตัวละครเพื่อคลิกผ่านได้

## Character Lock

> Original 2D Japanese anime chibi expedition hunter, Aster, ink-blue swept hair with one pale forelock, forest-teal field jacket, brass compass clasp, slate trousers, amber boots, and a tiny luminous moth familiar. Friendly, confident expression. Crisp ink outlines and clean cel shading. Consistent three-quarter right-facing view, head-to-body ratio, silhouette, costume, colors and light. Transparent RGBA background, no ground shadow, no text, no separators. Full body in every square cell with even margins and a fixed foot baseline.

ตัวละครอื่นในแอป ใช้แทน Character Lock ด้านบนได้เลย

> **Ren** — Original 2D Japanese anime chibi scout hunter, Ren, messy charcoal hair with violet tips, violet hooded scout jacket with ice-cyan trim and zipper charm, dark shorts over leggings, ice-cyan sneakers, and a tiny cyan fox-spirit familiar. Playful grin, energetic posture. Crisp ink outlines and clean cel shading. Consistent three-quarter right-facing view, head-to-body ratio, silhouette, costume, colors and light. Transparent RGBA background, no ground shadow, no text, no separators. Full body in every square cell with even margins and a fixed foot baseline.

> **Suna** — Original 2D Japanese anime chibi cartographer hunter, Suna, warm brown bob hair with a sun-yellow hairclip, rust-orange cartographer coat with sun-yellow trim, map satchel, cream trousers, sturdy yellow boots, and a tiny golden owl-chick familiar. Warm, encouraging smile. Crisp ink outlines and clean cel shading. Consistent three-quarter right-facing view, head-to-body ratio, silhouette, costume, colors and light. Transparent RGBA background, no ground shadow, no text, no separators. Full body in every square cell with even margins and a fixed foot baseline.

ใช้ไฟล์ใน `assets/sprites/*-6x13.png` เป็นภาพอ้างอิงตำแหน่งท่าทางและเส้นเท้า (pose / layout reference) ได้

สำหรับชุดหลัก ให้ประกบ Character Lock กับแถวใดแถวหนึ่งด้านล่าง แล้วใช้ประโยคนี้ทุกครั้ง

> Produce a sprite strip of exactly six equally sized square frames in one horizontal row. Same camera, scale and framing in every cell, sequential motion left to right. Keep head, boots, hands and familiar fully inside each cell.

| แถว | Prompt เสริม |
| --- | --- |
| 1 Idle | Subtle six-frame breathing loop, slight shoulder rise, blink once, companion flutters gently. |
| 2 Walk | Relaxed six-frame walk cycle: contact, down, passing, opposite contact, down, passing. |
| 3 Run | Fast six-frame sprint cycle, forward lean, alternating airborne and contact poses, arms pumping. |
| 4 Jump | Crouch, compress, take off, tuck knees, rise, apex. Keep body centered. |
| 5 Fall | Apex, open arms, descend, prepare landing, absorb impact, straighten. |
| 6 Sit | Brief shifting weight, knees bend, sit, hands rest, familiar lands, hold seated pose. |
| 7 Sleep | Seated dozing, eyelids close, head droops, tiny breathing loop, familiar dims. |
| 8 Dragged | Suspended from the back of the jacket, limp swinging boots, curious expression, familiar hovers alongside. |
| 9 Climb | Fingers grip a vertical edge, knees tuck, boots brace, shoulders rise, settle into a held grip. Do not draw a wall. |
| 10 Greet | Look toward viewer, raise hand, wave twice, soften smile, lower hand. |
| 11 Aura | Grounded power-up stance, hands open, expression focused, shoulder and cloak react. Preserve clear edges and leave aura to the app. |
| 12 Flare | Twist torso, gather energy near chest, sweep both arms outward, finish in wide stance. |
| 13 Nova | Two hands rise, crouch and gather energy, stretch into a dramatic burst pose, hold and recover. |

รวมทั้ง 13 แถวเป็น PNG เดียว เช่น ช่องละ 128 × 128 จะได้ภาพ 768 × 1664 พิกเซล ตรวจ alignment และ alpha ก่อนนำเข้า

## ตัวอย่างหกเฟรม 3 × 2

> Original 2D Japanese anime game character sprite sheet, exactly six frames in a 3×2 grid, equal square cells, reading order left to right and top to bottom. Cute chibi expedition hunter with ink-blue swept hair and pale forelock, a teal field jacket with brass compass clasp, slate trousers and amber boots. Tiny luminous moth familiar. Frames 1–2 idle breathing, 3–4 alternating sprint poses, 5 mid-air jump, 6 hands-open energy burst pose. Consistent chibi proportions, outfit, camera and scale, crisp cel shading, fully transparent background, no labels, no grid lines, no text.

