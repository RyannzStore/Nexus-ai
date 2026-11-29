import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";

/** Menghapus cookie sesi yang sudah tidak berlaku lalu mengarahkan ke login. */
export async function GET(request: Request) {
  if (await getCurrentUser()) return NextResponse.redirect(new URL("/chat", request.url));
  const response = NextResponse.redirect(new URL("/login", request.url));
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const name = part.split("=")[0]?.trim();
    if (name?.includes("authjs.session-token")) {
      response.cookies.set(name, "", { maxAge: 0, path: "/", secure: name.startsWith("__Secure-") });
    }
  }
  return response;
}
