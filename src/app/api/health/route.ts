import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Cek cepat koneksi database. Tidak membocorkan konfigurasi. */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[health]", error);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
