import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-response";
import { contactProblem, isBot, mailSettings, sendContact, type Contact } from "@/lib/contact-mail";
import { hasUnknownKey, readJsonBody, requestHost, UNKNOWN_FIELD } from "@/lib/request-guard";
import { clientAddress, spendAllowance } from "@/lib/site-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const text = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * The contact form: the body is guarded and checked for the honeypot, its fields are validated, and
 * the mail settings are checked; then each address is capped on reCAPTCHA checks, the token is
 * checked, the address is capped on messages, and the message is mailed to the owner.
 */
export async function POST(request: Request) {
  const read = await readJsonBody(request);
  if ("failure" in read) return read.failure;
  const body = read.body as Record<string, unknown> | null;
  if (typeof body !== "object" || body === null) return apiError(400, "Invalid submission");

  if (hasUnknownKey(body, ["fullName", "email", "subject", "message", "honeypot", "captchaToken"])) {
    return apiError(400, UNKNOWN_FIELD);
  }

  // A field no person can see was filled in.
  if (text(body.honeypot)) return apiError(400, "Invalid submission");

  const contact: Contact = {
    fullName: text(body.fullName),
    email: text(body.email),
    subject: text(body.subject),
    message: text(body.message),
  };
  const problem = contactProblem(contact);
  if (problem) return apiError(400, problem);

  // A missing password is the owner's to fix, so it does not spend the visitor's allowance.
  const settings = mailSettings();
  if (!settings) {
    console.error("SMTP_USER or SMTP_PASSWORD is not set");
    return apiError(503, "Mail is not configured.");
  }

  // Each Google assessment is billed, so one address may start only a few an hour. This bucket has
  // no shared ceiling: a request with a bad token must not be able to lock the form for others.
  const verifyLimited = await spendAllowance(request, "contact_verify");
  if (verifyLimited) return verifyLimited;

  // Before the contact allowance, so requests that carry no valid token cannot use up its ceiling
  // and lock the form for everyone.
  if (await isBot(text(body.captchaToken) || undefined, requestHost(request))) {
    return apiError(400, "Bot detection failed. Please try again.");
  }

  const limited = await spendAllowance(request, "contact");
  if (limited) return limited;

  try {
    await sendContact(settings, contact, clientAddress(request));
  } catch (error) {
    // The type only: an SMTP error message can carry the recipient's address.
    console.error("The contact message could not be sent:", error instanceof Error ? error.constructor.name : typeof error);
    return apiError(502, "The message could not be sent. Please try again later.");
  }
  return NextResponse.json({ success: "Message sent successfully! I'll get back to you soon." });
}
