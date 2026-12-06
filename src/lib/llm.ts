import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-response";
import { MAX_HISTORY_TURNS } from "@/lib/chat-limits";

/** One streamed call to any OpenAI-compatible /chat/completions endpoint, and the reply built from it. */

// A question is a sentence, not an essay.
export const MAX_MESSAGE_LENGTH = 1000;
// An assistant's own answers come back as history and run longer, so a turn is trimmed, not refused.
const MAX_ASSISTANT_TURN_LENGTH = 4000;
// Everything sent back as history, in code points. A turn is already capped, so this bounds what
// one request can cost however long the conversation has run: the oldest turns go first.
const HISTORY_BUDGET = 12_000;
// No fragment for this long is a model that has stopped, not one that is thinking.
const IDLE_MS = 60_000;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
type Turn = { role: "user" | "assistant"; content: string };

const codePoints = (value: string) => Array.from(value);
const truncate = (value: string, length: number) => codePoints(value).slice(0, length).join("");

export const NOT_CONFIGURED = "The assistant is not configured yet.";

export type LlmSettings = NonNullable<ReturnType<typeof llmSettings>>;

/** The model's settings, or null when no key is set. The base URL and the model have defaults. */
export function llmSettings() {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: process.env.LLM_BASE_URL?.trim() || "https://ollama.com/v1",
    model: process.env.LLM_MODEL?.trim() || "gpt-oss:120b",
  };
}

/** Accepts the base with or without its trailing /v1. */
function chatUrl(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  return `${base.endsWith("/v1") ? base : `${base}/v1`}/chat/completions`;
}

/** The text carried by one server-sent line, if it carries any. */
function parseFragment(line: string): string | null {
  if (!line.startsWith("data:")) return null;
  const payload = line.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;
  let parsed: { choices?: { delta?: { content?: string } }[] };
  try {
    parsed = JSON.parse(payload);
  } catch {
    throw new Error("The model sent a malformed stream line.");
  }
  return parsed.choices?.[0]?.delta?.content || null;
}

const PROVIDER_CODE = /^[A-Za-z0-9.:_-]{1,64}$/;

/**
 * What is safe to log about a refusal: the HTTP status and, if the provider named one, its short
 * error code. Never the body, which can echo the prompt, and so the visitor's words.
 */
async function refusal(response: Response): Promise<string> {
  let code: string | undefined;
  try {
    const { error } = await response.json();
    const named = error?.code ?? error?.type;
    if (typeof named === "string" && PROVIDER_CODE.test(named)) code = named;
  } catch {
    // No JSON body: the status alone is logged.
  }
  return `The model endpoint answered ${response.status}${code ? ` (${code})` : ""}.`;
}

/** Yield the answer as it arrives. Throws before the first fragment if the model refuses. */
async function* streamChat(settings: LlmSettings, messages: ChatMessage[]) {
  const controller = new AbortController();
  let idle = setTimeout(() => controller.abort(), IDLE_MS);
  const stillAlive = () => {
    clearTimeout(idle);
    idle = setTimeout(() => controller.abort(), IDLE_MS);
  };

  try {
    const response = await fetch(chatUrl(settings.baseUrl), {
      method: "POST",
      headers: { Authorization: `Bearer ${settings.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: settings.model, messages, stream: true, max_tokens: 1000 }),
      signal: controller.signal,
    });
    if (!response.ok || !response.body) throw new Error(await refusal(response));

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let pending = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      stillAlive();

      // A chunk from the network is not a line, so the tail of one read waits for the next.
      const lines = (pending + value).split(/\r?\n/);
      pending = lines.pop() ?? "";
      for (const line of lines) {
        const fragment = parseFragment(line);
        if (fragment) yield fragment;
      }
    }
    const last = parseFragment(pending);
    if (last) yield last;
  } finally {
    clearTimeout(idle);
    controller.abort();
  }
}

/**
 * The history the client sent, or null when it is not a list of at most twelve turns with
 * exactly a role and a content. Blank turns are dropped, and each turn is trimmed to its
 * limit: a question's, or the longer one an assistant's answer needs.
 */
export function history(value: unknown): Turn[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_HISTORY_TURNS) return null;

  const turns: Turn[] = [];
  for (const turn of value) {
    if (typeof turn !== "object" || turn === null || Object.keys(turn).length !== 2) return null;
    const { role, content } = turn as { role?: unknown; content?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    if (content.trim() === "") continue;
    turns.push({ role, content: truncate(content, role === "user" ? MAX_MESSAGE_LENGTH : MAX_ASSISTANT_TURN_LENGTH) });
  }
  return turns;
}

/** The prompt, the newest turns that fit the history budget, and the new question. */
export function conversation(system: string, turns: Turn[], message: string): ChatMessage[] {
  const kept: Turn[] = [];
  let used = 0;
  for (const turn of [...turns].reverse()) {
    used += codePoints(turn.content).length;
    if (used > HISTORY_BUDGET) break;
    kept.unshift(turn);
  }

  return [{ role: "system", content: system }, ...kept, { role: "user", content: message }];
}

/** The visitor's message, or the 400 to return. Checked before the rate limit, so a bad request costs nothing. */
export function question(body: unknown): { message: string } | { failure: NextResponse } {
  const raw = (body as { message?: unknown } | null)?.message;
  const message = typeof raw === "string" ? raw.trim() : "";
  if (!message) return { failure: apiError(400, "Nothing to answer.") };
  if (codePoints(message).length > MAX_MESSAGE_LENGTH) {
    return { failure: apiError(400, `Please keep a question under ${MAX_MESSAGE_LENGTH} characters.`) };
  }
  return { message };
}

/** An error's message only where this file wrote it, so a network error's text, which can name a host, is not logged. */
const logged = (error: unknown) =>
  error instanceof Error && /^The model /.test(error.message) ? error.message : error instanceof Error ? error.name : "error";

/** Answer with the model's text as it arrives, or with 502 if it never starts. */
export async function streamedReply(settings: LlmSettings, messages: ChatMessage[]): Promise<NextResponse> {
  const fragments = streamChat(settings, messages);
  // The first fragment is pulled before answering, so a refusal is a status and a sentence
  // instead of an empty 200.
  let first: IteratorResult<string>;
  try {
    first = await fragments.next();
  } catch (error) {
    console.error("The model failed before answering:", logged(error));
    return apiError(502, "The assistant could not answer just now. Try again in a moment.");
  }
  if (first.done) return apiError(502, "The assistant could not answer just now. Try again in a moment.");

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(first.value));
    },
    async pull(controller) {
      try {
        const next = await fragments.next();
        if (next.done) controller.close();
        else controller.enqueue(encoder.encode(next.value));
      } catch (error) {
        // The status line is long gone, so the text is the only place left to say so.
        console.error("The model stopped mid-answer:", logged(error));
        controller.enqueue(encoder.encode("\n\n(The connection was lost. Please try again.)"));
        controller.close();
      }
    },
    async cancel() {
      await fragments.return(undefined);
    },
  });

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      // Nothing downstream should buffer a stream whose point is arriving early.
      "X-Accel-Buffering": "no",
    },
  });
}
