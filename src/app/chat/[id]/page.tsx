import { notFound } from "next/navigation";
import { ChatView } from "@/components/chat/ChatView";
import { requireUser } from "@/lib/auth/session";
import { getConversation } from "@/lib/data";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const conversation = await getConversation(user.id, id);
  if (!conversation) notFound();
  return (
    <ChatView key={conversation.id} conversationId={conversation.id} initialMessages={conversation.messages} conversationModel={conversation.model} />
  );
}
