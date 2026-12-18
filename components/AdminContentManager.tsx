"use client";

import { useImageUpload } from "@/lib/use-image-upload";

import { useCallback, useEffect, useState } from "react";
import { itemTeachers, normalizeTeachers } from "@/lib/item-teachers";
import { TeacherPicker, teacherDraft, type TeacherDraft } from "./TeacherPicker";
import { formatMNT } from "@/lib/format";
import { RichTextEditor } from "@/components/RichTextEditor";
import { SERVICE_GROUPS, COURSE_CATS, COURSE_LEVELS, PRODUCT_CATS } from "@/data/cms-taxonomy";
import { ZODIACS, ALL_ZODIACS_KEY } from "@/data/zodiac";
import { weekdayLabels, DEFAULT_BOOKING_DAYS, DEFAULT_START_HOUR, DEFAULT_END_HOUR } from "@/lib/booking-slots";
import { useMoods } from "@/lib/moods";
import { isSectionReel } from "@/lib/section-reels";
import { uploadReelMedia } from "@/lib/reel-upload";
import { embedSrc, isVideoLink } from "@/lib/video-embed";
import type { CmsItem, TeacherPreset, CmsTranslations } from "@/lib/types";

const EMPTY = { title: "", category: "", summary: "", body: "", price: "", mode: "online", link: "", videoLessons: "", students: "", views: "", teacherName: "", teacherImage: "", teacherRole: "", teacherInfo: "", accessDays: "", level: "anhan", nextNote: "", nextItemId: "" };

const LANG_TABS = [
  { k: "mn" as const, l: "🇲🇳 Монгол" },
  { k: "en" as const, l: "🇬🇧 English" },
  { k: "ko" as const, l: "🇰🇷 한국어" },
  { k: "ja" as const, l: "🇯🇵 日本語" },
  { k: "zh" as const, l: "🇨🇳 中文" },
];
type TrLang = "en" | "ko" | "ja" | "zh";

const SB_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

async function uploadVideo(file: File, onProgress: (p: number) => void): Promise<string> {
  const r = await fetch("/api/admin/video-upload-url", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: file.name }) });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || "Байршуулах URL авахад алдаа гарлаа.");
  const { uploadUrl, path } = (await r.json()) as { uploadUrl: string; path: string };
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    if (SB_ANON) { xhr.setRequestHeader("apikey", SB_ANON); xhr.setRequestHeader("authorization", "Bearer " + SB_ANON); }
    xhr.setRequestHeader("x-upsert", "true");
    if (file.type) xhr.setRequestHeader("content-type", file.type);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Байршуулалт амжилтгүй (" + xhr.status + "): " + String(xhr.responseText).slice(0, 160))));
    xhr.onerror = () => reject(new Error("Сүлжээний алдаа. Дахин оролдоно уу."));
    xhr.send(file);
  });
  return path;
}

function srtToVtt(s: string): string {
  const body = s.replace(/\r+/g, "").replace(/(\d\d:\d\d:\d\d),(\d{1,3})/g, "$1.$2");
  return /^WEBVTT/.test(body.trim()) ? body : "WEBVTT\n\n" + body;
}

type LessonRow = { title: string; path: string; url?: string; quality: string; subtitles?: string; filename?: string; uploading?: boolean; progress?: number };

const MAX_IMAGES = 3;

/** `autoNew` — админы "Шуурхай үйлдэл"-ээс ирвэл нэмэх формыг шууд нээнэ. */
export function AdminContentManager({ kind, fixedCategory, autoNew = false }: { kind: CmsItem["kind"]; fixedCategory?: string; autoNew?: boolean }) {
  const { uploadImage, isUploading, hasPendingUploads } = useImageUpload();
  const MOODS = useMoods();
  const [items, setItems] = useState<CmsItem[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [imageUploading, setImageUploading] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [selectedTeachers, setSelectedTeachers] = useState<TeacherDraft[]>([]);
  const [teachers, setTeachers] = useState<TeacherPreset[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [langTab, setLangTab] = useState<"mn" | TrLang>("mn");
  const [i18n, setI18n] = useState<CmsTranslations>({});
  const [moods, setMoods] = useState<string[]>([]);
  /** Энергийн заслын цаг захиалгын хуваарь — зөвхөн kind === "service" үед ашиглана */
  const [bookingDays, setBookingDays] = useState<number[]>(DEFAULT_BOOKING_DAYS);
  const [bookingStart, setBookingStart] = useState(String(DEFAULT_START_HOUR));
  const [bookingEnd, setBookingEnd] = useState(String(DEFAULT_END_HOUR));
  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const setTr = (l: TrLang, field: "title" | "body", v: string) =>
    setI18n((prev) => ({ ...prev, [l]: { ...(prev[l] || {}), [field]: v } }));

  const load = useCallback(() => {
    fetch("/api/admin/content", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setItems((d.items || []).filter((i: CmsItem) => {
        if (i.kind !== kind || isSectionReel(i)) return false;
        if (!fixedCategory) return true;
        // "Бүтээгдэхүүн" таб: "Чулуунууд" биш бүх бүтээгдэхүүнийг харуулна (ангилал огт
        // онооогүй хуучин бичлэгүүд ч энд харагдаж, админ дараа нь олж засварлах боломжтой байх ёстой)
        if (fixedCategory === "Бүтээгдэхүүн") return i.category !== "Чулуунууд";
        return i.category === fixedCategory;
      })))
      .catch(() => {});
  }, [kind, fixedCategory]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (Array.isArray(d?.settings?.teachers)) setTeachers(d.settings.teachers); })
      .catch(() => {});
  }, [open]);

  const multiImage = kind === "product";

  async function addImage(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setImageUploading(true);
    try {
      const datas: string[] = [];
      for (const f of files.slice(0, MAX_IMAGES)) datas.push(await uploadImage(f));
      setImages((prev) => (multiImage ? [...prev, ...datas].slice(0, MAX_IMAGES) : [datas[0]]));
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "Зураг алдаа"); } finally { setImageUploading(false); }
    e.target.value = "";
  }

  const updLesson = (idx: number, patch: Partial<LessonRow>) =>
    setLessons((ls) => ls.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
  async function onPickVideo(e: React.ChangeEvent<HTMLInputElement>, idx: number) {
    const file = e.target.files?.[0]; if (!file) return;
    updLesson(idx, { uploading: true, progress: 0, filename: file.name });
    try {
      if (kind === "free") {
        const url = await uploadReelMedia(file, (p) => updLesson(idx, { progress: p }));
        updLesson(idx, { path: "", url, uploading: false, progress: 100 });
      } else {
        const path = await uploadVideo(file, (p) => updLesson(idx, { progress: p }));
        updLesson(idx, { path, url: "", uploading: false, progress: 100 });
      }
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "Видео байршуулахад алдаа."); updLesson(idx, { uploading: false }); }
  }
  async function onPickSub(e: React.ChangeEvent<HTMLInputElement>, idx: number) {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      let text = await file.text();
      if (/\.srt$/i.test(file.name) || !/^WEBVTT/.test(text.trim())) text = srtToVtt(text);
      updLesson(idx, { subtitles: text });
    } catch { setErr("Хадмал файл уншихад алдаа."); }
  }

  function resetForm() {
    setSelectedTeachers([]);
    setForm({ ...EMPTY, category: fixedCategory || "" }); setImages([]); setLessons([]); setI18n({}); setMoods([]);
    setBookingDays(DEFAULT_BOOKING_DAYS); setBookingStart(String(DEFAULT_START_HOUR)); setBookingEnd(String(DEFAULT_END_HOUR));
    setLangTab("mn"); setEditingId(null); setErr(""); setOpen(false);
  }
  function startNew() {
    setSelectedTeachers([]);
    setForm({ ...EMPTY, category: fixedCategory || "" }); setImages([]); setLessons([]); setI18n({}); setMoods([]);
    setBookingDays(DEFAULT_BOOKING_DAYS); setBookingStart(String(DEFAULT_START_HOUR)); setBookingEnd(String(DEFAULT_END_HOUR));
    setLangTab("mn"); setEditingId(null); setErr(""); setOpen(true);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (autoNew) startNew(); }, [autoNew]);
  function startEdit(it: CmsItem) {
    setSelectedTeachers(itemTeachers(it, teachers).map(teacherDraft));
    setForm({
      title: it.title || "", category: it.category || "", summary: it.summary || "", body: it.body || "",
      price: it.price != null ? String(it.price) : "", mode: it.mode || "online", link: it.link || "",
      level: it.level || "anhan", nextNote: it.nextNote || "", nextItemId: it.nextItemId || "",
      videoLessons: it.videoLessons != null ? String(it.videoLessons) : "",
      students: it.students != null ? String(it.students) : "", views: it.views != null ? String(it.views) : "",
      teacherName: it.teacherName || "", teacherImage: it.teacherImage || "",
      teacherRole: teachers.find((t) => t.name === it.teacherName)?.role || "", teacherInfo: it.teacherInfo || "",
      accessDays: it.accessDays != null ? String(it.accessDays) : "",
    });
    setImages(it.images && it.images.length ? it.images.slice(0, MAX_IMAGES) : it.image ? [it.image] : []);
    setI18n(it.i18n || {});
    setMoods(it.moods || []);
    setBookingDays(it.bookingDays && it.bookingDays.length ? it.bookingDays : DEFAULT_BOOKING_DAYS);
    setBookingStart(String(it.bookingStartHour ?? DEFAULT_START_HOUR));
    setBookingEnd(String(it.bookingEndHour ?? DEFAULT_END_HOUR));
    setLangTab("mn");
    setLessons((it.lessons || []).map((l) => ({ title: l.title || "", path: l.path || "", url: l.url || "", quality: l.quality || "1080p", subtitles: l.subtitles || "" })));
    setEditingId(it.id); setErr(""); setOpen(true);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (hasPendingUploads() || imageUploading || lessons.some(lesson => lesson.uploading)) { setErr("Upload дууссаны дараа хадгална уу."); return; }
    if (!form.title.trim()) { setErr("Гарчиг оруулна уу."); return; }
    if (selectedTeachers.some(teacher => !teacher.name.trim() || teacher.name.includes(","))) { setErr("Багш бүрийг тусдаа мөрөнд нэрээр нь нэмнэ үү."); return; }
    if (normalizeTeachers(selectedTeachers).length !== selectedTeachers.length) { setErr("Ижил нэртэй багшийг давхар сонгосон байна."); return; }
    setSaving(true); setErr("");
    const payload = {
      kind, ...form,
      teachers: normalizeTeachers(selectedTeachers),
      image: images[0] || "",
      images,
      i18n,
      moods,
      mode: kind === "course" ? form.mode : undefined,
      level: kind === "course" ? form.level : undefined,
      nextNote: kind === "course" ? form.nextNote : undefined,
      nextItemId: kind === "course" ? form.nextItemId : undefined,
      bookingDays: kind === "service" ? bookingDays : undefined,
      bookingStartHour: kind === "service" ? Number(bookingStart) : undefined,
      bookingEndHour: kind === "service" ? Number(bookingEnd) : undefined,
      // Гарчиггүй ч URL/видео оруулсан мөрийг устгахгүй — гарчиг хоосон бол автоматаар нэрлэнэ
      // (өмнө нь гарчиггүй бол мөрийг чимээгүй устгадаг байсан тул зөвхөн линк нэмэхэд алга болдог байсан).
      lessons: lessons.filter((l) => l.path || (l.url || "").trim()).map((l, i) => ({
        title: l.title.trim() || `Бичлэг ${i + 1}`,
        path: l.path, url: (l.url || "").trim(), quality: l.quality, subtitles: l.subtitles || "",
      })),
    };
    try {
      const res = await fetch("/api/admin/content", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Алдаа гарлаа."); }
      resetForm(); load();
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "Алдаа гарлаа."); } finally { setSaving(false); }
  }
  async function del(id: string) {
    if (!confirm("Энэ мэдээллийг устгах уу?")) return;
    await fetch("/api/admin/content?id=" + id, { method: "DELETE" }); load();
  }

  const isCourse = kind === "course";
  const isService = kind === "service";
  const isPromo = kind === "promo";
  const isFree = kind === "free";
  const isProduct = kind === "product";
  const isStoneCategory = isProduct && form.category === "Чулуунууд";
  const hasTeacher = kind === "course" || kind === "service";
  const hasMoods = kind === "course" || kind === "resource" || kind === "free";
  const catOptions: { group?: string; opts: string[] }[] =
    kind === "service" ? SERVICE_GROUPS.map((g) => ({ group: g.group, opts: g.subs }))
    : kind === "course" ? [{ opts: COURSE_CATS }]
    : kind === "resource" ? [{ opts: ["Зөвлөгөө", "Видео зөвлөгөө"] }]
    : kind === "product" ? [{ opts: PRODUCT_CATS }]
    : [];

  function toggleZodiac(key: string) {
    setMoods((ms) => {
      if (key === ALL_ZODIACS_KEY) return ms.includes(ALL_ZODIACS_KEY) ? [] : [ALL_ZODIACS_KEY];
      const withoutAll = ms.filter((m) => m !== ALL_ZODIACS_KEY);
      return withoutAll.includes(key) ? withoutAll.filter((m) => m !== key) : [...withoutAll, key];
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-ink">Нийт: {items.length}</h2>
        <button onClick={() => (open ? resetForm() : startNew())} className="btn btn-primary btn-sm">{open ? "Болих" : "+ Мэдээлэл нэмэх"}</button>
      </div>

      {open && (
        <form onSubmit={save} className="card space-y-4 p-5">
          {editingId && <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-700">Засварлаж байна</p>}

          {/* Зураг + видео зэрэгцээ */}
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-primary-50/40 p-4">
              <p className="mb-2 font-display font-semibold text-ink">
                {isPromo ? "Баннер зураг" : multiImage ? "Зураг (1–3 ширхэг)" : "Нүүр зураг"}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {images.map((img, i) => (
                  <div key={i} className="relative">
                    <img src={img} alt="" className={"rounded-xl object-contain " + (isPromo ? "h-40 w-full max-w-md" : "h-24 w-32")} />
                    <button type="button" onClick={() => setImages((arr) => arr.filter((_, x) => x !== i))}
                      className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-rose-500 text-xs font-bold text-white shadow">✕</button>
                    {i === 0 && images.length > 1 && <span className="absolute bottom-1 left-1 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-primary-700">Нүүр</span>}
                  </div>
                ))}
                {(multiImage ? images.length < MAX_IMAGES : images.length === 0) && (
                  <label className={"grid cursor-pointer place-items-center rounded-xl border border-dashed border-line text-2xl text-muted hover:bg-white/10 " + (isPromo ? "h-40 w-full max-w-md" : "h-24 w-32")}>
                    🖼+
                    <input disabled={imageUploading || saving} type="file" accept={kind === "free" ? "image/jpeg,image/png,image/webp,image/gif" : "image/*"} multiple={multiImage} onChange={addImage} className="hidden" />
                  </label>
                )}
              </div>
              {multiImage && <p className="mt-2 text-xs text-muted">Эхний зураг нүүр зураг болно. Дэлгэрэнгүй хуудсанд бүх зураг харагдаж, дарахад томорно.</p>}
            </div>

            <div className="rounded-2xl border border-line bg-primary-50/40 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-display font-semibold text-ink">{isCourse ? "Видео хичээлүүд" : "Видео"} <span className="text-sm font-normal text-muted">({lessons.length})</span></p>
                <button type="button" onClick={() => setLessons((ls) => [...ls, { title: "", path: "", quality: "1080p" }])} className="btn btn-outline btn-sm">{isCourse ? "+ Хичээл нэмэх" : "+ Видео нэмэх"}</button>
              </div>
              <p className="mb-3 text-xs leading-relaxed text-muted">{isCourse ? "Видео зөвхөн төлбөр баталгаажсан хэрэглэгчид харагдана." : "Видео дэлгэрэнгүй хуудсанд нээлттэй харагдана."}</p>
              <div className="space-y-2">
                {lessons.map((l, idx) => (
                  <div key={idx} className="space-y-2 rounded-xl border border-line bg-surface-3 p-3">
                    <div className="flex items-center gap-2">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-bold text-primary-700">{idx + 1}</span>
                      <input className="input flex-1" placeholder={isCourse ? "Хичээлийн гарчиг" : "Видеоны гарчиг"} value={l.title} onChange={(e) => updLesson(idx, { title: e.target.value })} />
                      <select className="input w-28 shrink-0" value={l.quality} onChange={(e) => updLesson(idx, { quality: e.target.value })}>
                        <option value="480p">480p</option><option value="720p">720p</option><option value="1080p">1080p</option><option value="1440p">1440p (2K)</option><option value="4K">4K</option>
                      </select>
                      <button type="button" disabled={lessons.some(lesson => lesson.uploading)} onClick={() => setLessons((ls) => ls.filter((_, i) => i !== idx))} className="shrink-0 text-sm font-semibold text-rose-500 hover:underline">Устгах</button>
                    </div>
                    <div className="flex items-center gap-3 pl-9">
                      {l.path
                        ? <span className="text-sm font-medium text-jade-600">✓ Видео байршсан{l.filename ? " — " + l.filename : ""}</span>
                        : l.uploading
                        ? <span className="shrink-0 text-sm font-medium text-primary-700">Байршуулж байна… {l.progress ?? 0}%</span>
                        : <input type="file" accept="video/*" className="text-sm" onChange={(e) => onPickVideo(e, idx)} />}
                      {l.uploading && <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full bg-primary-500 transition-all" style={{ width: (l.progress ?? 0) + "%" }} /></div>}
                    </div>
                    {!l.path && !l.uploading && (
                      <div className="pl-9">
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 text-xs font-medium text-muted">Бичлэгийн холбоос:</span>
                          <input className="input flex-1 !py-1.5 text-sm" placeholder="https://www.youtube.com/watch?v=… эсвэл https://youtu.be/… эсвэл /shorts/…" value={l.url || ""} onChange={(e) => updLesson(idx, { url: e.target.value })} />
                        </div>
                        {(() => {
                          const e2 = embedSrc((l.url || "").trim());
                          if (!(l.url || "").trim() || !isVideoLink((l.url || "").trim())) {
                            return (l.url || "").trim()
                              ? <p className="mt-1.5 text-xs font-semibold text-rose-500">Линк танигдсангүй — YouTube эсвэл Vimeo хаяг оруулна уу.</p>
                              : null;
                          }
                          return (
                            <div className="mt-2 flex flex-wrap items-center gap-3">
                              <span className="text-xs font-semibold text-jade-600">✓ Бичлэг танигдлаа</span>
                              <div className="overflow-hidden rounded-xl border border-line">
                                {e2.type === "iframe" ? <iframe src={e2.src} title="preview" className="h-[7.5rem] w-[13.5rem]" allow="encrypted-media" allowFullScreen /> : <video src={e2.src} controls preload="metadata" className="h-[7.5rem] w-[13.5rem]" />}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pl-9">
                      <span className="shrink-0 text-xs font-medium text-muted">English хадмал (.vtt/.srt):</span>
                      {l.subtitles && <span className="text-sm font-medium text-jade-600">✓ Орсон</span>}
                      <input type="file" accept=".vtt,.srt,text/vtt" className="text-sm" onChange={(e) => onPickSub(e, idx)} />
                      {l.subtitles && <button type="button" onClick={() => updLesson(idx, { subtitles: "" })} className="text-xs font-semibold text-rose-500 hover:underline">Устгах</button>}
                    </div>
                  </div>
                ))}
                {lessons.length === 0 && <p className="text-sm text-muted">Одоогоор видео алга. {isCourse ? "“+ Хичээл нэмэх”" : "“+ Видео нэмэх”"} дарж нэмнэ үү.</p>}
              </div>
            </div>
          </div>

          {(imageUploading || isUploading) && <p role="status" className="text-sm text-primary-700">Зураг upload хийж байна…</p>}

          {/* Чулуу: зурган доор шууд ээлтэй орд сонгоно (дараа нь гарчиг/мэдээлэл оруулна) */}
          {isStoneCategory && (
            <div className="rounded-2xl border border-accent-400/40 bg-accent-300/[0.06] p-4">
              <p className="mb-1 font-display font-semibold text-ink">💎 Ээлтэй орд</p>
              <p className="mb-3 text-xs text-muted">Энэ чулуу аль орд(уудад) ээлтэйг сонговол «Ордуудын ээлтэй чулуу» хэсэгт тухайн ордоор хайхад санал болгогдоно.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => toggleZodiac(ALL_ZODIACS_KEY)}
                  className={"rounded-full px-3.5 py-1.5 text-sm font-medium transition " + (moods.includes(ALL_ZODIACS_KEY) ? "bg-primary-grad text-white shadow-soft" : "border border-line bg-white/5 text-ink/70 hover:border-primary-300")}>
                  ✨ Бүх орд
                </button>
                {ZODIACS.map((z) => (
                  <button key={z.key} type="button" onClick={() => toggleZodiac(z.key)} disabled={moods.includes(ALL_ZODIACS_KEY)}
                    className={"rounded-full px-3.5 py-1.5 text-sm font-medium transition disabled:opacity-40 " + (moods.includes(z.key) ? "bg-primary-grad text-white shadow-soft" : "border border-line bg-white/5 text-ink/70 hover:border-primary-300")}>
                    {z.symbol} {z.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Хэлний таб — гарчиг, дэлгэрэнгүй мэдээллийг хэл бүрээр оруулна */}
          <div className="flex flex-wrap gap-1.5">
            {LANG_TABS.map((lt) => (
              <button key={lt.k} type="button" onClick={() => setLangTab(lt.k)}
                className={"rounded-full px-3.5 py-1.5 text-sm font-semibold transition " + (langTab === lt.k ? "bg-primary-grad text-white shadow-soft" : "border border-line bg-white/5 text-ink/60 hover:text-primary-300")}>
                {lt.l}
              </button>
            ))}
          </div>
          {langTab !== "mn" && <p className="rounded-lg bg-aqua px-3 py-1.5 text-xs text-muted">Энэ хэл дээрх орчуулгаа оруулна уу. Хоосон орхивол монгол хувилбар нь харагдана.</p>}

          <div>
            <label className="field-label">Гарчиг {langTab === "mn" ? "*" : "(" + langTab.toUpperCase() + ")"}</label>
            {langTab === "mn"
              ? <input className="input" value={form.title} onChange={(e) => set("title", e.target.value)} />
              : <input className="input" placeholder={form.title} value={i18n[langTab]?.title || ""} onChange={(e) => setTr(langTab, "title", e.target.value)} />}
          </div>

          {isFree && (
            <div className="rounded-2xl border border-primary-500/30 bg-primary-50/60 p-4">
              <label className="field-label">Reel / бичлэгийн холбоос</label>
              <input
                className="input"
                type="url"
                value={form.link}
                onChange={(e) => set("link", e.target.value)}
                placeholder="https://youtube.com/shorts/..."
              />
              <p className="mt-2 text-xs leading-relaxed text-muted">
                YouTube, Vimeo, Facebook Reel, Instagram Reel эсвэл шууд видео холбоос оруулна. Дээрх Видео хэсэгт файл upload хийж болно. Зураг 10 MB, видео 500 MB хүртэл.
              </p>
              {form.link.trim() && (() => {
                const preview = embedSrc(form.link.trim());
                return isVideoLink(form.link.trim()) ? (
                  <div className="mt-3 max-w-md overflow-hidden rounded-2xl border border-line bg-black shadow-card">
                    {preview.type === "iframe" ? <iframe src={preview.src} title="Reel preview" className="aspect-video w-full" allow="encrypted-media; picture-in-picture" allowFullScreen /> : <video src={preview.src} className="aspect-video w-full" controls preload="metadata" />}
                  </div>
                ) : <p className="mt-2 text-xs font-semibold text-rose-500">Бичлэгийн холбоос танигдсангүй.</p>;
              })()}
            </div>
          )}

          {isPromo ? (
            <div className="rounded-2xl border border-primary-500/30 bg-primary-50/60 p-4">
              <label className="field-label">Очих холбоос *</label>
              <input className="input" value={form.link} onChange={(e) => set("link", e.target.value)} placeholder="https://... эсвэл /courses" />
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Энэ сурталчилгаа сайт нээгдэхэд <b>дарангуйлсан цонх</b> болж нэг удаа гарна. Хэрэглэгч баннер дээр дарвал энэ холбоос руу очно.
                Нэг хүнд нэг л удаа харагдана — хаасны дараа дахин гарахгүй.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {catOptions.length > 0 && !fixedCategory && (
                  <div>
                    <label className="field-label">Ангилал</label>
                    <select className="input" value={form.category} onChange={(e) => set("category", e.target.value)}>
                      <option value="">— Сонгох —</option>
                      {catOptions.map((g, gi) =>
                        g.group
                          ? <optgroup key={gi} label={g.group}>{g.opts.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>
                          : g.opts.map((c) => <option key={c} value={c}>{c}</option>)
                      )}
                    </select>
                  </div>
                )}
                {kind !== "resource" && !isFree && <div><label className="field-label">Үнэ (₮)</label><input className="input" type="number" value={form.price} onChange={(e) => set("price", e.target.value)} /></div>}
                {isCourse && <div><label className="field-label">Хэлбэр</label><select className="input" value={form.mode} onChange={(e) => set("mode", e.target.value)}><option value="online">Онлайн сургалт</option><option value="tankhim">Танхимын сургалт</option><option value="both">Онлайн + Танхим</option></select></div>}
              </div>

              {isService && (
                <div className="rounded-2xl border border-primary-500/30 bg-primary-50/60 p-4">
                  <p className="font-display font-semibold text-ink">Цаг захиалгын хуваарь</p>
                  <p className="mb-3 mt-1 text-xs leading-relaxed text-muted">
                    Энэ заслыг ямар өдрүүдэд, хэдээс хэд хүртэл цагаар захиалж болохыг тохируулна.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {weekdayLabels().map((label, day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setBookingDays((ds) => (ds.includes(day) ? ds.filter((d) => d !== day) : [...ds, day].sort()))}
                        className={
                          "inline-flex h-9 w-12 items-center justify-center rounded-xl text-sm font-semibold transition " +
                          (bookingDays.includes(day)
                            ? "bg-primary-grad text-white shadow-soft"
                            : "border border-line bg-surface-1 text-ink/60 hover:border-primary-400")
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="field-label">Эхлэх цаг</label>
                      <select className="input" value={bookingStart} onChange={(e) => setBookingStart(e.target.value)}>
                        {Array.from({ length: 24 }, (_, h) => h).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="field-label">Дуусах цаг</label>
                      <select className="input" value={bookingEnd} onChange={(e) => setBookingEnd(e.target.value)}>
                        {Array.from({ length: 24 }, (_, h) => h + 1).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                      </select>
                    </div>
                  </div>
                  {Number(bookingEnd) <= Number(bookingStart) && (
                    <p className="mt-2 text-xs font-semibold text-rose-500">Дуусах цаг эхлэх цагаас хойш байх ёстой.</p>
                  )}
                  {bookingDays.length === 0 && (
                    <p className="mt-2 text-xs font-semibold text-rose-500">Дор хаяж нэг өдөр сонгоно уу.</p>
                  )}
                </div>
              )}

              {isCourse && (
                <div className="rounded-2xl border border-primary-500/30 bg-primary-50/60 p-4">
                  <p className="font-display font-semibold text-ink">Түвшин *</p>
                  <p className="mb-3 mt-1 text-xs leading-relaxed text-muted">
                    Нүүр хуудасны «Анхан · Дунд · Гүнзгий · Мастер» картуудад энэ сонголтоор орж харагдана.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {COURSE_LEVELS.map((l) => (
                      <button
                        key={l.key}
                        type="button"
                        onClick={() => set("level", l.key)}
                        className={
                          "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition " +
                          (form.level === l.key
                            ? "bg-primary-grad text-white shadow-soft"
                            : "border border-line bg-surface-1 text-ink/70 hover:border-primary-400")
                        }
                      >
                        <span aria-hidden>{l.icon}</span>
                        {l.label.mn}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isCourse && (
                <div className="rounded-2xl border border-line bg-primary-50/40 p-4">
                  <p className="font-display font-semibold text-ink">Дараагийн алхмын чиглэл</p>
                  <p className="mb-3 mt-1 text-xs leading-relaxed text-muted">
                    Энэ хичээлийг үзэж дууссан хэрэглэгчид «дараа нь юу үзэх вэ» гэсэн зөвлөмж харагдана.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="field-label">Зөвлөмжийн текст</label>
                      <textarea className="textarea min-h-[80px]" value={form.nextNote} onChange={(e) => set("nextNote", e.target.value)}
                        placeholder="Жишээ: Энэ хичээлийг дуусгасны дараа «Гүн бясалгал II» хичээлийг үзээрэй." />
                    </div>
                    <div>
                      <label className="field-label">Дараагийн сургалт</label>
                      <select className="input" value={form.nextItemId} onChange={(e) => set("nextItemId", e.target.value)}>
                        <option value="">— Сонгохгүй —</option>
                        {items.filter((x) => x.id !== editingId).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                      </select>
                      <p className="mt-1 text-xs text-muted">Сонговол зөвлөмж дээр шууд очих товч гарна.</p>
                    </div>
                  </div>
                </div>
              )}

              {hasMoods && (
                <div className="rounded-2xl border border-line bg-primary-50/40 p-4">
                  <p className="mb-1 font-display font-semibold text-ink">Сэтгэлийн туяа (мүүд)</p>
                  <p className="mb-3 text-xs text-muted">Энэ контент ямар сэтгэл санаатай хүнд тохирохыг сонговол “Сэтгэлийн туяа” хуудсанд санал болгогдоно.</p>
                  <div className="flex flex-wrap gap-2">
                    {MOODS.map((m) => (
                      <button key={m.key} type="button"
                        onClick={() => setMoods((ms) => (ms.includes(m.key) ? ms.filter((x) => x !== m.key) : [...ms, m.key]))}
                        className={"rounded-full px-3.5 py-1.5 text-sm font-medium transition " + (moods.includes(m.key) ? "bg-primary-grad text-white shadow-soft" : "border border-line bg-white/5 text-ink/70 hover:border-primary-300")}>
                        {m.emoji} {m.label.mn}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isCourse && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div><label className="field-label">Суралцагчийн тоо</label><input className="input" type="number" value={form.students} onChange={(e) => set("students", e.target.value)} /></div>
                  <div><label className="field-label">Үзсэн тоо</label><input className="input" type="number" value={form.views} onChange={(e) => set("views", e.target.value)} /></div>
                  <div><label className="field-label">Хандах хугацаа (хоног)</label><input className="input" type="number" value={form.accessDays} onChange={(e) => set("accessDays", e.target.value)} placeholder="жишээ: 30" /></div>
                </div>
              )}

              <div>
                <label className="field-label">Дэлгэрэнгүй мэдээлэл {langTab !== "mn" && "(" + langTab.toUpperCase() + ")"}</label>
                {langTab === "mn"
                  ? <RichTextEditor key="mn" value={form.body} onChange={(html) => set("body", html)} />
                  : <RichTextEditor key={langTab} value={i18n[langTab]?.body || ""} onChange={(html) => setTr(langTab, "body", html)} />}
              </div>

              {hasTeacher && <TeacherPicker uploadImage={uploadImage} value={selectedTeachers} presets={teachers} onChange={setSelectedTeachers} onError={setErr} />}
            </>
          )}

          {err && <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-600">{err}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving || isUploading || imageUploading || lessons.some(lesson => lesson.uploading)} className="btn btn-primary btn-md">{saving ? "Хадгалж байна..." : editingId ? "Засварыг хадгалах" : "Хадгалах"}</button>
            <button type="button" onClick={resetForm} className="btn btn-outline btn-md">Болих</button>
          </div>
        </form>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead className="border-b border-line bg-aqua"><tr>
            <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Зураг</th>
            <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Гарчиг</th>
            {isPromo && <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Холбоос</th>}
            {!isPromo && <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Үнэ</th>}
            <th className="px-4 py-3" />
          </tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-b border-line last:border-0">
                <td className="px-4 py-2">{i.image ? <img src={i.image} alt="" className="h-10 w-14 rounded-lg object-contain" /> : <span className="text-muted">—</span>}</td>
                <td className="px-4 py-3 text-sm font-medium text-ink">
                  {i.title}
                  {isCourse && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary-100 px-2 py-0.5 text-[11px] font-bold text-primary-700">
                      {COURSE_LEVELS.find((l) => l.key === (i.level || "anhan"))?.icon}
                      {COURSE_LEVELS.find((l) => l.key === (i.level || "anhan"))?.label.mn}
                    </span>
                  )}
                </td>
                {isPromo && <td className="px-4 py-3 text-sm text-ink/80">{i.link || "—"}</td>}
                {!isPromo && <td className="px-4 py-3 text-sm text-ink/80">{typeof i.price === "number" ? formatMNT(i.price) : "—"}</td>}
                <td className="px-4 py-3 text-right"><div className="flex justify-end gap-3"><button onClick={() => startEdit(i)} className="text-sm font-semibold text-primary-700 hover:underline">Засах</button><button onClick={() => del(i.id)} className="text-sm font-semibold text-rose-500 hover:underline">Устгах</button></div></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td className="px-4 py-6 text-sm text-muted" colSpan={5}>Мэдээлэл алга. “+ Мэдээлэл нэмэх” дарж эхлүүлнэ үү.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
