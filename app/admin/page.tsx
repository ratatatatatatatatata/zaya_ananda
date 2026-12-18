"use client";

import { AuthLink } from "@/components/AuthLink";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { formatMNT, cx } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { AdminContentManager } from "@/components/AdminContentManager";
import { AdminAbout } from "@/components/AdminAbout";
import { AdminSettings } from "@/components/AdminSettings";
import { AdminPages } from "@/components/AdminPages";
import { AdminTeachers } from "@/components/AdminTeachers";
import { AdminJourney } from "@/components/AdminJourney";
import { AdminSectionReels } from "@/components/AdminSectionReels";
import { AdminJourneys } from "@/components/AdminJourneys";
import { AdminZurhai } from "@/components/AdminZurhai";
import { AdminMedia } from "@/components/AdminMedia";
import type { Order, PublicUser, ContactMessage, JourneyBooking, ServiceBooking } from "@/lib/types";

type NavItem = { id: string; label: string; icon: string; hint?: string };

/** Цэсийг ажлын төрлөөр нь 3 бүлэгт хуваасан — хайж олоход хялбар. */
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Өдөр тутмын ажил",
    items: [
      { id: "overview", label: "Тойм", icon: "home", hint: "Өнөөдөр анхаарах зүйлс, шуурхай үйлдэл" },
      { id: "orders", label: "Захиалга, цаг", icon: "calendar", hint: "Төлбөр баталгаажуулах, заслын цаг, аяллын захиалга" },
      { id: "messages", label: "Зурвас", icon: "mail", hint: "Зочдоос ирсэн зурвас — хариу бичих" },
      { id: "reviews", label: "Сэтгэгдэл", icon: "star", hint: "Сэтгэгдлийг сонгож нийтэд харуулах" },
      { id: "users", label: "Хэрэглэгчид", icon: "users", hint: "Бүртгэлтэй хэрэглэгч, нууц үг, эрх" },
    ],
  },
  {
    title: "Контент",
    items: [
      { id: "services", label: "Энергийн засал", icon: "sparkles", hint: "Үйлчилгээ нэмэх, засах" },
      { id: "courses", label: "Ариусахуйн үйл", icon: "award", hint: "Сургалт, хичээлийн видео" },
      { id: "journeys", label: "Сүнслэг аялал", icon: "moon", hint: "Аяллын хөтөлбөр, зураг" },
      { id: "gift", label: "Гэгээн бэлэг", icon: "gift", hint: "Үнэгүй нээлттэй хичээл" },
      { id: "products", label: "Бүтээгдэхүүн", icon: "bag", hint: "Дэлгүүрийн бараа" },
      { id: "stones", label: "Чулуунууд", icon: "gem", hint: "Чулууны бүтээгдэхүүн" },
      { id: "zurhai", label: "Зурхай", icon: "star", hint: "Зурхайн контент" },
      { id: "promos", label: "Сурталчилгаа", icon: "megaphone", hint: "Урамшуулал, баннер" },
    ],
  },
  {
    title: "Сайтын тохиргоо",
    items: [
      { id: "about", label: "Бидний тухай", icon: "file", hint: "Танилцуулга, түүх, асуулт хариулт" },
      { id: "teachers", label: "Хамт олон", icon: "user", hint: "Багш нар, хамт олны профайл" },
      { id: "pages", label: "Цэс / Шинэ хуудас", icon: "laptop", hint: "Header цэсэнд хуудас нэмэх" },
      { id: "media", label: "Зураг, бичлэг", icon: "image", hint: "Хуудасны зураг, видео" },
      { id: "settings", label: "Тохиргоо", icon: "cog", hint: "Лого, сошиал холбоос, данс" },
    ],
  },
];
const NAV = NAV_GROUPS.flatMap((g) => g.items);
const TAB_IDS = new Set(NAV.map((n) => n.id));

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  paid: "bg-jade-400/10 text-jade-600 ring-jade-400/30",
  confirmed: "bg-jade-400/10 text-jade-600 ring-jade-400/30",
  done: "bg-primary-50 text-primary-700 ring-primary-200",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-200",
};

const QUICK_ACTIONS: { label: string; tab: string; icon: string }[] = [
  { label: "Засал нэмэх", tab: "services", icon: "sparkles" },
  { label: "Сургалт нэмэх", tab: "courses", icon: "award" },
  { label: "Бүтээгдэхүүн нэмэх", tab: "products", icon: "bag" },
  { label: "Сурталчилгаа нэмэх", tab: "promos", icon: "megaphone" },
];

const fmtDate = (iso: string) => (iso || "").slice(0, 10);

export default function AdminPage() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const [tab, setTabState] = useState("overview");
  const [autoNew, setAutoNew] = useState<string | null>(null);
  const [data, setData] = useState<{ stats: { users: number; orders: number; revenue: number; messages: number }; users: PublicUser[]; orders: Order[]; messages: ContactMessage[] } | null>(null);
  const [bookings, setBookings] = useState<{ journeys: JourneyBooking[]; services: ServiceBooking[] }>({ journeys: [], services: [] });
  const [denied, setDenied] = useState(false);
  const [cmsCount, setCmsCount] = useState<number | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [userQuery, setUserQuery] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyErr, setReplyErr] = useState("");

  const notify = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    setToast({ text, tone });
    window.setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 2600);
  }, []);

  /** Таб солих — URL-ийн #hash-д хадгална (refresh хийхэд байрандаа үлдэнэ). */
  const go = useCallback((id: string, opts?: { addNew?: boolean }) => {
    if (!TAB_IDS.has(id)) return;
    setTabState(id);
    setAutoNew(opts?.addNew ? id : null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", id === "overview" ? window.location.pathname : "#" + id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    const fromHash = () => { const h = window.location.hash.slice(1); if (TAB_IDS.has(h)) setTabState(h); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const reloadData = useCallback(async () => {
    const r = await fetch("/api/admin/overview", { cache: "no-store" });
    if (r.status === 403) { setDenied(true); return; }
    if (r.ok) setData(await r.json());
  }, []);
  const reloadBookings = useCallback(() => {
    fetch("/api/admin/journey", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setBookings({ journeys: d.bookings || [], services: d.services || [] }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    reloadData().catch(() => {});
    reloadBookings();
    fetch("/api/admin/content", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setCmsCount((d.items || []).length))
      .catch(() => {});
  }, [user, reloadData, reloadBookings]);

  // Захиалга/цагийн таб дээр өөрчлөлт хийгээд Тойм руу буцахад тоо шинэчлэгдэнэ
  useEffect(() => { if (user && tab === "overview") reloadBookings(); }, [tab, user, reloadBookings]);

  const orders = useMemo(() => data?.orders ?? [], [data]);
  const pendingOrders = orders.filter((o) => o.status === "pending").length;
  const pendingBookings = bookings.journeys.filter((b) => b.status === "pending").length + bookings.services.filter((b) => b.status === "pending").length;
  const paidRevenue = orders.filter((o) => o.status === "paid").reduce((s, o) => s + (o.total || 0), 0);
  const messageCount = data?.messages.length ?? 0;
  const badge: Record<string, number> = { orders: pendingOrders + pendingBookings, messages: messageCount };

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    const list = data?.users ?? [];
    if (!q) return list;
    return list.filter((u) => [u.name, u.email, u.phone].some((v) => (v || "").toLowerCase().includes(q)));
  }, [data, userQuery]);

  async function sendReply(email: string, subject: string) {
    setReplyBusy(true); setReplyErr("");
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, subject, reply: replyText.trim() }),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Алдаа гарлаа."); }
      setReplyText(""); setReplyTo(null);
      notify("Хариу илгээгдлээ ✓");
    } catch (e) { setReplyErr(e instanceof Error ? e.message : "Алдаа гарлаа."); } finally { setReplyBusy(false); }
  }

  async function setOrderStatus(id: string, status: string, days?: string) {
    const payload: Record<string, unknown> = { id, status };
    if (days !== undefined && days !== "") payload.days = Number(days);
    const r = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (r.ok) notify(status === "paid" ? "Захиалга баталгаажлаа ✓" : status === "cancelled" ? "Захиалга цуцлагдлаа" : "Хадгалагдлаа ✓");
    else notify("Алдаа гарлаа. Дахин оролдоно уу.", "err");
    reloadData();
  }
  async function deleteOrder(id: string) {
    if (!confirm("Энэ захиалгыг устгах уу? Буцаах боломжгүй.")) return;
    const r = await fetch("/api/admin/orders?id=" + id, { method: "DELETE" });
    notify(r.ok ? "Захиалга устгагдлаа" : "Устгаж чадсангүй.", r.ok ? "ok" : "err");
    reloadData();
  }
  async function deleteMessage(id: string) {
    if (!confirm("Энэ зурвасыг устгах уу? Буцаах боломжгүй.")) return;
    const r = await fetch("/api/admin/messages?id=" + id, { method: "DELETE" });
    notify(r.ok ? "Зурвас устгагдлаа" : "Устгаж чадсангүй.", r.ok ? "ok" : "err");
    if (replyTo === id) setReplyTo(null);
    reloadData();
  }
  async function toggleAdmin(id: string, name: string, makeAdmin: boolean) {
    const q = makeAdmin ? `"${name}"-д админ эрх олгох уу? Тэр бүх контент, захиалгыг удирдах боломжтой болно.` : `"${name}"-ийн админ эрхийг хасах уу?`;
    if (!confirm(q)) return;
    const r = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, isAdmin: makeAdmin }) });
    if (r.ok) { notify(makeAdmin ? "Админ эрх олголоо ✓" : "Админ эрх хасагдлаа"); reloadData(); }
    else notify(((await r.json().catch(() => ({}))) as { error?: string }).error || "Алдаа гарлаа.", "err");
  }
  async function resetUserPassword(id: string, name: string) {
    const pw = prompt(`"${name}" хэрэглэгчийн шинэ нууц үгийг оруулна уу (6+ тэмдэгт):`);
    if (!pw) return;
    if (pw.length < 6) { notify("Нууц үг 6-аас дээш тэмдэгт байх ёстой.", "err"); return; }
    const r = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, password: pw }) });
    if (r.ok) notify("Нууц үг шинэчлэгдлээ. Хэрэглэгчид мэдэгдээрэй.");
    else notify(((await r.json().catch(() => ({}))) as { error?: string }).error || "Алдаа гарлаа.", "err");
  }

  if (loading) return <div className="section"><div className="container-px flex min-h-[40vh] items-center justify-center"><div className="h-10 w-10 animate-spinSlow rounded-full border-2 border-primary-200 border-t-primary-600" /></div></div>;
  if (!user) {
    return <div className="section"><div className="container-px"><div className="mx-auto max-w-md rounded-4xl border border-line bg-surface-1 p-10 text-center shadow-card">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-primary-50 text-3xl">🔐</div>
      <h1 className="mt-6 font-display text-2xl font-semibold text-ink">{t("admin.loginReq")}</h1>
      <AuthLink to="login" className="btn btn-primary btn-md mt-6">{t("auth.login")}</AuthLink></div></div></div>;
  }

  const current = NAV.find((n) => n.id === tab) ?? NAV[0];
  const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => <th className={cx("px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted", className)}>{children}</th>;
  const Td = ({ children, className }: { children: React.ReactNode; className?: string }) => <td className={cx("px-4 py-3 text-sm text-ink/80", className)}>{children}</td>;
  const StatusPill = ({ status }: { status: string }) => (
    <span className={cx("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1", STATUS_STYLE[status] || "bg-surface-2 text-muted ring-line")}>{t("status." + status)}</span>
  );
  const Empty = ({ icon, text }: { icon: string; text: string }) => (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-sm text-muted">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-50 text-primary-600"><Icon name={icon} className="h-5 w-5" /></span>
      {text}
    </div>
  );

  return (
    <div className="admin-shell bg-transparent pb-16">
      <div className="container-px py-6 lg:py-8">
        {/* Толгой */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{t("admin.title")}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">Сайн байна уу, {user.name.split(" ")[0]}</h1>
            <p className="mt-1 text-sm text-muted">{t("admin.demoNote")}</p>
          </div>
          <Link href="/" target="_blank" className="btn btn-outline btn-sm gap-2"><Icon name="external" className="h-4 w-4" /> Сайтыг харах</Link>
        </div>

        <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[240px_minmax(0,1fr)]">
          {/* Гар утас: нэг мөр сонгогч */}
          <div className="lg:hidden">
            <label htmlFor="admin-section" className="sr-only">Хэсэг сонгох</label>
            <div className="relative">
              <Icon name={current.icon} className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary-600" />
              <select id="admin-section" value={tab} onChange={(e) => go(e.target.value)}
                className="input h-12 w-full appearance-none pl-12 pr-10 font-semibold text-ink">
                {NAV_GROUPS.map((g) => (
                  <optgroup key={g.title} label={g.title}>
                    {g.items.map((n) => <option key={n.id} value={n.id}>{n.label}{badge[n.id] ? ` (${badge[n.id]})` : ""}</option>)}
                  </optgroup>
                ))}
              </select>
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">▾</span>
            </div>
          </div>

          {/* Компьютер: бүлэглэсэн хажуугийн цэс */}
          <aside className="hidden h-fit rounded-3xl border border-line bg-surface-1 p-3 shadow-card lg:sticky lg:top-24 lg:block" aria-label="Админ цэс">
            {NAV_GROUPS.map((g, gi) => (
              <div key={g.title} className={cx(gi > 0 && "mt-3 border-t border-line pt-3")}>
                <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{g.title}</p>
                {g.items.map((n) => (
                  <button key={n.id} onClick={() => go(n.id)} aria-current={tab === n.id ? "page" : undefined}
                    className={cx("flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm font-medium transition", tab === n.id ? "bg-primary-50 text-primary-700" : "text-ink/75 hover:bg-primary-50/60 hover:text-ink")}>
                    <Icon name={n.icon} className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate">{n.label}</span>
                    {!!badge[n.id] && <span className={cx("grid h-5 min-w-[20px] place-items-center rounded-full px-1.5 text-[11px] font-bold", n.id === "orders" ? "bg-amber-500 text-white" : "bg-primary-100 text-primary-800")}>{badge[n.id]}</span>}
                  </button>
                ))}
              </div>
            ))}
          </aside>

          <main className="min-w-0">
            {denied && <p className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">Танд админ эрх алга. Админ эрхтэй имэйлээр нэвтэрнэ үү.</p>}

            {tab !== "overview" && (
              <div className="mb-5">
                <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-ink"><Icon name={current.icon} className="h-5 w-5 text-primary-600" />{current.label}</h2>
                {current.hint && <p className="mt-1 text-sm text-muted">{current.hint}</p>}
              </div>
            )}

            {tab === "overview" && (
              <div className="space-y-6">
                {/* Анхаарах зүйлс */}
                <section aria-labelledby="todo-h">
                  <h2 id="todo-h" className="font-display text-lg font-semibold text-ink">Анхаарах зүйлс</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {[
                      { n: pendingOrders, label: "Төлбөр баталгаажуулах захиалга", icon: "bag", tab: "orders", urgent: true },
                      { n: pendingBookings, label: "Хүлээгдэж буй цаг, аяллын захиалга", icon: "calendar", tab: "orders", urgent: true },
                      { n: messageCount, label: "Ирсэн зурвас", icon: "mail", tab: "messages", urgent: false },
                    ].map((c) => (
                      <button key={c.label} onClick={() => go(c.tab)}
                        className={cx("group flex items-center gap-4 rounded-3xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-soft",
                          c.n && c.urgent ? "border-amber-200 bg-amber-50/70" : "border-line bg-surface-1")}>
                        <span className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", c.n && c.urgent ? "bg-amber-100 text-amber-800" : "bg-primary-50 text-primary-600")}><Icon name={c.icon} className="h-5 w-5" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-2xl font-semibold leading-none text-ink">{data ? c.n : "—"}</span>
                          <span className="mt-1 block text-sm text-muted">{c.label}</span>
                        </span>
                        <Icon name="arrow" className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary-700" />
                      </button>
                    ))}
                  </div>
                  {data && pendingOrders + pendingBookings === 0 && (
                    <p className="mt-3 flex items-center gap-2 text-sm font-medium text-jade-600"><Icon name="check" className="h-4 w-4" /> Хүлээгдэж буй захиалга алга — бүх зүйл цэгцтэй байна.</p>
                  )}
                </section>

                {/* Шуурхай үйлдэл */}
                <section aria-labelledby="quick-h">
                  <h2 id="quick-h" className="font-display text-lg font-semibold text-ink">Шуурхай үйлдэл</h2>
                  <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {QUICK_ACTIONS.map((a) => (
                      <button key={a.label} onClick={() => go(a.tab, { addNew: true })}
                        className="flex items-center gap-3 rounded-2xl border border-line bg-surface-1 px-4 py-3 text-left text-sm font-semibold text-ink transition hover:border-primary-300 hover:bg-primary-50/50">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-grad text-white"><Icon name="plus" className="h-4 w-4" /></span>
                        {a.label}
                      </button>
                    ))}
                  </div>
                </section>

                {/* Тоон үзүүлэлт */}
                <section aria-label="Тоон үзүүлэлт" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: t("admin.totalUsers"), value: data ? String(data.stats.users) : "—", icon: "users" },
                    { label: t("admin.totalOrders"), value: data ? String(orders.length) : "—", icon: "calendar" },
                    { label: t("admin.revenue"), value: data ? formatMNT(paidRevenue) : "—", icon: "award" },
                    { label: t("admin.catalog"), value: cmsCount === null ? "—" : String(cmsCount), icon: "laptop" },
                  ].map((s) => (
                    <div key={s.label} className="card flex items-center gap-4 p-4">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-50 text-primary-600"><Icon name={s.icon} className="h-5 w-5" /></span>
                      <div className="min-w-0"><div className="truncate font-display text-xl font-semibold text-ink">{s.value}</div><div className="text-sm text-muted">{s.label}</div></div>
                    </div>
                  ))}
                </section>

                {/* Сүүлийн захиалга */}
                <section className="card overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-5 pt-5">
                    <h2 className="font-display text-lg font-semibold text-ink">{t("admin.recent")}</h2>
                    <button onClick={() => go("orders")} className="text-sm font-semibold text-primary-700 hover:underline">Бүгдийг харах →</button>
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    {orders.length === 0 ? <Empty icon="bag" text={data ? t("admin.empty") : "Ачаалж байна…"} /> : (
                      <table className="w-full min-w-[560px]">
                        <thead className="border-y border-line bg-aqua"><tr><Th>{t("admin.colName")}</Th><Th>{t("admin.colDate")}</Th><Th>{t("admin.colItems")}</Th><Th>{t("admin.colAmount")}</Th><Th>{t("admin.colStatus")}</Th></tr></thead>
                        <tbody>
                          {orders.slice(0, 6).map((o) => (
                            <tr key={o.id} className="border-b border-line last:border-0">
                              <Td className="font-medium text-ink">{o.customer?.name || "—"}</Td>
                              <Td>{fmtDate(o.createdAt)}</Td>
                              <Td className="max-w-[16rem] truncate">{o.items.map((i) => i.title).join(", ")}</Td>
                              <Td className="font-semibold text-ink">{formatMNT(o.total)}</Td>
                              <Td><StatusPill status={o.status} /></Td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </section>
              </div>
            )}

            {tab === "users" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full sm:max-w-xs">
                    <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input type="search" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} placeholder="Нэр, имэйл, утсаар хайх" aria-label="Хэрэглэгч хайх" className="input pl-10" />
                  </div>
                  <span className="text-sm text-muted">{filteredUsers.length} / {data?.users.length ?? 0} хэрэглэгч</span>
                </div>
                <div className="card overflow-x-auto">
                  {filteredUsers.length === 0 ? <Empty icon="users" text={userQuery ? "Хайлтад тохирох хэрэглэгч алга." : t("admin.empty")} /> : (
                    <table className="w-full min-w-[640px]">
                      <thead className="border-b border-line bg-aqua"><tr><Th>{t("admin.colName")}</Th><Th>Холбоо барих</Th><Th>{t("admin.colDate")}</Th><Th>Эрх</Th><Th className="text-right">Үйлдэл</Th></tr></thead>
                      <tbody>
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="border-b border-line last:border-0">
                            <Td className="font-medium text-ink">{u.name}</Td>
                            <Td><div className="flex flex-col">{u.email && <a href={"mailto:" + u.email} className="hover:text-primary-700 hover:underline">{u.email}</a>}{u.phone && <a href={"tel:" + u.phone} className="text-muted hover:text-primary-700">{u.phone}</a>}{!u.email && !u.phone && "—"}</div></Td>
                            <Td>{fmtDate(u.createdAt)}</Td>
                            <Td>{u.isAdmin ? <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-800 ring-1 ring-primary-200">Админ</span> : <span className="text-xs text-muted">Хэрэглэгч</span>}</Td>
                            <Td className="text-right"><div className="flex flex-wrap justify-end gap-x-4 gap-y-1">
                              <button onClick={() => resetUserPassword(u.id, u.name)} className="text-sm font-semibold text-primary-700 hover:underline">Нууц үг солих</button>
                              {user?.isSuper && u.id !== user.id && (
                                u.isAdmin
                                  ? <button onClick={() => toggleAdmin(u.id, u.name, false)} className="text-sm font-semibold text-rose-600 hover:underline">Админ хасах</button>
                                  : <button onClick={() => toggleAdmin(u.id, u.name, true)} className="text-sm font-semibold text-jade-600 hover:underline">Админ болгох</button>
                              )}
                            </div></Td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {tab === "orders" && (
              <AdminJourney
                mode="orders"
                courseOrders={orders.filter((o) => o.items.some((i) => i.kind === "course"))}
                // Бүтээгдэхүүн болон бусад төрлийн (жишээ нь үйлчилгээ) захиалга алга болохгүйн тулд энд орно
                productOrders={orders.filter((o) => !o.items.some((i) => i.kind === "course") || o.items.some((i) => i.kind === "product"))}
                onOrderStatus={setOrderStatus}
                onDeleteOrder={deleteOrder}
              />
            )}
            {tab === "reviews" && <AdminJourney mode="reviews" />}

            {tab === "journeys" && <><AdminJourneys /><AdminSectionReels key="ayalal-reels" section="ayalal" /></>}
            {tab === "services" && <><AdminContentManager key={"services" + (autoNew === "services")} kind="service" autoNew={autoNew === "services"} /><AdminSectionReels key="services-reels" section="services" /></>}
            {tab === "courses" && <AdminContentManager key={"courses" + (autoNew === "courses")} kind="course" autoNew={autoNew === "courses"} />}
            {tab === "products" && <><AdminContentManager key={"products" + (autoNew === "products")} kind="product" fixedCategory="Бүтээгдэхүүн" autoNew={autoNew === "products"} /><AdminSectionReels key="shop-reels" section="shop" /></>}
            {tab === "stones" && <AdminContentManager key="stones" kind="product" fixedCategory="Чулуунууд" />}
            {tab === "promos" && <AdminContentManager key={"promos" + (autoNew === "promos")} kind="promo" autoNew={autoNew === "promos"} />}
            {tab === "zurhai" && <AdminZurhai />}
            {tab === "teachers" && <AdminTeachers />}
            {tab === "about" && <AdminAbout />}
            {tab === "gift" && <AdminContentManager key="gift" kind="free" />}
            {tab === "pages" && <AdminPages />}
            {tab === "media" && <AdminMedia />}
            {tab === "settings" && <AdminSettings />}

            {tab === "messages" && (
              <div className="space-y-3">
                {(data?.messages ?? []).length === 0 && <div className="card"><Empty icon="mail" text="Одоогоор ирсэн зурвас алга." /></div>}
                {(data?.messages ?? []).map((m) => (
                  <article key={m.id} className="card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-base font-semibold text-ink">{m.subject || "Гарчиггүй зурвас"}</p>
                        <p className="mt-0.5 text-sm text-muted">
                          <span className="font-semibold text-ink/80">{m.name}</span>
                          {m.email && <> · <a href={"mailto:" + m.email} className="hover:text-primary-700 hover:underline">{m.email}</a></>}
                          {m.phone && <> · <a href={"tel:" + m.phone} className="hover:text-primary-700 hover:underline">{m.phone}</a></>}
                        </p>
                      </div>
                      <time className="shrink-0 text-xs font-medium text-muted" dateTime={m.createdAt}>{fmtDate(m.createdAt)}</time>
                    </div>
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/85">{m.message}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {m.email && (
                        <button onClick={() => { setReplyTo(replyTo === m.id ? null : m.id); setReplyErr(""); }} className="btn btn-primary btn-sm">
                          {replyTo === m.id ? "Болих" : "Хариу бичих"}
                        </button>
                      )}
                      {m.phone && <a href={"tel:" + m.phone} className="btn btn-outline btn-sm gap-2"><Icon name="phone" className="h-4 w-4" /> Залгах</a>}
                      <button onClick={() => deleteMessage(m.id)} className="btn btn-ghost btn-sm text-rose-600 hover:bg-rose-50">Устгах</button>
                    </div>
                    {replyTo === m.id && (
                      <div className="mt-4 rounded-2xl border border-line bg-primary-50/40 p-4">
                        <label htmlFor={"reply-" + m.id} className="field-label">Хариу — {m.email}</label>
                        <textarea id={"reply-" + m.id} className="textarea mt-1" rows={4} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Хариугаа бичнэ үү. Хэрэглэгчид мэдэгдэл болж очно." />
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <button onClick={() => sendReply(m.email, m.subject)} disabled={replyBusy || !replyText.trim()} className="btn btn-primary btn-sm disabled:opacity-60">
                            {replyBusy ? "Илгээж байна…" : "Илгээх"}
                          </button>
                          {replyErr && <span className="text-sm text-rose-600">{replyErr}</span>}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Үйлдлийн дараах богино мэдэгдэл */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4">
        {toast && (
          <div className={cx("pointer-events-auto rounded-full px-5 py-3 text-sm font-semibold shadow-lift animate-fade-rise", toast.tone === "ok" ? "bg-ink text-white" : "bg-rose-600 text-white")}>
            {toast.text}
          </div>
        )}
      </div>
    </div>
  );
}
