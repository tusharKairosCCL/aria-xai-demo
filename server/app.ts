/**
 * The access service's requests, separate from start-up (server/otp-server.ts) so tests can run
 * them with in-memory stores.
 *
 *   GET  /api/otp/link/<slug>                   → 200 { name } · who gives out codes for a link (/kairos, /sridhar...)
 *   POST /api/otp/link/<slug>/verify { code }   → 200 { ok, user, expiresAt, expiresIn } + session cookie
 *   GET  /api/otp/session                       → 200 { user, expiresAt, expiresIn, link } · 401 { error: signed-out | expired }
 *   POST /api/otp/signout                       → 200 { ok } · ends the session, clears the cookie
 *   POST /api/otp/register { name, email, org } → 200 { ok } · request saved, team emailed a review link
 *   POST /api/otp/send     { email }            → 200 { ok } · code emailed (approved accounts only)
 *   POST /api/otp/verify   { email, code }      → 200 { ok, user, expiresAt, expiresIn } + session cookie
 *   GET  /api/otp/review?token=…                → page to approve or decline (link from the team email)
 *   POST /api/otp/review   token, decision      → approve (emails an invitation) or decline
 *   POST /api/otp/contact  { email }            → 200 { ok } · team emailed an invite link (unregistered only)
 *   GET  /api/otp/invite?token=…                → page to invite someone who tried to sign in unregistered
 *   POST /api/otp/invite   token, name, org     → creates the account as approved, emails the invitation
 * Errors are JSON { error }: bad-email, bad-name, bad-org, already-pending, already-approved,
 * not-registered, pending, declined, revoked, too-soon / too-many (with retryAfter), invalid,
 * expired, unavailable, not-found, used, signed-out.
 */
import type { IncomingMessage, ServerResponse } from "node:http";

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
  type AccountRepo,
} from "./accounts";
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
import { createLinkGate, normalizeSlug, type LinkRepo } from "./links";
import { CODE_TTL_MS, createOtpStore, isEmail, normalizeEmail } from "./otp-core";
import {
  clearedCookie,
  createSessions,
  readCookie,
  sessionCookie,
  type SessionRepo,
  type SessionUser,
} from "./sessions";
import { sealingKey } from "./totp";

export type AppDeps = {
  /** OTP_SECRET: signs review/invite links, hashes email codes, seals link secrets. */
  secret: string;
  accounts: AccountRepo;
  links: LinkRepo;
  sessions: SessionRepo;
  send: (to: string, mail: Mail) => Promise<void>;
  appUrl: string;
  teamEmail: string;
  /** Mark the session cookie Secure (HTTPS only): true in production. */
  secureCookies: boolean;
  now?: () => number;
};

export function createApp(deps: AppDeps) {
  const { secret, accounts, send, appUrl, teamEmail, secureCookies } = deps;
  const now = deps.now ?? Date.now;
  const codes = createOtpStore(secret, now);
  const links = createLinkGate(deps.links, sealingKey(secret), now);
  const sessions = createSessions(deps.sessions, now);

  // Per-address limit on top of the per-email limits, against someone spraying many requests.
  const ipHits = new Map<string, number[]>();
  const IP_LIMIT = 30;
  function ipAllowed(ip: string) {
    const t = now();
    const recent = (ipHits.get(ip) ?? []).filter((x) => t - x < 60 * 60_000);
    if (recent.length >= IP_LIMIT) return false;
    ipHits.set(ip, [...recent, t]);
    return true;
  }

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

  function json(res: ServerResponse, status: number, data: object, cookie?: string) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    });
    res.end(JSON.stringify(data));
  }
  function html(res: ServerResponse, status: number, body: string) {
    res.writeHead(status, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
      "Referrer-Policy": "no-referrer",
    });
    res.end(body);
  }

  /** Starts a session and answers with the cookie. */
  function signedIn(
    res: ServerResponse,
    kind: "link" | "email",
    subject: string,
    user: SessionUser,
  ) {
    const s = sessions.start(kind, subject, user);
    return json(
      res,
      200,
      { ok: true, user, expiresAt: s.expiresAt, expiresIn: s.expiresAt - now() },
      sessionCookie(s.token, s.expiresAt, now(), secureCookies),
    );
  }

  const reviewUrl = (token: string) =>
    `${appUrl}/api/otp/review?token=${encodeURIComponent(token)}`;
  const inviteUrl = (token: string) =>
    `${appUrl}/api/otp/invite?token=${encodeURIComponent(token)}`;

  // The team hears about an unregistered sign-in attempt at most once a day per email.
  const attemptNotified = new Map<string, number>();
  const ATTEMPT_QUIET_MS = 24 * 60 * 60_000;
  // `asked`: the person clicked Contact Aria (its own once-a-day limit, so a sign-in attempt doesn't swallow it).
  async function notifyAttempt(email: string, asked = false) {
    const t = now();
    const key = `${asked ? "asked" : "tried"}:${email}`;
    const last = attemptNotified.get(key);
    if (last !== undefined && t - last < ATTEMPT_QUIET_MS) return;
    attemptNotified.set(key, t);
    try {
      await send(
        teamEmail,
        signInAttemptEmail(email, inviteUrl(inviteToken(secret, email, t)), asked),
      );
    } catch (e) {
      console.error("[mail] sign-in attempt notice failed:", (e as Error).message);
    }
  }

  const linkInvalid = () =>
    page("Link not valid", "<p>This link has expired or is no longer current.</p>");

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;

    // Sign-in links: /kairos, /sridhar, /chad. The code comes from the link owner's authenticator app.
    const linkPath = /^\/api\/otp\/link\/([^/]+)(\/verify)?$/.exec(path);
    if (linkPath) {
      const slug = normalizeSlug(linkPath[1]); // links are [a-z0-9-] only, nothing to decode
      if (!linkPath[2] && req.method === "GET") {
        const info = links.info(slug);
        return info ? json(res, 200, info) : json(res, 404, { error: "not-found" });
      }
      if (linkPath[2] && req.method === "POST") {
        const body = await readBody(req);
        const ip = clientIp(req);
        const result = links.verify(slug, body["code"], ip);
        if (result.ok) {
          console.log(`[links] sign-in through /${slug} from ${ip}`);
          return signedIn(res, "link", slug, result.user);
        }
        if (result.error !== "not-found")
          console.warn(`[links] ${result.error} code for /${slug} from ${ip}`);
        const status = {
          "not-found": 404,
          invalid: 400,
          used: 409,
          "too-many": 429,
          unavailable: 503,
        }[result.error];
        return json(
          res,
          status,
          result.retryAfter
            ? { error: result.error, retryAfter: result.retryAfter }
            : { error: result.error },
        );
      }
      return json(res, 405, { error: "not-found" });
    }

    // Is this browser signed in? Also ends sessions whose link or account was switched off.
    if (path === "/api/otp/session" && req.method === "GET") {
      const token = readCookie(req.headers.cookie);
      const checked = sessions.check(token);
      if (!checked.ok)
        return json(
          res,
          401,
          { error: checked.error },
          token ? clearedCookie(secureCookies) : undefined,
        );
      const s = checked.session;
      const stillAllowed =
        s.kind === "link"
          ? links.info(s.subject) !== null
          : canSignIn(accounts.get(s.subject)) === "ok";
      if (!stillAllowed) {
        sessions.end(token);
        return json(res, 401, { error: "signed-out" }, clearedCookie(secureCookies));
      }
      return json(res, 200, {
        user: { name: s.name, email: s.email, org: s.org },
        expiresAt: s.expiresAt,
        expiresIn: s.expiresAt - now(),
        link: s.kind === "link" ? s.subject : null,
      });
    }

    if (path === "/api/otp/signout" && req.method === "POST") {
      sessions.end(readCookie(req.headers.cookie));
      return json(res, 200, { ok: true }, clearedCookie(secureCookies));
    }

    // Review page, opened from the team's email.
    if (path === "/api/otp/review") {
      if (req.method === "GET") {
        const token = url.searchParams.get("token") ?? "";
        const account = readReviewToken(accounts, secret, token, now());
        return account ? html(res, 200, reviewPage(account, token)) : html(res, 404, linkInvalid());
      }
      if (req.method === "POST") {
        const body = await readBody(req);
        const account = readReviewToken(accounts, secret, body["token"], now());
        if (!account) return html(res, 404, linkInvalid());
        const decision =
          body["decision"] === "approve"
            ? "approved"
            : body["decision"] === "decline"
              ? "declined"
              : null;
        const updated = decision && decide(accounts, account.email, decision, now());
        if (!updated)
          return html(
            res,
            409,
            page(
              "Nothing changed",
              `<p>${esc(account.email)} is already ${esc(account.status)}.</p>`,
            ),
          );
        if (updated.status === "approved") {
          try {
            await send(updated.email, invitationEmail(updated, appUrl));
          } catch (e) {
            console.error("[mail] invitation failed:", (e as Error).message);
            return html(
              res,
              200,
              page(
                "Approved, but the invitation failed",
                `<p>${esc(updated.email)} can sign in now, but the invitation email could not be sent. Let them know directly.</p>`,
              ),
            );
          }
          return html(
            res,
            200,
            page(
              "Approved",
              `<p>${esc(updated.name)} (${esc(updated.email)}) can now sign in. An invitation has been emailed to them.</p>`,
            ),
          );
        }
        return html(
          res,
          200,
          page(
            "Declined",
            `<p>The request from ${esc(updated.email)} was declined. No email was sent to them.</p>`,
          ),
        );
      }
      return json(res, 405, { error: "not-found" });
    }

    // Invite page, opened from the team's "sign-in attempt" email.
    if (path === "/api/otp/invite") {
      const body = req.method === "POST" ? await readBody(req) : {};
      const token = req.method === "GET" ? url.searchParams.get("token") : body["token"];
      const email = readInviteToken(secret, token, now());
      if (!email) return html(res, 404, linkInvalid());
      if (req.method === "GET")
        return html(
          res,
          200,
          invitePage(email, String(token), accounts.get(email)?.status ?? null),
        );
      if (req.method !== "POST") return json(res, 405, { error: "not-found" });
      const result = invite(accounts, { email, name: body["name"], org: body["org"] }, now());
      if (!result.ok)
        return html(
          res,
          200,
          invitePage(email, String(token), result.error === "revoked" ? "revoked" : "approved"),
        );
      try {
        await send(email, invitationEmail(result.account, appUrl));
      } catch (e) {
        console.error("[mail] invitation failed:", (e as Error).message);
        return html(
          res,
          200,
          page(
            "Invited, but the email failed",
            `<p>${esc(email)} can sign in now, but the invitation email could not be sent. Let them know directly.</p>`,
          ),
        );
      }
      return html(
        res,
        200,
        page(
          "Invitation sent",
          `<p>${esc(email)} can now sign in. An invitation has been emailed to them.</p>`,
        ),
      );
    }

    if (
      req.method !== "POST" ||
      !["/api/otp/register", "/api/otp/send", "/api/otp/verify", "/api/otp/contact"].includes(path)
    )
      return json(res, 404, { error: "not-found" });

    const body = await readBody(req);
    const email = normalizeEmail(body["email"]);
    if (!isEmail(email)) return json(res, 400, { error: "bad-email" });

    if (path === "/api/otp/register") {
      if (!ipAllowed(clientIp(req))) return json(res, 429, { error: "too-many" });
      const result = register(accounts, { email, name: body["name"], org: body["org"] }, now());
      if (!result.ok)
        return json(res, result.error.startsWith("bad-") ? 400 : 409, { error: result.error });
      try {
        await send(
          teamEmail,
          requestEmail(result.account, reviewUrl(reviewToken(secret, result.account, now()))),
        );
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
    recordSignIn(accounts, email, now());
    return signedIn(res, "email", email, {
      name: account.name,
      email: account.email,
      org: account.org,
    });
  }

  /** Forgets old codes, failures, rate-limit entries and sessions. Run every minute or so. */
  function sweep() {
    codes.sweep();
    links.sweep();
    sessions.purge();
    const t = now();
    for (const [ip, hits] of ipHits) {
      const recent = hits.filter((x) => t - x < 60 * 60_000);
      if (recent.length) ipHits.set(ip, recent);
      else ipHits.delete(ip);
    }
    for (const [key, at] of attemptNotified)
      if (t - at >= ATTEMPT_QUIET_MS) attemptNotified.delete(key);
  }

  return {
    sweep,
    /** Never throws: an unexpected error answers 500 and is logged. */
    async handle(req: IncomingMessage, res: ServerResponse) {
      try {
        await handle(req, res);
      } catch (e) {
        console.error("[aria] request failed:", e);
        if (!res.headersSent) json(res, 500, { error: "unavailable" });
        else res.end();
      }
    },
  };
}
