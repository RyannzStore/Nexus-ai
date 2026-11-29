import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { toModelKey } from "../ai/catalog";
import { db } from "../db";
import type { UserProfile } from "../types";

/**
 * Sumber kebenaran otorisasi: sesi valid, user masih ada, dan sessionVersion
 * cocok (sesi lama gugur setelah ganti password).
 */
export const getCurrentUser = cache(async (): Promise<UserProfile | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.sessionVersion !== session.user.sessionVersion) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    defaultModel: toModelKey(user.defaultModel),
    customInstructions: user.customInstructions,
    sendOnEnter: user.sendOnEnter,
    reduceMotion: user.reduceMotion,
  };
});

export async function requireUser(): Promise<UserProfile> {
  const user = await getCurrentUser();
  // /api/session-reset menghapus cookie basi agar tidak terjadi redirect loop.
  if (!user) redirect("/api/session-reset");
  return user;
}
