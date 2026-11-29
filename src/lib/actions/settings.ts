"use server";

import { revalidatePath } from "next/cache";
import { signOut } from "@/auth";
import { hashPassword, verifyPassword } from "../auth/password";
import { requireUser } from "../auth/session";
import { db } from "../db";
import { rateLimit } from "../rate-limit";
import { firstIssue, passwordChangeSchema, settingsSchema } from "../validation";
import type { FormState } from "./auth";

export async function saveSettingsAction(input: unknown): Promise<FormState> {
  const user = await requireUser();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  await db.user.update({ where: { id: user.id }, data: parsed.data });
  revalidatePath("/chat", "layout");
  revalidatePath("/settings");
  return { success: "Pengaturan tersimpan." };
}

async function checkPassword(userId: string, password: string): Promise<string | null> {
  const limit = await rateLimit(`password:${userId}`, 6, 600);
  if (!limit.allowed) return "Terlalu banyak percobaan. Coba lagi dalam 10 menit.";
  const row = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!row || !(await verifyPassword(password, row.passwordHash))) return "Password saat ini salah.";
  return null;
}

export async function changePasswordAction(_state: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = passwordChangeSchema.safeParse({
    currentPassword: data.get("currentPassword"),
    newPassword: data.get("newPassword"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const problem = await checkPassword(user.id, parsed.data.currentPassword);
  if (problem) return { error: problem };

  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(parsed.data.newPassword),
      sessionVersion: { increment: 1 },
    },
  });
  // sessionVersion naik: semua sesi lama gugur, lalu login ulang.
  await signOut({ redirectTo: "/login" });
  return {};
}

export async function deleteAllConversationsAction(): Promise<FormState> {
  const user = await requireUser();
  await db.conversation.deleteMany({ where: { userId: user.id } });
  revalidatePath("/chat", "layout");
  return { success: "Semua percakapan dihapus." };
}

export async function deleteAccountAction(_state: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  const password = data.get("password");
  const problem = await checkPassword(user.id, typeof password === "string" ? password : "");
  if (problem) return { error: problem };
  await db.user.delete({ where: { id: user.id } });
  await signOut({ redirectTo: "/" });
  return {};
}
