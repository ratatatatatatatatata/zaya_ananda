/**
 * Нэвтрэх / бүртгүүлэхийн дараа зочныг өмнөх хуудас руу нь буцаана.
 * Зөвхөн сайтын дотоод зам (`/...`) зөвшөөрнө — гадны сайт руу чиглүүлэх (open redirect) боломжгүй.
 */
export function safeNextPath(raw: string | null | undefined, fallback = "/account"): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (/^\/(login|register|reset)(\/|\?|$)/.test(raw)) return fallback;
  return raw;
}

/** Одоогийн URL-ийн `?next=` параметрийг аюулгүйгээр уншина (зөвхөн browser талд). */
export function readNextParam(fallback = "/account"): string {
  if (typeof window === "undefined") return fallback;
  return safeNextPath(new URLSearchParams(window.location.search).get("next"), fallback);
}

/** `/login?next=/item/abc` хэлбэрийн холбоос үүсгэнэ. */
export function withNext(base: "/login" | "/register", next?: string | null): string {
  const safe = next ? safeNextPath(next, "") : "";
  return safe ? `${base}?next=${encodeURIComponent(safe)}` : base;
}
