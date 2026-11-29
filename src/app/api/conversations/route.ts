import { NextResponse } from "next/server";
import { listConversations } from "@/lib/data";
import { guard } from "@/lib/http";

export async function GET(request: Request) {
  const result = await guard(request);
  if ("response" in result) return result.response;
  return NextResponse.json({ conversations: await listConversations(result.user.id) });
}
