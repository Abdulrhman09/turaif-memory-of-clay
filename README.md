<p align="center"><img src="media/keyart.png" alt="الطريف: ذاكرة الطين" width="860"></p>

<h1 align="center">الطريف: ذاكرة الطين<br>Turaif: Memory of Clay</h1>

<p align="center">
  <a href="https://abdulrhman09.github.io/turaif-memory-of-clay/"><b>▶ العب من المتصفح | Play in your browser</b></a><br>
  <a href="#العربية">العربية</a> · <a href="#english">English</a>
</p>

<h2 id="العربية" dir="rtl">العربية</h2>

<div dir="rtl">

لعبة مغامرة ثنائية الأبعاد في حي الطريف التاريخي بالدرعية، من تطوير **استوديو دارنا**. تلمس نورة عتبة أثل منقوشة في ورشة ترميم، فيغطي العج المكان، ويصحى راشد في وادي حنيفة قبل قرون. الألوان باهتة والجدران تنسى أهلها، وعليك ترجّع للمكان ذاكرته.

هذا المستودع فيه **المقطع القابل للعب من المتصفح**: المقدمة ومرحلة وادي حنيفة، وتنتهي بمواجهة حارس البستان. مدته بضع دقائق، ويشتغل على الكمبيوتر والجوال بدون تحميل.

| | |
|---|---|
| ![ورشة الترميم](media/screenshots/workshop.png) | ![وادي حنيفة](media/screenshots/wadi.png) |
| ![السواني](media/screenshots/well.png) | ![حارس البستان](media/screenshots/warden.png) |

### وش في المقطع

- قصة وحوار باللهجة النجدية، ونسخة إنجليزية كاملة تبدّل بينهما بأي وقت.
- الوادي يبدأ باهت اللون، ويرجع لونه مع كل ذكرى تلقاها.
- ذكرتان، وكل وحدة معها معلومة حقيقية عن المكان.
- يدعم لوحة المفاتيح واللمس ويد التحكم.
- كل الرسم مكتوب بالكود على لوحة Canvas، والأصوات مولّدة في المتصفح، وبدون أي مكتبة خارجية.

### التحكم

| الحركة | لوحة المفاتيح | يد التحكم |
|---|---|---|
| المشي | الأسهم أو `A` `D` | العصا اليسرى |
| القفز | `Space` | A |
| الضرب | `J` | X |
| الاندفاع | `Shift` | B |
| التفاعل | `E` | Y |
| الإيقاف | `P` | Start |

### النسخة الكاملة

النسخة الكاملة مبنية على Godot 4 لويندوز: 56 منطقة، و14 حكاية مصورة، ومدة لعب من 3 إلى 4 ساعات، ولعب تعاوني للاعبين، بالعربي والإنجليزي. ملفاتها المصدرية ليست في هذا المستودع.

### تشغيله على جهازك

</div>

```bash
git clone https://github.com/Abdulrhman09/turaif-memory-of-clay.git
cd turaif-memory-of-clay
npx serve .
```

<div dir="rtl">

والأمر `npm install && npm test` يشغّل لاعباً آلياً يخلّص المقطع من أوله لآخره باللغتين، ويتأكد إن ما فيه طريق مسدود ولا نص ناقص.

### التاريخ والخيال

القصة وشخصياتها خيالية. المعلومات اللي تظهر مع الذكريات تستند إلى [تقييم ICOMOS لحي الطريف 2010](https://whc.unesco.org/document/152384) وإلى ما نُشر عن السواني في نجد، وحي الطريف مسجل في [قائمة التراث العالمي](https://whc.unesco.org/en/list/1329). هذا عمل مستقل ولا يمثل أي جهة رسمية.

### الحقوق

جميع الحقوق محفوظة لعبدالرحمن المشعل. التفاصيل في [RIGHTS.md](RIGHTS.md).

</div>

---

<h2 id="english">English</h2>

A 2D action-adventure set in the historic At-Turaif district of Diriyah, by **Darna Studio**. Noura touches a carved tamarisk beam in a restoration workshop, dust swallows the room, and Rashid wakes in Wadi Hanifa centuries earlier. The colours are fading and the walls are forgetting their people. Your task is to give the place its memory back.

This repository holds the **playable browser chapter**: the prologue and Wadi Hanifa, ending with the Warden of the Grove. It takes a few minutes, on a computer or a phone, with nothing to install.

### In this chapter

- Story and dialogue in the Najdi dialect, with a full English version you can switch to at any time.
- The wadi starts drained of colour, and each memory you find brings some of it back.
- Two memories, each with a real fact about the place.
- Keyboard, touch and gamepad controls.
- Everything is drawn in code on a canvas, the sounds are synthesised in the browser, and there are no libraries.

### Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Move | Arrows or `A` `D` | Left stick |
| Jump | `Space` | A |
| Strike | `J` | X |
| Dash | `Shift` | B |
| Interact | `E` | Y |
| Pause | `P` | Start |

### The full game

The full game is built in Godot 4 for Windows: 56 areas, 14 illustrated tales, 3 to 4 hours of play and two-player co-op, in Arabic and English. Its source is not in this repository.

### How it is built

| Path | What it does |
|---|---|
| `js/game.js` | Level, physics, combat, drawing, input |
| `js/strings.js` | Every line of text, in both languages |
| `js/sound.js` | Synthesised sound effects |
| `tests/playthrough.mjs` | A bot that finishes the chapter in both languages (`npm install && npm test`) |

### History and fiction

The story and its characters are fictional. The facts shown with the memories draw on the [ICOMOS evaluation of At-Turaif, 2010](https://whc.unesco.org/document/152384) and on published accounts of well-drawing in Najd. At-Turaif is on the [World Heritage List](https://whc.unesco.org/en/list/1329). This is an independent work and does not represent any official body.

### Rights

All rights reserved, Abdulrhman Almeshal. See [RIGHTS.md](RIGHTS.md).
