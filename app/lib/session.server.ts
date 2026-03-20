export function getSessionFromRequest(request: Request): string | null {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(/appwrite-session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function createSessionCookieHeader(secret: string) {
  return `appwrite-session=${encodeURIComponent(secret)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000`;
}

export function clearSessionCookieHeader() {
  return `appwrite-session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

// ── Theme cookie ──────────────────────────────────────────────

export function getThemeFromRequest(request: Request): string {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(/(?:^|; )theme=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "system";
}

export function createThemeCookieHeader(theme: string) {
  return `theme=${encodeURIComponent(theme)}; Path=/; SameSite=Lax; Max-Age=31536000`;
}
