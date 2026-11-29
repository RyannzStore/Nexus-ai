import type { Metadata } from "next";
import { ApplyMotionPreference } from "@/components/motion/MotionProvider";
import { SettingsView } from "@/components/settings/SettingsView";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const user = await requireUser();
  const usage = await db.dailyUsage.findMany({
    where: { userId: user.id },
    orderBy: { day: "desc" },
    take: 7,
    select: { day: true, requests: true, promptTokens: true, completionTokens: true },
  });
  return (
    <>
      <ApplyMotionPreference reduce={user.reduceMotion} />
      <SettingsView user={user} usage={usage} />
    </>
  );
}
