import "server-only";
import { Resend } from "resend";
import { emailReady, env } from "@/lib/env";

export type EmailMessage = { to: string | string[]; subject: string; html: string; text: string };

export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}

class ConsoleEmailProvider implements EmailProvider {
  async send(m: EmailMessage) {
    console.info(
      `\n📧 [dev email] to=${Array.isArray(m.to) ? m.to.join(",") : m.to}\n   subject: ${m.subject}\n   ${m.text.replace(/\n/g, "\n   ")}\n`,
    );
  }
}

class ResendEmailProvider implements EmailProvider {
  private client: Resend;
  constructor(apiKey: string, private from: string) {
    this.client = new Resend(apiKey);
  }
  async send(m: EmailMessage) {
    const { error } = await this.client.emails.send({ from: this.from, to: m.to, subject: m.subject, html: m.html, text: m.text });
    if (error) throw new Error(`Resend error: ${error.message}`);
  }
}

let provider: EmailProvider | null = null;
export function emailProvider(): EmailProvider {
  if (provider) return provider;
  const e = env();
  provider =
    e.EMAIL_PROVIDER === "resend" && e.RESEND_API_KEY
      ? new ResendEmailProvider(e.RESEND_API_KEY, e.EMAIL_FROM)
      : new ConsoleEmailProvider();
  return provider;
}

export async function sendEmail(message: EmailMessage) {
  // Never print live messages to the logs: they can hold password-reset links.
  if (!emailReady()) {
    console.warn(`[email] not sent, no email service is connected: "${message.subject}"`);
    return false;
  }
  try {
    await emailProvider().send(message);
    return true;
  } catch (err) {
    console.error("[email] send failed", err);
    return false;
  }
}
