import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChatShell } from "@/components/chat/ChatShell";
import { ApplyMotionPreference } from "@/components/motion/MotionProvider";
import { requireUser } from "@/lib/auth/session";
import { listConversations } from "@/lib/data";

export const metadata: Metadata = { title: "Chat" };

export default async function ChatLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const conversations = await listConversations(user.id);
  return (
    <>
      <ApplyMotionPreference reduce={user.reduceMotion} />
      <ChatShell user={user} initialConversations={conversations}>
        {children}
      </ChatShell>
    </>
  );
}
