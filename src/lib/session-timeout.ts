/**
 * A sign-in lasts SESSION_MS (30 minutes) from the moment the code is confirmed, whether or not
 * the person is active. A warning shows WARN_BEFORE_MS before the end; then they sign in again.
 */
export const SESSION_MS = 30 * 60_000;
export const WARN_BEFORE_MS = 2 * 60_000;

/** When this tab's sign-in started, so a reload after the limit does not reopen the app. */
export const SIGNED_IN_AT_KEY = "aria-sandbox-signed-in-at";

export type SessionState = "active" | "warn" | "expired";

export function sessionState(signedInAt: number, now: number): SessionState {
  const age = now - signedInAt;
  if (!Number.isFinite(age) || age < 0 || age >= SESSION_MS) return "expired";
  if (age >= SESSION_MS - WARN_BEFORE_MS) return "warn";
  return "active";
}
