import type { ModelKey } from "./ai/catalog";

export type ChatRole = "user" | "assistant";
export type ReplyStatus = "complete" | "stopped" | "truncated" | "error";

export interface Attachment {
  name: string;
  content: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  attachments: Attachment[];
  model: ModelKey | null;
  status: ReplyStatus;
}

export interface ConversationSummary {
  id: string;
  title: string;
  model: ModelKey;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  defaultModel: ModelKey;
  customInstructions: string;
  sendOnEnter: boolean;
  reduceMotion: boolean;
}

export interface ApiErrorBody {
  error: string;
  code?: string;
  retryAfter?: number;
}
