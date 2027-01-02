# راهنمای سرزمین خاکستر (مپ ۲)

## محتویات
- index.html — پیش‌نمایش کامل؛ کد ساخت مپ، هیولاها، انیمیشن‌ها و صداها
- ashland.glb — مپ و هیولاها همراه با اسکلت و انیمیشن
- ashland-loader.js — بارگذاری مپ، برخورد، نور، مه، هیولاها و موتور صدا
- example.html — نمونه‌ی ساده‌ی اتصال
- sounds/ — 16 فایل صدا با فرمت WAV

## اجرا
index.html را در Chrome یا Edge باز کنید. اینترنت لازم است، چون three.js از CDN بارگذاری می‌شود.
example.html و بازی خودتان باید با سرور محلی باز شوند، نه با دابل‌کلیک:

    npx serve

یا افزونه‌ی Live Server در VS Code.

## اضافه کردن به بازی
1. ashland.glb و ashland-loader.js را کنار فایل‌های بازی بگذارید.
2. در importmap باید three و three/addons/ تعریف شده باشند. نسخه‌ی استفاده‌شده 0.170.0 است.
3. نور، مه و آسمان مپ ۱ را هنگام ورود خاموش کنید و far دوربین را حداقل ۱۲۰۰ بگذارید.

```js
import { loadAshland, createAshlandAudio } from './ashland-loader.js';

const map2 = await loadAshland(scene, './ashland.glb', { lineup: false });
player.position.copy(map2.spawn);

// در حلقه‌ی بازی
map2.move(player.position, dx, dz);  // حرکت با برخورد و ارتفاع زمین
map2.update(delta, player.position); // انیمیشن، نور و ذرات

map2.zoneAt(x, z);   // منطقه‌ی فعلی یا null
map2.hazardAt(x, z); // 'lava' یا 'water' یا null
map2.dispose();      // خروج از مپ ۲
```

گزینه‌ی lineup: false صف نمایشی هیولاها کنار دروازه را حذف می‌کند.

## هیولاها
| type | نام | منطقه | آسیب پیشنهادی |
|---|---|---|---|
| ogre | غول دروازه‌بان | دروازه‌ی خاکستر | 25 |
| troll | ترول پل | پرتگاه بی‌انتها | 25 |
| stalker | نگرنده | جنگل زمزمه‌ها | 15 |
| drowned | غرق‌شده | مرداب غرق‌شدگان | 10 |
| shade | سایه‌ی خاموش | شهر خاموش | 10 |
| ghoul | گورخوار | گورستان فراموش‌شدگان | 10 |
| spider | عنکبوت خاکستر | لانه‌ی مادر عنکبوت | 12 |
| skeleton | استخوان‌سالار | دشت استخوان | 15 |
| cultist | کاهن چشم | برج چشم بیدار | 10 |
| king | پادشاه خاکستر و ترس | تخت‌گاه وحشت | 40 |

انیمیشن‌های هر هیولا: idle، walk، attack، hit، death، roar

```js
for (const m of map2.monstersNear(player.position, 12)) {
  m.face(player.position, delta);
  m.play('attack');
}
// لحظه‌ی برخورد ضربه، به ثانیه:
// m.info.attackDur * m.info.strike
```

هیولاها در لودر هوش مصنوعی، جان و مبارزه ندارند؛ این بخش را در بازی خودتان بنویسید.
حمله‌ها در index.html فقط نمایشی هستند.

## صداها
```js
const audio = createAshlandAudio(); // بعد از اولین کلیک یا کلید کاربر
audio.play('roar', { volume: 1, pan: 0, pitch: 0.8 });
```

نام‌ها: roar، swing، impact، grunt، death، stalker، gurgle، whisper، ghoul، chitter، rattle، chant، king، heartbeat، hurt، wind

صداها با کد تولید شده‌اند و ضبط واقعی نیستند. می‌توانید به‌جای آن‌ها از فایل‌های پوشه‌ی sounds استفاده کنید.

## کلیدهای پیش‌نمایش
WASD حرکت، Shift دویدن، F پرواز، Space و C بالا و پایین، M نقشه
روی نزدیک‌ترین هیولا: X حمله، H ضربه خوردن، K مرگ، R نعره، T راه رفتن، V صدا

## رفع مشکل
- مپ بارگذاری نمی‌شود: صفحه را با سرور محلی باز کنید و مسیر ashland.glb را بررسی کنید.
- صدا پخش نمی‌شود: مرورگر تا اولین کلیک یا فشردن کلید اجازه‌ی پخش نمی‌دهد.
- بازی کند است: در index.html گزینه‌ی Bloom و در بازی سایه‌ها را خاموش کنید.
- درخت‌ها در نرم‌افزار سه‌بعدی دیده نمی‌شوند: آن نرم‌افزار باید از EXT_mesh_gpu_instancing پشتیبانی کند.
