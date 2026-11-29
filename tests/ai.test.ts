import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { resolveModel } from "../src/lib/ai/config";
import { buildContext, estimateTokens, titleFrom, type HistoryItem } from "../src/lib/ai/context";
import { AiError, mapGroqError, parseDuration } from "../src/lib/ai/errors";
import { openGroqStream } from "../src/lib/ai/groq";
import { parseSseLine, readLines } from "../src/lib/ai/sse";

test("model default GPT-OSS 20B, bisa diganti lewat env", () => {
  assert.equal(resolveModel("nova", {}).modelId, "openai/gpt-oss-20b");
  assert.equal(resolveModel("zenith", { GROQ_MODEL_DEFAULT: "a/b" }).modelId, "a/b");
  assert.equal(resolveModel("zenith", { GROQ_MODEL_DEFAULT: "a/b", GROQ_MODEL_ZENITH: "c/d" }).modelId, "c/d");
  assert.equal(resolveModel("core", { GROQ_MAX_OUTPUT_CORE: "abc" }).maxOutputTokens, 1024);
  assert.equal(resolveModel("core", { GROQ_MAX_OUTPUT_CORE: "1" }).maxOutputTokens, 128);
});

test("konteks dipangkas tetapi pesan terbaru selalu utuh", () => {
  const history: HistoryItem[] = [];
  for (let i = 0; i < 40; i++) history.push({ role: i % 2 ? "assistant" : "user", content: `${i} ${"x".repeat(900)}` });
  history.push({ role: "user", content: "y".repeat(7000) });
  const messages = buildContext({ model: "nova", customInstructions: "santai", history, contextTokens: 3000 });
  assert.equal(messages[0]!.role, "system");
  assert.match(messages[0]!.content, /santai/);
  assert.equal(messages[1]!.role, "user");
  assert.equal(messages.at(-1)!.content.length, 7000);
  const total = messages.slice(1).reduce((n, m) => n + estimateTokens(m.content), 0);
  assert.ok(total <= 3000, String(total));
});

test("hanya lampiran terbaru yang dikirim penuh", () => {
  const messages = buildContext({
    model: "core",
    customInstructions: "",
    contextTokens: 3000,
    history: [
      { role: "user", content: "lihat", attachments: [{ name: "lama.txt", content: "ISI-LAMA" }] },
      { role: "assistant", content: "oke" },
      { role: "user", content: "ini", attachments: [{ name: "baru.md", content: "```js\nISI-BARU\n```" }] },
    ],
  });
  const text = messages.map((m) => m.content).join("\n");
  assert.ok(!text.includes("ISI-LAMA"));
  assert.ok(text.includes("ISI-BARU"));
  assert.ok(text.includes("````"));
});

test("jawaban lama dipotong, jawaban terakhir utuh", () => {
  const messages = buildContext({
    model: "nova",
    customInstructions: "",
    contextTokens: 10000,
    history: [
      { role: "user", content: "a" },
      { role: "assistant", content: "p".repeat(5000) },
      { role: "user", content: "b" },
      { role: "assistant", content: "q".repeat(5000) },
      { role: "user", content: "c" },
    ],
  });
  assert.ok(messages[2]!.content.endsWith("[dipotong]"));
  assert.equal(messages[4]!.content.length, 5000);
});

test("judul lokal", () => {
  assert.equal(titleFrom("  # Halo   dunia "), "Halo dunia");
  assert.ok(titleFrom("kata ".repeat(40)).length <= 49);
  assert.equal(titleFrom("", [{ name: "a.txt", content: "x" }]), "a.txt");
});

test("error kuota dipetakan tanpa membocorkan detail", () => {
  const day = mapGroqError(429, "Rate limit for org_SECRET on tokens per day (TPD). Please try again in 7m12.5s.", null);
  assert.equal(day.code, "quota_day");
  assert.equal(day.retryAfter, 433);
  assert.ok(!day.message.includes("org_SECRET"));
  assert.match(day.message, /Tidak ada upgrade/);
  const minute = mapGroqError(429, "tokens per minute (TPM)", "12");
  assert.equal(minute.code, "quota_minute");
  assert.equal(minute.retryAfter, 12);
  assert.equal(mapGroqError(413, "Request too large", null).code, "too_large");
  assert.equal(mapGroqError(404, "", null).code, "model_unavailable");
  assert.equal(mapGroqError(500, "", null).code, "upstream");
  assert.equal(parseDuration("1h2m"), 3720);
  assert.equal(parseDuration("x"), undefined);
});

test("parser SSE", () => {
  assert.deepEqual(parseSseLine('data: {"choices":[{"delta":{"content":"hai"}}]}'), [{ type: "delta", text: "hai" }]);
  assert.deepEqual(parseSseLine("data: [DONE]"), [{ type: "done" }]);
  assert.deepEqual(parseSseLine(": ping"), []);
  assert.deepEqual(parseSseLine("data: {rusak"), []);
  assert.deepEqual(
    parseSseLine('data: {"choices":[{"delta":{},"finish_reason":"stop"}],"x_groq":{"usage":{"prompt_tokens":5,"completion_tokens":7}}}'),
    [{ type: "finish", reason: "stop" }, { type: "usage", usage: { promptTokens: 5, completionTokens: 7 } }],
  );
});

test("client Groq: streaming, parameter, dan error (server tiruan lokal)", async () => {
  const bodies: Record<string, unknown>[] = [];
  let hits = 0;
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      hits++;
      const body = JSON.parse(raw);
      bodies.push(body);
      if (body.model === "limit") {
        res.writeHead(429, { "retry-after": "30" }).end("tokens per minute");
        return;
      }
      res.writeHead(200, { "content-type": "text/event-stream" });
      const line = 'data: {"choices":[{"delta":{"content":"Halo 👋"}}]}\n\n';
      const bytes = Buffer.from(line);
      // potong di tengah karakter multi-byte
      const cut = bytes.indexOf(Buffer.from("👋")) + 2;
      res.write(bytes.subarray(0, cut));
      setTimeout(() => res.end(Buffer.concat([bytes.subarray(cut), Buffer.from("data: [DONE]\n\n")])), 10);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as { port: number };
  const base = {
    apiKey: "test",
    messages: [{ role: "user" as const, content: "hai" }],
    maxOutputTokens: 100,
    reasoningEffort: "low" as const,
    signal: new AbortController().signal,
    baseUrl: `http://127.0.0.1:${port}`,
  };

  let text = "";
  for await (const line of readLines(await openGroqStream({ ...base, modelId: "openai/gpt-oss-20b" }))) {
    for (const event of parseSseLine(line)) if (event.type === "delta") text += event.text;
  }
  assert.equal(text, "Halo 👋");
  assert.equal(bodies[0]!.reasoning_effort, "low");
  assert.equal(bodies[0]!.include_reasoning, false);
  assert.equal(bodies[0]!.max_completion_tokens, 100);

  await assert.rejects(
    openGroqStream({ ...base, modelId: "limit" }),
    (error: unknown) => error instanceof AiError && error.code === "quota_minute" && error.retryAfter === 30,
  );
  assert.equal(bodies[1]!.reasoning_effort, undefined);
  assert.equal(hits, 2, "tidak boleh retry otomatis");

  await assert.rejects(openGroqStream({ ...base, apiKey: "", modelId: "m" }), /GROQ_API_KEY/);
  server.close();
});
