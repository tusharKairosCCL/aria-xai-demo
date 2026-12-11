/**
 * A sign-in lasts SESSION_MS (30 minutes) from the moment the code is confirmed, whether or not
 * the person is active. The access service holds the session and enforces the limit
 * (server/sessions.ts); the screen shows a warning WARN_BEFORE_MS before the end, then signs out.
 */
export const SESSION_MS = 30 * 60_000;
export const WARN_BEFORE_MS = 2 * 60_000;

export type SessionState = "active" | "warn" | "expired";

export function sessionState(signedInAt: number, now: number): SessionState {
  const age = now - signedInAt;
  if (!Number.isFinite(age) || age < 0 || age >= SESSION_MS) return "expired";
  if (age >= SESSION_MS - WARN_BEFORE_MS) return "warn";
  return "active";
}
