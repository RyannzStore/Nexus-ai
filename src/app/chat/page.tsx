import { NewChat } from "@/components/chat/NewChat";
import { requireUser } from "@/lib/auth/session";

export default async function NewChatPage() {
  await requireUser();
  return <NewChat />;
}
