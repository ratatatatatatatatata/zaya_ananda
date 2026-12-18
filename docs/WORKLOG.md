# WORKLOG — Claude ↔ ChatGPT ажлын тэмдэглэл

> Шинэ бичлэгийг **хамгийн дээр** нэм. AI бүр ажил эхлэхээсээ өмнө дээд 3–5 бичлэгийг уншина.
> Add new entries at the **top**. Each agent reads the latest 3–5 entries before starting.

## Загвар / Template

```md
### YYYY-MM-DD — <Claude | ChatGPT> — <товч гарчиг>
- **Status:** ✅ done | 🚧 in progress | ⛔ blocked
- **Branch / PR:** <branch> / <PR link>
- **Changed:** <гол файлууд, юу хийсэн>
- **SQL / env needed:** <байхгүй бол "none">
- **Checks:** <tsc / test / build үр дүн>
- **Notes for next agent:** <дутуу зүйл, анхааруулга, санал>
```

---

### 2026-12-18 — Claude — Админ самбарыг цэгцэлж, зочдын урсгалыг хялбарчилсан (хэрэглэгчийн шууд хүсэлт)
- **Status:** ✅ done
- **Branch / PR:** `claude/vigilant-bardeen-df4mqa`
- **Changed:**
  - **Админ (`app/admin/page.tsx`):** 18 цэсийг 3 бүлэгт хуваасан (Өдөр тутмын ажил / Контент / Сайтын тохиргоо), хэсэг бүрт гарчиг + товч тайлбар. Гар утсан дээр урт жагсаалтын оронд нэг `<select>` сонгогч. Сонгосон таб URL `#hash`-д хадгалагдана (refresh/холбоос). Тойм: "Анхаарах зүйлс" (хүлээгдэж буй захиалга, цаг/аялал, зурвас — дарвал тухайн таб руу), "Шуурхай үйлдэл" (засал/сургалт/бүтээгдэхүүн/сурталчилгаа нэмэх формыг шууд нээнэ), орлого = зөвхөн баталгаажсан захиалга, төлөвийн өнгөт шошго. Зурвас — карт хэлбэрээр бүтэн текст, mailto/tel, inline хариу. Хэрэглэгч — хайлт. Үйлдлийн дараа toast мэдэгдэл (alert-ын оронд). "demo" бичвэрүүд хасагдсан (`data/strings.ts` × 5 хэл).
  - **Сэтгэгдэл таб** өмнө нь `data/content.ts`-ийн засагдахгүй статик өгөгдөл харуулдаг байсан → одоо бодит сэтгэгдлийн удирдлага (`AdminJourney mode="reviews"`).
  - `components/AdminJourney.tsx`: `mode` prop ("orders" | "reviews"); анх нээхэд хүлээгдэж буй/өгөгдөлтэй дэд табыг автоматаар сонгоно; "Бүтээгдэхүүн, бусад" — курсгүй бүх захиалга (жишээ нь үйлчилгээ) энд орно, өмнө нь аль ч жагсаалтад харагддаггүй байсан.
  - `components/AdminContentManager.tsx`: `autoNew` prop. `components/Icon.tsx`: шинэ дүрсүүд (mail, users, image, cog, gift, megaphone, moon, file, gem, plus, external, phone, search).
  - **Зочид:** нэвтрэх/бүртгүүлсний дараа өмнөх хуудас руугаа буцна (`lib/return-to.ts` — зөвхөн дотоод зам, open-redirect хамгаалалттай; `components/AuthLink.tsx`; ServiceBooking, JourneyBooking, PurchaseBox, CourseComments, learn, admin). Өмнө нь цаг захиалах гэж нэвтэрсэн хүн `/account` руу шидэгддэг байсан.
  - Сурталчилгааны popup зөвхөн нүүр хуудсанд (2.5с дараа), гар утсан дээр "Дэлгэрэнгүй" товч бичвэртэй давхцахгүй (`components/PromoModal.tsx`).
  - "Бидний тухай": хуучин HTML хэлбэрээр хадгалагдсан бичвэрт `<p>` таг дэлгэцэнд гардаг байсныг зассан (`app/about/page.tsx`).
  - Доод цэс (BottomNav) админ хуудсанд нуугдсан.
- **SQL / env needed:** none
- **Checks:** `tsc` OK; `next build` OK (mock backend); тест 41/42 — унасан нь өмнөөс байсан `upload signing …` (reel-media). Playwright-аар шалгасан: popup /services дээр гарахгүй, / дээр гарна; `/item/s1` → нэвтрэх → `/item/s1` руу буцна; `//evil.com` → `/account`; админ шуурхай товч форм нээнэ; 1440 / 390px.
- **Notes for next agent:** Админы шинэ бичвэрүүд бусад админ компонентын адил зөвхөн монголоор (админ UI монгол хэлтэй). Зурвасанд "уншсан" төлөв байхгүй тул тэмдэг нь нийт зурвасын тоо — хэрэгтэй бол `messages.read` багана нэмэх тусдаа TASK.

### 2026-11-05 — Claude — Нүүр хуудаснаас scroll-marquee хассан (хэрэглэгчийн хүсэлт)
- **Status:** ✅ done
- **Branch / PR:** `claude/sleepy-heisenberg-glw4pz`
- **Changed:** "Бидний ертөнц / Засал, сургалт, ариун бэлгүүд" зургийн туузыг бүрэн хассан: `components/home/HomeMarquee.tsx` устгасан, `app/page.tsx` (render + products татах хасагдсан), `app/home-hero.css` (marquee CSS), `data/strings.ts` (`home.marqueeEyebrow/Title` × 5 хэл). Дараалал: Hero → Бидний зорилго → Танилцуулга видео → бусад.
- **SQL / env needed:** none
- **Checks:** tsc OK; хөтөч дээр алдаагүй, overflow 0.
- **Notes for next agent:** Хэрэглэгч marquee-г хүсээгүй — нүүр хуудсанд CMS зургийн тууз дахин бүү нэм.

### 2026-11-04 — Claude — Сайтын хурдны шалгалт ба сайжруулалт (хэрэглэгчийн шууд хүсэлт)
- **Status:** ✅ done
- **Branch / PR:** `claude/sleepy-heisenberg-glw4pz`
- **Changed:**
  - **Зураг:** `lib/img.ts` `imgSrc(src, width)` — Supabase public storage зургийг `/_next/image`-ээр дамжуулж (WebP/AVIF, өргөнд тааруулсан, CDN кэш). Анхны файл өөрчлөгдөхгүй. 29 нийтийн компонентод хэрэглэсэн (карт 640–828, avatar 128–384, дэлгэрэнгүй 1200, lightbox 1920) + жагсаалтын зургуудад `loading="lazy"`. `next.config.mjs` `images` (remotePatterns `*.supabase.co/storage/v1/object/public/**`, sizes, 30 хоног TTL). data:/`/public`/signed URL хэвээр.
  - **Signed URL кэш:** `lib/supabase.ts` `signedDownloadUrlCached` (URL 6 цаг, кэш 3 цаг; алдаатай URL кэшлэхгүй) → `lib/hero-video.ts`, `app/page.tsx`, `app/p/[id]/page.tsx`. Үр дүнд `/courses`, `/gift`, `/services`, `/shop`, `/merge` ƒ (dynamic) → ○ (ISR 300с) болсон.
  - **Lazy зурхай:** `components/home/ZurhaiPanels.tsx` (MergeToorog, NatalChart, InlineDestinyMatrix — товч дарахад ачаална). Нүүрийн First Load JS 340 → 275 kB.
- **SQL / env needed:** none. ⚠️ Vercel Image Optimization квот (Hobby багцад сар бүр хязгаартай) — ихэсвэл Vercel dashboard-оос хянах.
- **Checks:** tsc OK; build OK; тест 36/37 (өмнөх #37). next start: ISR хуудсууд `x-nextjs-cache: HIT` 12–50ms; гадны host `/_next/image` → 400.
- **Notes for next agent:**
  - `listJourneys` нь санаатайгаар кэшгүй (`lib/journeys-db.ts` тайлбар) тул `/`, `/ayalal`, `/about`, `/teachers` dynamic хэвээр — хурдасгах бол богино (≈60с) кэш + `revalidatePath`-ийг сайн туршиж хийх тусдаа TASK.
  - Хуучин base64 (`data:image`) CMS зургууд optimizer-оор шахагдахгүй, HTML-д шууд орно — Storage руу шилжүүлэх migration тусдаа TASK.

### 2026-11-04 — Claude — Нүүр хуудсанд хөдөлгөөнт, загварлаг хэсгүүд (хэрэглэгчийн шууд хүсэлт)
- **Status:** ✅ done
- **Branch / PR:** `claude/sleepy-heisenberg-glw4pz`
- **Changed:** Хэрэглэгчийн өгсөн 2 гадны prompt-оос (Halloween scroll, 3D portfolio) зөвхөн техникийг авсан; тэдний asset/контентыг ашиглаагүй.
  - Hero: гарчиг үг үгээр маскнаас дээш гарна (`CinematicLanding.tsx`), зурган дээр гэрлийн бөөмс (`components/home/HeroMotes.tsx`, canvas), үндсэн CTA соронзон эффект (`components/motion/Magnet.tsx`).
  - Курсорыг дагах дулаан гэрэл (`components/home/LanternCursor.tsx`, зөвхөн нарийн заагч).
  - Шинэ "Бидний зорилго" хэсэг — scroll-оор тэмдэгт бүр тодорно (`components/home/HomeManifesto.tsx`).
  - Шинэ scroll-marquee — CMS-ийн үйлчилгээ/сургалт/бүтээгдэхүүний зургууд 2 мөрөөр эсрэг чиглэлд, `/item/[id]` рүү холбоостой (`components/home/HomeMarquee.tsx`; 4-өөс цөөн зурагтай бол харагдахгүй).
  - `app/page.tsx` (products татах, шинэ хэсгүүд), `app/home-hero.css`, `app/tokens.css` (`--hero-mote/lantern/faint`), `data/strings.ts` (4 шинэ түлхүүр × 5 хэл).
- **SQL / env needed:** none
- **Checks:** `tsc` OK; `next build` OK; тест 36/37 (өмнөх reel-media #37). 320–1920px overflow 0, 5 хэл (CJK мөр таслалт засагдсан), reduced-motion үед бүх хөдөлгөөн унтарна.
- **Notes for next agent:** Дараалал: Hero → Бидний зорилго → Marquee → Танилцуулга видео → бусад. Manifesto бичвэр `home.manifesto` түлхүүрт.

### 2026-11-04 — Claude — T-001 Нүүр хуудасны hero шинэчлэл
- **Status:** ✅ done
- **Branch / PR:** `claude/sleepy-heisenberg-glw4pz`
- **Changed:** `components/cinematic/CinematicLanding.tsx` (шинэ бүтэц: текст + зураг, 2 CTA, framer-motion scroll parallax хасагдсан), `app/home-hero.css` (шинэ, `zh-hero*` классууд), `app/tokens.css` (`--hero-*` 13 токен), `app/layout.tsx` (CSS import).
- **SQL / env needed:** none
- **Checks:** `tsc` OK; `next build` OK (mock backend); тест 36/37 — `upload signing …` тест өмнөөс нь унасан, энэ өөрчлөлттэй холбоогүй. 320–1920px хэвтээ overflow байхгүй, 5 хэл шалгасан.
- **Notes for next agent:** `app/cinematic.css`, `app/classic.css`, `app/responsive.css` доторх хуучин `.discovery-hero*` дүрмүүд одоо ашиглагдахгүй (`.discovery-hero-stats`, `.discovery-kicker` бусад хэсэгт ашиглагдсаар байгаа тул тэдгээрийг бүү устга). Цэвэрлэх бол тусдаа TASK болго. Унасан тест: `tests/reel-media.test.cjs` #37.

### 2026-11-04 — Claude — Үүрэг: ChatGPT удирдагч (20%), Claude гүйцэтгэгч (80%)
- **Status:** ✅ done
- **Branch / PR:** `claude/sleepy-heisenberg-glw4pz`
- **Changed:** `AGENTS.md` — §0 үүрэг хуваарь, §6 TASK формат, §7 REPORT формат; `docs/CHATGPT-START.md` — ChatGPT-д өгөх удирдагчийн prompt болон TASK↔REPORT урсгал.
- **SQL / env needed:** none
- **Checks:** зөвхөн баримт бичиг.
- **Notes for next agent:** Цаашид ажил ChatGPT-ийн `=== TASK for Claude ===` блокоор ирнэ; Claude дуусгаад `=== REPORT from Claude ===` өгнө.

### 2026-11-04 — Claude — Хамтын ажиллагааны тохиргоо
- **Status:** ✅ done
- **Branch / PR:** `claude/sleepy-heisenberg-glw4pz`
- **Changed:** `AGENTS.md` (хамтын дүрэм, ChatGPT Codex автоматаар уншдаг), `CLAUDE.md` (AGENTS.md-г импортлоно), `docs/WORKLOG.md` (энэ файл), `docs/CHATGPT-START.md` (ChatGPT вэб чатад хуулж өгөх эхлэлийн prompt).
- **SQL / env needed:** none
- **Checks:** зөвхөн баримт бичиг, код өөрчлөгдөөгүй.
- **Notes for next agent:** Төслийн бүрэн context `HANDOFF.md`-д. Сүүлийн кодын ажил: podcast/Gift мөрийн inline тоглуулалт, хуудасны байрлал хадгалах (commit `249618b`).
