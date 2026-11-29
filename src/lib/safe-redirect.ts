/** Hanya izinkan path internal, cegah open redirect. */
export function safeRedirect(target: unknown, fallback = "/chat"): string {
  if (typeof target !== "string") return fallback;
  if (!target.startsWith("/") || target.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f]/.test(target)) return fallback;
  return target;
}
