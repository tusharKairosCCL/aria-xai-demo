/**
 * Sends email over SMTP (Gmail / Google Workspace on the sandbox).
 *
 * The SMTP host is looked up here and nodemailer is given the IP address, with the host name kept
 * for TLS. Under bun on the sandbox EC2, nodemailer's own lookup failed ("EDNS getaddrinfo ENOTFOUND
 * smtp.gmail.com") although the server's DNS works; bun's dns.lookup resolves it fine.
 */
import { promises as dns } from "node:dns";
import nodemailer from "nodemailer";

import type { Mail } from "./emails";

export type SmtpSettings = { host: string; port: number; user?: string | undefined; pass?: string | undefined; from: string };

/** A setting without surrounding spaces or line breaks (a pasted secret often ends with one). */
export const setting = (env: NodeJS.ProcessEnv, key: string) => env[key]?.trim() || undefined;

export function smtpFromEnv(env: NodeJS.ProcessEnv): SmtpSettings | null {
  const host = setting(env, "SMTP_HOST");
  if (!host) return null;
  return {
    host,
    port: Number(setting(env, "SMTP_PORT") ?? 587),
    user: setting(env, "SMTP_USER"),
    pass: setting(env, "SMTP_PASS"),
    from: setting(env, "OTP_FROM") ?? "Aria <getstarted@ariax.ai>",
  };
}

/** The address part of `Name <address>`, or the whole string. */
const addressOf = (from: string) => from.match(/<([^>]+)>/)?.[1] ?? from;

export function createMailer(smtp: SmtpSettings) {
  return async function send(to: string, mail: Mail) {
    const { address } = await dns.lookup(smtp.host);
    const transport = nodemailer.createTransport({
      host: address,
      port: smtp.port,
      secure: smtp.port === 465,
      // Certificate checked against the real host name, not the IP.
      tls: { servername: smtp.host },
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass ?? "" } : undefined,
    });
    try {
      const { fromName, replyTo, ...content } = mail;
      // Team emails show who they're about ("ann@x.com via Aria") but are still sent from our address.
      const from = fromName ? { name: fromName, address: addressOf(smtp.from) } : smtp.from;
      await transport.sendMail({ from, to, ...(replyTo ? { replyTo } : {}), ...content });
    } finally {
      transport.close();
    }
  };
}
