"use client";

import { createContext, useContext } from "react";
import type { ModelKey } from "@/lib/ai/catalog";
import type { ApiErrorBody, ConversationSummary, UserProfile } from "@/lib/types";

export interface Quota {
  model: ModelKey;
  message: string;
  /** Epoch ms saat kuota diperkirakan pulih; null bila tidak diketahui */
  until: number | null;
}

export interface ChatContextValue {
  user: UserProfile;
  conversations: ConversationSummary[];
  model: ModelKey;
  setModel: (model: ModelKey) => void;
  /** Berubah setiap kali "percakapan baru" ditekan */
  session: number;
  newChat: () => void;
  upsertConversation: (id: string, title: string, model: ModelKey) => void;
  renameConversation: (id: string, title: string) => Promise<boolean>;
  deleteConversation: (id: string) => Promise<boolean>;
  quota: Quota | null;
  dismissQuota: () => void;
  handleApiError: (error: ApiErrorBody, model: ModelKey) => void;
}

export const ChatContext = createContext<ChatContextValue | null>(null);

export function useChatContext(): ChatContextValue {
  const value = useContext(ChatContext);
  if (!value) throw new Error("useChatContext harus dipakai di dalam ChatShell");
  return value;
}
