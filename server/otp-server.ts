/**
 * Aria access and sign-in service: start-up. The requests themselves are in server/app.ts.
 *
 * Settings (environment; see .env.example): OTP_SECRET, OTP_FROM, TEAM_EMAIL, APP_URL,
 * OTP_DB_PATH, OTP_PORT, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS.
 * Without SMTP_HOST, outside production, emails are printed here instead of sent.
 *
 * Run: bun run otp-server (locally, next to `bun run dev`, which forwards /api/otp here).
 * Accounts and sign-in links: bun run accounts (see server/accounts-cli.ts).
 */
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";

import { createApp } from "./app";
import { sqliteLinkRepo, sqliteRepo, sqliteSessionRepo } from "./db";
import type { Mail } from "./emails";
import { createMailer, setting, smtpFromEnv } from "./mailer";

const env = process.env;
const production = env["NODE_ENV"] === "production";
const port = Number(env["OTP_PORT"] ?? 8787);
const smtpHost = setting(env, "SMTP_HOST");
const teamEmail = env["TEAM_EMAIL"] ?? "getstarted@ariax.ai";
const appUrl = (env["APP_URL"] ?? "http://localhost:8080").replace(/\/$/, "");
const dbPath = env["OTP_DB_PATH"] ?? "data/aria.db";
const configuredSecret = setting(env, "OTP_SECRET");

/** OTP_SECRET also locks the sign-in links' secrets, so it must be long and random. */
export const MIN_SECRET_LENGTH = 32;

if (production) {
  const missing = [!smtpHost && "SMTP_HOST", !configuredSecret && "OTP_SECRET", !env["APP_URL"] && "APP_URL"].filter(Boolean);
  if (missing.length) {
    console.error(`Aria access service: ${missing.join(", ")} required in production.`);
    process.exit(1);
  }
  if (configuredSecret!.length < MIN_SECRET_LENGTH) {
    console.error(`Aria access service: OTP_SECRET must be at least ${MIN_SECRET_LENGTH} characters (e.g. openssl rand -hex 32).`);
    process.exit(1);
  }
  if (!appUrl.startsWith("https://")) {
    console.error("Aria access service: APP_URL must be https:// in production (session cookies are HTTPS-only).");
    process.exit(1);
  }
}
if (!configuredSecret)
  console.warn("[aria] OTP_SECRET is not set: a random one is used, so sign-in links made with `bun run accounts link add` will not open.");
const secret = configuredSecret ?? randomBytes(32).toString("hex");

const smtp = smtpFromEnv(env);
const mailer = smtp ? createMailer(smtp) : null;

async function send(to: string, mail: Mail) {
  if (!mailer) {
    console.log(`[mail] (no SMTP, not sent) to ${to}: ${mail.subject}\n${mail.text}\n`);
    return;
  }
  await mailer(to, mail);
  console.log(`[mail] sent to ${to}: ${mail.subject.replace(/\d{6}/g, "••••••")}`);
}

const app = createApp({
  secret,
  accounts: sqliteRepo(dbPath),
  links: sqliteLinkRepo(dbPath),
  sessions: sqliteSessionRepo(dbPath),
  send,
  appUrl,
  teamEmail,
  secureCookies: production,
});
setInterval(() => app.sweep(), 60_000).unref();

// Localhost only: nginx (sandbox) or the Vite dev server (local) forwards /api/otp here.
const server = createServer((req, res) => void app.handle(req, res));
server.listen(port, "127.0.0.1", () => {
  console.log(
    `[aria] access service on http://127.0.0.1:${port} · data in ${dbPath} · ${mailer ? `emailing via ${smtpHost}` : "no SMTP: emails printed here"} · requests go to ${teamEmail}`,
  );
});

// systemd stops the service with SIGTERM: finish open requests, then exit.
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5_000).unref();
  });
