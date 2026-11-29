import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth/session";
import { isSameOrigin } from "./origin";
import type { ApiErrorBody, UserProfile } from "./types";

export function jsonError(status: number, body: ApiErrorBody) {
  return NextResponse.json(body, {
    status,
    headers: body.retryAfter ? { "Retry-After": String(body.retryAfter) } : undefined,
  });
}

/** Proteksi endpoint: cek origin (CSRF) untuk request yang mengubah data, lalu autentikasi. */
export async function guard(request: Request): Promise<{ user: UserProfile } | { response: NextResponse }> {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return { response: jsonError(403, { error: "Origin request ditolak.", code: "forbidden" }) };
  }
  const user = await getCurrentUser();
  if (!user) {
    return { response: jsonError(401, { error: "Sesi berakhir. Silakan login lagi.", code: "unauthorized" }) };
  }
  return { user };
}
