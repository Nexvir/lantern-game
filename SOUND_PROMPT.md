# پرامت ساخت صداها با AI (اختیاری)

بازی «فانوس‌دار» فعلاً همهٔ صداها را با WebAudio به‌صورت زنده می‌سازد (`js/audio.js`) و بدون هیچ فایل صوتی با `file://` کار می‌کند. اگر خواستی صداها را با ابزار AI بسازی، از پرامت زیر استفاده کن و فایل‌ها را در پوشهٔ `sounds/` کنار `index.html` بگذار، سپس در `js/audio.js` خط `usePack:false` را به `usePack:true` تغییر بده. هر صدایی که فایلش نباشد،خودبه‌خود همان نسخهٔ سنتز‌شده پخش می‌شود.

## پرامت (انگلیسی، آمادهٔ کپی)

> Create a cohesive sound-effects pack for a dark Persian-fantasy 3D action-adventure game called **Lanternbearer**. The protagonist is a lone lantern keeper carrying a scythe-spear through foggy marshes, reed villages, and ash-covered battlefields. **Style:** atmospheric, grounded, organic, handcrafted; subtle Persian/near-eastern modal ambience (D Hijaz / D minor), no sci-fi synths, no modern EDM, no cartoon exaggeration. Warm fire and lantern metal, wet wood, heavy cloth, steel that rings but never shrill. **Technical:** clean 48 kHz stereo WAV or high-bitrate MP3, seamless looping where marked, no voice, no music melody except the night ambience, peaks around -3 dB, runtime under 2 seconds for one-shots. Generate one separate file per name:
>
> 1. `swing.mp3` — light scythe-spear swipe through damp air, short whoosh with a faint metallic edge (0.25 s)
> 2. `heavy.mp3` — heavy two-handed weapon swing, deeper airflow and weight (0.4 s)
> 3. `hit.mp3` — blade biting into bone/armor, crisp impact + short inharmonic steel ring (0.3 s)
> 4. `hurt.mp3` — player struck, muffled thud, cloth tear, low pained grunt without words (0.35 s)
> 5. `flame.mp3` — sudden burst of lantern fire, roaring heat and crackling sparks (0.7 s)
> 6. `ward.mp3` — shield of light, warm glassy bell chime with shimmering tail (1.1 s)
> 7. `potion.mp3` — drinking a herbal tonic, glass clink and soft rising bubbles (0.5 s)
> 8. `pickup.mp3` — gathering herbs / wood / stone, dry wooden pluck (0.2 s)
> 9. `lamp.mp3` — lighting a roadside lantern, gentle bronze bell and flame catching (1.0 s)
> 10. `howl.mp3` — lone dark wolf howling in the mist, distant and mournful, no words (1.6 s)
> 11. `boss.mp3` — deep war horn announcing the Marsh Mourner, ominous low brass (1.8 s)
> 12. `level.mp3` — soft ascending four-note Persian modal chime, rewarding but understated (0.7 s)
> 13. `ui.mp3` — subtle wooden click for menu choices (0.1 s)
> 14. `build.mp3` — hammer striking timber and iron at a village construction site (0.4 s)
> 15. `zone.mp3` — mist parting to reveal a new region, airy shimmering chord (1.4 s)
> 16. `gate.mp3` — heavy wooden gate taking an impact, creaking iron bands (0.35 s)
> 17. `thud.mp3` — low earth/structure impact, dust and stone (0.3 s)
> 18. `die.mp3` — enemy collapsing, descending groan + armor clatter (0.5 s)
> 19. `wind.mp3` — **looping**, cold marsh wind through reeds, slow gusts, no harsh hiss (8–12 s)
> 20. `fire.mp3` — **looping**, close lantern flame, quiet crackle and warm hum (6–10 s)
> 21. `night.mp3` — **looping**, night ambience: low D drone, far crickets, occasional distant soft plucked string in D Hijaz, sparse and melancholic (20–30 s)
>
> Keep the overall mix quiet and spacious so combat impacts remain clear.

## پرامت کوتاه فارسی (اگر ابزارت فارسی بهتر می‌فهمد)

> مجموعهٔ صداهای بازی «فانوس‌دار»، فانتزی تاریخی ایرانی و تار و مه‌آلود: باد سرد مرداب، شعلهٔ فانوس، وزش داس‌نیزه در هوای مرطوب، برخورد تیغه با زره، زوزهٔ گرگ تیره در مه، زنگ گرم روشن شدن فانوس، کوبهٔ چوب و آهن موقع ساخت روستا، و بمِ ملایم شب با یک نتِ پراکنده در دستگاه دی‌هجاز. صداها طبیعی، کم‌حجم، بدون موسیقی پرشتاب و بدون صدای انسان باشند؛ هر صدا یک فایل جدا با حداکثر ۲ ثانیه (برای محیط ۸ تا ۳۰ ثانیه و قابل لوپ)، کیفیت ۴۸ کیلوهرتز، بدون کلیپینگ.

## نحوهٔ اتصال

1. فایل‌ها را دقیقاً با نام‌های بالا (`sounds/swing.mp3` …) در پوشهٔ `sounds/` بگذار.
2. در `js/audio.js` مقدار `usePack:false` → `usePack:true` شود.
3. بازی را باز کن؛ `SFX.play()` از فایل‌های تو استفاده می‌کند و هر فایلِ نبوده یا corrupt، به‌جای خود صدای سنتز‌شده را پخش می‌کند.

> نکته: برای-loop شدن صداهای محیطی (`wind`, `fire`, `night`) فعلاً مکانیزم سنتز رویه‌ای استفاده می‌شود. اگر فایل‌های لوپ هم خواستی، بگو تا `SFX.loadPack()` را طوری تغییر دهم که آن سه فایل را هم به‌جای باد/آتش/بم پخش کند.
