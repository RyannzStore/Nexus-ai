import type { ReplyStatus } from "../types";

/** Baris NDJSON yang dikirim /api/chat ke browser. */
export type StreamEvent =
  | {
      type: "meta";
      conversationId: string;
      title: string;
      userMessageId: string | null;
      assistantMessageId: string;
    }
  | { type: "delta"; text: string }
  | { type: "done"; status: ReplyStatus }
  | { type: "error"; message: string };

export function encodeEvent(event: StreamEvent): string {
  return `${JSON.stringify(event)}\n`;
}
