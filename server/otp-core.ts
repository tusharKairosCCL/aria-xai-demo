/**
 * Email sign-in codes: issue, check, rate limits. Kept in memory: the sandbox runs one
 * server, and a restart only means people request a new code.
 *
 * Codes are stored as an HMAC (keyed by OTP_SECRET), never in plain text.
 */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const CODE_TTL_MS = 10 * 60_000;
export const RESEND_AFTER_MS = 30_000;
export const MAX_ATTEMPTS = 5;
export const MAX_SENDS_PER_HOUR = 5;
const HOUR = 60 * 60_000;

export type IssueResult =
  | { ok: true; code: string }
  | { ok: false; error: "too-soon" | "too-many"; retryAfter: number };
export type CheckResult = "ok" | "invalid" | "expired" | "too-many";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const normalizeEmail = (email: unknown) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";
export const isEmail = (email: string) => email.length <= 254 && EMAIL_RE.test(email);

type Entry = { hash: Buffer; expires: number; attempts: number };

export function createOtpStore(secret: string, now: () => number = Date.now) {
  const codes = new Map<string, Entry>();
  const sends = new Map<string, number[]>();
  const digest = (email: string, code: string) =>
    createHmac("sha256", secret).update(`${email}\n${code}`).digest();

  return {
    /** Creates a new 6-digit code for `email`, replacing any earlier one. */
    issue(email: string): IssueResult {
      const t = now();
      const recent = (sends.get(email) ?? []).filter((s) => t - s < HOUR);
      const last = recent.at(-1);
      if (last !== undefined && t - last < RESEND_AFTER_MS)
        return { ok: false, error: "too-soon", retryAfter: Math.ceil((RESEND_AFTER_MS - (t - last)) / 1000) };
      if (recent.length >= MAX_SENDS_PER_HOUR)
        return { ok: false, error: "too-many", retryAfter: Math.ceil((HOUR - (t - recent[0]!)) / 1000) };
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      codes.set(email, { hash: digest(email, code), expires: t + CODE_TTL_MS, attempts: 0 });
      sends.set(email, [...recent, t]);
      return { ok: true, code };
    },

    /** Drops the code for `email`, e.g. when the email could not be sent. */
    cancel(email: string) {
      codes.delete(email);
    },

    /** Checks `code`; a code works once, and only MAX_ATTEMPTS guesses are allowed. */
    check(email: string, code: unknown): CheckResult {
      const entry = codes.get(email);
      if (!entry) return "expired";
      if (now() > entry.expires) {
        codes.delete(email);
        return "expired";
      }
      if (entry.attempts >= MAX_ATTEMPTS) {
        codes.delete(email);
        return "too-many";
      }
      entry.attempts += 1;
      if (typeof code !== "string" || !/^\d{6}$/.test(code)) return "invalid";
      if (!timingSafeEqual(entry.hash, digest(email, code))) return "invalid";
      codes.delete(email);
      return "ok";
    },

    /** Forgets expired codes and old send times. */
    sweep() {
      const t = now();
      for (const [email, e] of codes) if (t > e.expires) codes.delete(email);
      for (const [email, s] of sends) {
        const recent = s.filter((x) => t - x < HOUR);
        if (recent.length) sends.set(email, recent);
        else sends.delete(email);
      }
    },
  };
}
