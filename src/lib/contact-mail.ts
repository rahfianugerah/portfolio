import nodemailer from "nodemailer";

import { RECAPTCHA_ACTION } from "@/lib/recaptcha-action";

/** The contact form's rules and its mail, in the words the form has always used. */

export type Contact = { fullName: string; email: string; subject: string; message: string };

/** The first rule the form breaks, or null. The browser checks the same rules; this is the control. */
export function contactProblem({ fullName, email, subject, message }: Contact): string | null {
  const length = (value: string) => Array.from(value).length;

  if (length(fullName) < 2) return "Name must be at least 2 characters";
  if (length(fullName) > 100) return "Name must be less than 100 characters";
  if (!/^[a-zA-Z\s'-]+$/.test(fullName)) return "Name contains invalid characters";
  if (length(email) > 100 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "Please enter a valid email address";
  if (length(subject) < 5) return "Subject must be at least 5 characters";
  if (length(subject) > 200) return "Subject must be less than 200 characters";
  if (length(message) < 10) return "Message must be at least 10 characters";
  if (length(message) > 2000) return "Message must be less than 2000 characters";
  return null;
}

/** reCAPTCHA v3's verdict. An unreachable Google does not block a real message, but a missing token does. */
export async function isBot(captchaToken: string | undefined, host: string | null): Promise<boolean> {
  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secret) return false;
  // With a secret set, a request that carries no token is a bot that left the check out.
  if (!captchaToken) return true;

  let verdict: { success?: boolean; score?: number; action?: string; hostname?: string };
  try {
    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: captchaToken }),
      signal: AbortSignal.timeout(10_000),
    });
    verdict = await response.json();
  } catch (error) {
    console.error("reCAPTCHA could not be reached:", error instanceof Error ? error.name : typeof error);
    return false;
  }
  // A token minted for another site, or for another action, is not this form's, even if it scores well.
  const hostname = host?.replace(/:\d+$/, "");
  if (verdict.hostname !== hostname || verdict.action !== RECAPTCHA_ACTION) return true;
  return !verdict.success || (verdict.score !== undefined && verdict.score < 0.5);
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");

function contactHtml({ fullName, email, subject, message }: Contact, ip: string): string {
  // Every value is a stranger's, and this is rendered by a mail client.
  const [name, from, topic, text] = [fullName, email, subject, message].map(escapeHtml);
  return `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2 style="color: #333; border-bottom: 2px solid #0a0a0a; padding-bottom: 10px;">
    New Contact Form Submission
  </h2>
  <div style="margin: 20px 0;">
    <p style="margin: 10px 0;"><strong>From:</strong> ${name}</p>
    <p style="margin: 10px 0;">
      <strong>Email:</strong>
      <a href="mailto:${from}" style="color: #0066cc;">${from}</a>
    </p>
    <p style="margin: 10px 0;"><strong>Subject:</strong> ${topic}</p>
  </div>
  <div style="background: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
    <h3 style="margin-top: 0; color: #333;">Message:</h3>
    <p style="white-space: pre-wrap; line-height: 1.6; color: #555;">${text}</p>
  </div>
  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #888; font-size: 12px;">
    <p>Submitted from your portfolio contact form</p>
    <p>IP: ${escapeHtml(ip)}</p>
  </div>
</div>
`;
}

/** The SMTP settings, or null when the account or its password is missing. */
export function mailSettings() {
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD?.trim();
  if (!user || !password) return null;

  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  return {
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port: Number.isInteger(port) ? port : 587,
    user,
    password,
    to: process.env.CONTACT_TO?.trim() || user,
  };
}

/** Send one message to the contact address, over STARTTLS. */
export async function sendContact(
  settings: NonNullable<ReturnType<typeof mailSettings>>,
  contact: Contact,
  ip: string
): Promise<void> {
  // A header cannot hold a line break.
  const subject = contact.subject.split(/\s+/).filter(Boolean).join(" ");

  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: false,
    requireTLS: true,
    auth: { user: settings.user, pass: settings.password },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 15_000,
  });

  await transport.sendMail({
    from: settings.user,
    to: settings.to,
    replyTo: contact.email,
    subject: `Portfolio Contact: ${subject}`,
    text: `From: ${contact.fullName} <${contact.email}>\nSubject: ${subject}\n\n${contact.message}\n\nIP: ${ip}`,
    html: contactHtml({ ...contact, subject }, ip),
  });
}
