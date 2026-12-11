/**
 * Access requests and email sign-in codes, handled by the Aria access service (server/otp-server.ts),
 * reached at /api/otp on the same site (nginx on the sandbox, the Vite proxy locally).
 *
 * The site has no backend for data yet: this confirms who is at the keyboard before the UI
 * opens, it does not protect data.
 */
import type { AccountUser } from "./app-state";
import { endsAt } from "./session-api";

/** `code` is the service's error key (e.g. "not-registered"), so screens can offer the right next step. */
export class OtpError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  "bad-email": "Enter a valid work email.",
  "bad-name": "Enter your full name.",
  "bad-org": "Enter your organization.",
  "already-pending": "We already have your request. We'll email you as soon as it's reviewed.",
  "already-approved": "You already have access. Sign in instead.",
  "not-registered": "This is an invite-only sandbox.",
  pending: "Your request is still being reviewed. We'll email you an invitation once it's approved.",
  declined: "Your request for access wasn't approved. Contact the Aria team if you think this is a mistake.",
  revoked: "Access for this email has been turned off. Contact the Aria team.",
  "too-soon": "A code was just sent. Wait a moment before asking for another.",
  "too-many": "Too many attempts. Wait a while and try again.",
  invalid: "That code isn't right. Check the email and try again.",
  expired: "That code has expired. Send a new one.",
  unavailable: "We couldn't send the email. Try again in a moment.",
  network: "Can't reach Aria. Check your connection and try again.",
};
const fail = (key: string) => new OtpError(MESSAGES[key] ?? "Something went wrong. Try again.", key);

/** "vishal@kairos.example" → "v•••••@kairos.example". */
export const maskEmail = (email: string) => {
  const [user = "", domain = ""] = email.split("@");
  return `${user.slice(0, 1)}${"•".repeat(Math.max(1, user.length - 1))}@${domain}`;
};

async function call(path: "register" | "send" | "verify" | "contact", body: Record<string, string>) {
  let res: Response;
  try {
    res = await fetch(`/api/otp/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw fail("network");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; user?: AccountUser; expiresIn?: number };
  if (res.ok) return data;
  throw fail(data.error ?? (res.status === 429 ? "too-many" : res.status >= 500 ? "network" : "unavailable"));
}

/** Saves an access request; the Aria team is emailed to review it. */
export const requestAccess = async (r: AccountUser) => void (await call("register", r));

/** Asks the Aria team to invite `email` (for people who aren't registered). */
export const contactAria = async (email: string) => void (await call("contact", { email }));

/** Emails a 6-digit code to `email` (approved accounts only). */
export const sendCode = async (email: string) => void (await call("send", { email }));

/** Checks `code`; the server starts the session. Resolves with the account and when the session ends. */
export async function verifyCode(email: string, code: string): Promise<{ user: AccountUser; endsAt: number }> {
  const data = await call("verify", { email, code });
  if (!data.user || typeof data.expiresIn !== "number") throw fail("unavailable");
  return { user: data.user, endsAt: endsAt(data.expiresIn) };
}
