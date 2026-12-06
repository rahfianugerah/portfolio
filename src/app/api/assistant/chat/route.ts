import { ASHLEY_PROMPT, RESUME_TYPES, buildResume } from "@/lib/ashley";
import { apiError, UNAVAILABLE } from "@/lib/api-response";
import { conversation, history, llmSettings, NOT_CONFIGURED, question, streamedReply } from "@/lib/llm";
import { hasUnknownKey, readJsonBody, UNKNOWN_FIELD } from "@/lib/request-guard";
import { readDocuments } from "@/lib/sanity-read";
import { spendAllowance } from "@/lib/site-rate-limit";

export const runtime = "nodejs";
// The model's key and Supabase's are read per request, never baked in at build.
export const dynamic = "force-dynamic";

/** Ashley, the assistant on the site. It answers from the resume in Sanity and from nothing else. */
export async function POST(request: Request) {
  const read = await readJsonBody(request);
  if ("failure" in read) return read.failure;

  if (hasUnknownKey(read.body, ["message", "history"])) return apiError(400, UNKNOWN_FIELD);

  const asked = question(read.body);
  if ("failure" in asked) return asked.failure;
  const turns = history((read.body as { history?: unknown }).history);
  if (!turns) return apiError(400, "The conversation could not be read. Please start a new one.");

  // A missing key is the owner's to fix, so it does not spend the visitor's allowance.
  const settings = llmSettings();
  if (!settings) return apiError(503, NOT_CONFIGURED);

  const limited = await spendAllowance(request, "assistant");
  if (limited) return limited;

  const rows = (await readDocuments(RESUME_TYPES)).sort(
    (a, b) =>
      a.sort_order - b.sort_order ||
      String(a.data.title ?? "").localeCompare(String(b.data.title ?? ""))
  );
  // Without the resume she would answer from nothing, which she is told never to do.
  if (rows.length === 0) return apiError(503, UNAVAILABLE);

  const system = `${ASHLEY_PROMPT}Data: ${JSON.stringify(buildResume(rows))}`;
  return streamedReply(settings, conversation(system, turns, asked.message));
}
