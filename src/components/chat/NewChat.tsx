"use client";

import { useChatContext } from "./ChatContext";
import { ChatView } from "./ChatView";

export function NewChat() {
  const { session } = useChatContext();
  return <ChatView key={session} conversationId={null} initialMessages={[]} />;
}
