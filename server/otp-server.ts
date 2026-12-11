/**
 * Aria access and sign-in service.
 *
 *   POST /api/otp/register { name, email, org } → 200 { ok } · request saved, team emailed a review link
 *   POST /api/otp/send     { email }            → 200 { ok } · code emailed (approved accounts only)
 *   POST /api/otp/verify   { email, code }      → 200 { ok, user: { name, email, org } }
 *   GET  /api/otp/review?token=…                → page to approve or decline (link from the team email)
 *   POST /api/otp/review   token, decision      → approve (emails an invitation) or decline
 *   POST /api/otp/contact  { email }            → 200 { ok } · team emailed an invite link (unregistered only)
 *   GET  /api/otp/invite?token=…                → page to invite someone who tried to sign in unregistered
 *   POST /api/otp/invite   token, name, org     → creates the account as approved, emails the invitation
 *   GET  /api/otp/link/<slug>                   → 200 { name } · who gives out codes for a partner link (/sridhar...)
 *   POST /api/otp/link/<slug>/verify { code }   → 200 { ok, user } · code from the link owner's authenticator app
 * Errors are JSON { error }: bad-email, bad-name, bad-org, already-pending, already-approved,
 * not-registered, pending, declined, revoked, too-soon (with retryAfter), too-many, invalid,
 * expired, unavailable, not-found, used.
 *
 * Settings (environment; see .env.example): OTP_SECRET, OTP_FROM, TEAM_EMAIL, APP_URL,
 * OTP_DB_PATH, OTP_PORT, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS.
 * Without SMTP_HOST, outside production, emails are printed here instead of sent.
 *
 * Run: bun run otp-server (locally, next to `bun run dev`, which forwards /api/otp here).
 * Accounts: bun run accounts (list, approve, decline, revoke from the command line).
 */
import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

import {
  canSignIn,
  decide,
  invite,
  inviteToken,
  readInviteToken,
  readReviewToken,
  recordSignIn,
  register,
  reviewToken,
} from "./accounts";
import { sqliteLinkRepo, sqliteRepo } from "./db";
import {
  codeEmail,
  esc,
  invitationEmail,
  invitePage,
  page,
  requestEmail,
  reviewPage,
  signInAttemptEmail,
  type Mail,
} from "./emails";
import { createMailer, setting, smtpFromEnv } from "./mailer";
import { createLinkGate } from "./links";
import { CODE_TTL_MS, createOtpStore, isEmail, normalizeEmail } from "./otp-core";
import { sealingKey } from "./totp";

const env = process.env;
const production = env["NODE_ENV"] === "production";
const port = Number(env["OTP_PORT"] ?? 8787);
const smtpHost = setting(env, "SMTP_HOST");
const teamEmail = env["TEAM_EMAIL"] ?? "getstarted@ariax.ai";
const appUrl = (env["APP_URL"] ?? "http://localhost:8080").replace(/\/$/, "");
const dbPath = env["OTP_DB_PATH"] ?? "data/aria.db";

if (production && (!smtpHost || !setting(env, "OTP_SECRET") || !env["APP_URL"])) {
  console.error("Aria access service: SMTP_HOST, OTP_SECRET and APP_URL are required in production.");
  process.exit(1);
}
const secret = setting(env, "OTP_SECRET") ?? randomBytes(32).toString("hex");

const accounts = sqliteRepo(dbPath);
const codes = createOtpStore(secret);
setInterval(() => codes.sweep(), 60_000).unref();
if (!setting(env, "OTP_SECRET"))
  console.warn("[aria] OTP_SECRET is not set: partner links made with `bun run accounts link add` will not open.");
const links = createLinkGate(sqliteLinkRepo(dbPath), sealingKey(secret));
setInterval(() => links.sweep(), 60_000).unref();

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

// Per-address limit on top of the per-email limits, against someone spraying many requests.
const ipHits = new Map<string, number[]>();
const IP_LIMIT = 30;
function ipAllowed(ip: string) {
  const t = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((x) => t - x < 60 * 60_000);
  if (recent.length >= IP_LIMIT) return false;
  ipHits.set(ip, [...recent, t]);
  return true;
}
setInterval(() => ipHits.clear(), 60 * 60_000).unref();

const clientIp = (req: IncomingMessage) =>
  // nginx on the sandbox sets X-Real-IP; it is only trusted because the service listens on localhost.
  (req.headers["x-real-ip"] as string | undefined) ?? req.socket.remoteAddress ?? "unknown";

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk: Buffer) => {
      body += chunk.toString();
      if (body.length > 8192) req.destroy();
    });
    req.on("end", () => {
      try {
        if ((req.headers["content-type"] ?? "").includes("application/x-www-form-urlencoded"))
          return resolve(Object.fromEntries(new URLSearchParams(body)));
        const v = JSON.parse(body) as unknown;
        resolve(v && typeof v === "object" ? (v as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

function json(res: ServerResponse, status: number, data: object) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
function html(res: ServerResponse, status: number, body: string) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
    "Referrer-Policy": "no-referrer",
  });
  res.end(body);
}

const reviewUrl = (token: string) => `${appUrl}/api/otp/review?token=${encodeURIComponent(token)}`;
const inviteUrl = (token: string) => `${appUrl}/api/otp/invite?token=${encodeURIComponent(token)}`;

// The team hears about an unregistered sign-in attempt at most once a day per email.
const attemptNotified = new Map<string, number>();
const ATTEMPT_QUIET_MS = 24 * 60 * 60_000;
// `asked`: the person clicked Contact Aria (its own once-a-day limit, so a sign-in attempt doesn't swallow it).
async function notifyAttempt(email: string, asked = false) {
  const t = Date.now();
  const key = `${asked ? "asked" : "tried"}:${email}`;
  const last = attemptNotified.get(key);
  if (last !== undefined && t - last < ATTEMPT_QUIET_MS) return;
  attemptNotified.set(key, t);
  try {
    await send(teamEmail, signInAttemptEmail(email, inviteUrl(inviteToken(secret, email, t)), asked));
  } catch (e) {
    console.error("[mail] sign-in attempt notice failed:", (e as Error).message);
  }
}
setInterval(() => {
  const t = Date.now();
  for (const [email, at] of attemptNotified) if (t - at >= ATTEMPT_QUIET_MS) attemptNotified.delete(email);
}, 60 * 60_000).unref();

const linkInvalid = () => page("Link not valid", "<p>This link has expired or is no longer current.</p>");

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const path = url.pathname;

  // Review page, opened from the team's email.
  if (path === "/api/otp/review") {
    if (req.method === "GET") {
      const token = url.searchParams.get("token") ?? "";
      const account = readReviewToken(accounts, secret, token, Date.now());
      return account
        ? html(res, 200, reviewPage(account, token))
        : html(res, 404, linkInvalid());
    }
    if (req.method === "POST") {
      const body = await readBody(req);
      const account = readReviewToken(accounts, secret, body["token"], Date.now());
      if (!account) return html(res, 404, linkInvalid());
      const decision = body["decision"] === "approve" ? "approved" : body["decision"] === "decline" ? "declined" : null;
      const updated = decision && decide(accounts, account.email, decision, Date.now());
      if (!updated) return html(res, 409, page("Nothing changed", `<p>${esc(account.email)} is already ${esc(account.status)}.</p>`));
      if (updated.status === "approved") {
        try {
          await send(updated.email, invitationEmail(updated, appUrl));
        } catch (e) {
          console.error("[mail] invitation failed:", (e as Error).message);
          return html(res, 200, page("Approved, but the invitation failed", `<p>${esc(updated.email)} can sign in now, but the invitation email could not be sent. Let them know directly.</p>`));
        }
        return html(res, 200, page("Approved", `<p>${esc(updated.name)} (${esc(updated.email)}) can now sign in. An invitation has been emailed to them.</p>`));
      }
      return html(res, 200, page("Declined", `<p>The request from ${esc(updated.email)} was declined. No email was sent to them.</p>`));
    }
    return json(res, 405, { error: "not-found" });
  }

  // Invite page, opened from the team's "sign-in attempt" email.
  if (path === "/api/otp/invite") {
    const body = req.method === "POST" ? await readBody(req) : {};
    const token = req.method === "GET" ? url.searchParams.get("token") : body["token"];
    const email = readInviteToken(secret, token, Date.now());
    if (!email) return html(res, 404, linkInvalid());
    if (req.method === "GET") return html(res, 200, invitePage(email, String(token), accounts.get(email)?.status ?? null));
    if (req.method !== "POST") return json(res, 405, { error: "not-found" });
    const result = invite(accounts, { email, name: body["name"], org: body["org"] }, Date.now());
    if (!result.ok) return html(res, 200, invitePage(email, String(token), result.error === "revoked" ? "revoked" : "approved"));
    try {
      await send(email, invitationEmail(result.account, appUrl));
    } catch (e) {
      console.error("[mail] invitation failed:", (e as Error).message);
      return html(res, 200, page("Invited, but the email failed", `<p>${esc(email)} can sign in now, but the invitation email could not be sent. Let them know directly.</p>`));
    }
    return html(res, 200, page("Invitation sent", `<p>${esc(email)} can now sign in. An invitation has been emailed to them.</p>`));
  }

  // Partner links: /sridhar, /chad... The code comes from the link owner's authenticator app.
  const linkPath = /^\/api\/otp\/link\/([^/]+)(\/verify)?$/.exec(path);
  if (linkPath) {
    const slug = linkPath[1]!; // links are [a-z0-9-] only, nothing to decode
    if (!linkPath[2] && req.method === "GET") {
      const info = links.info(slug);
      return info ? json(res, 200, info) : json(res, 404, { error: "not-found" });
    }
    if (linkPath[2] && req.method === "POST") {
      const body = await readBody(req);
      const result = links.verify(slug, body["code"], clientIp(req));
      if (result.ok) {
        console.log(`[links] sign-in through /${slug}`);
        return json(res, 200, result);
      }
      const status = { "not-found": 404, invalid: 400, used: 409, "too-many": 429, unavailable: 503 }[result.error];
      return json(res, status, { error: result.error });
    }
    return json(res, 405, { error: "not-found" });
  }

  if (req.method !== "POST" || !["/api/otp/register", "/api/otp/send", "/api/otp/verify", "/api/otp/contact"].includes(path))
    return json(res, 404, { error: "not-found" });

  const body = await readBody(req);
  const email = normalizeEmail(body["email"]);
  if (!isEmail(email)) return json(res, 400, { error: "bad-email" });

  if (path === "/api/otp/register") {
    if (!ipAllowed(clientIp(req))) return json(res, 429, { error: "too-many" });
    const result = register(accounts, { email, name: body["name"], org: body["org"] }, Date.now());
    if (!result.ok) return json(res, result.error.startsWith("bad-") ? 400 : 409, { error: result.error });
    try {
      await send(teamEmail, requestEmail(result.account, reviewUrl(reviewToken(secret, result.account, Date.now()))));
    } catch (e) {
      // The request is saved either way; the team can still approve it with `bun run accounts`.
      console.error("[mail] team notification failed:", (e as Error).message);
    }
    return json(res, 200, { ok: true });
  }

  if (path === "/api/otp/contact") {
    if (!ipAllowed(clientIp(req))) return json(res, 429, { error: "too-many" });
    const status = canSignIn(accounts.get(email));
    if (status === "ok") return json(res, 409, { error: "already-approved" });
    if (status !== "not-registered") return json(res, 409, { error: status });
    await notifyAttempt(email, true);
    return json(res, 200, { ok: true });
  }

  if (path === "/api/otp/send") {
    if (!ipAllowed(clientIp(req))) return json(res, 429, { error: "too-many" });
    const allowed = canSignIn(accounts.get(email));
    if (allowed === "not-registered") void notifyAttempt(email);
    if (allowed !== "ok") return json(res, 403, { error: allowed });
    const issued = codes.issue(email);
    if (!issued.ok) return json(res, 429, { error: issued.error, retryAfter: issued.retryAfter });
    try {
      await send(email, codeEmail(issued.code, CODE_TTL_MS / 60_000));
    } catch (e) {
      codes.cancel(email);
      console.error("[mail] code failed:", (e as Error).message);
      return json(res, 502, { error: "unavailable" });
    }
    return json(res, 200, { ok: true });
  }

  // verify
  const result = codes.check(email, body["code"]);
  if (result !== "ok") return json(res, 400, { error: result });
  const account = accounts.get(email);
  const allowed = canSignIn(account);
  if (allowed !== "ok" || !account) return json(res, 403, { error: allowed });
  recordSignIn(accounts, email, Date.now());
  return json(res, 200, { ok: true, user: { name: account.name, email: account.email, org: account.org } });
});

// Localhost only: nginx (sandbox) or the Vite dev server (local) forwards /api/otp here.
server.listen(port, "127.0.0.1", () => {
  console.log(
    `[aria] access service on http://127.0.0.1:${port} · accounts in ${dbPath} · ${mailer ? `emailing via ${smtpHost}` : "no SMTP: emails printed here"} · requests go to ${teamEmail}`,
  );
});
