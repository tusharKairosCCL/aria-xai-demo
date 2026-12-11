/**
 * The sign-in session lives on the access service (server/sessions.ts): the browser holds only an
 * HttpOnly cookie that scripts can't read or forge. These ask the service about it.
 */
import type { AccountUser } from "./app-state";

export type ServerSession = {
  user: AccountUser;
  /** When the 30-minute session ends, in this browser's clock (from the server's time left). */
  endsAt: number;
  /** The sign-in link it came through (e.g. "sridhar"), or null for an email sign-in. */
  link: string | null;
};
export type SessionAnswer =
  | { ok: true; session: ServerSession }
  | { ok: false; reason: "signed-out" | "expired" | "unreachable" };

export async function fetchSession(): Promise<SessionAnswer> {
  let res: Response;
  try {
    res = await fetch("/api/otp/session", { credentials: "same-origin", cache: "no-store" });
  } catch {
    return { ok: false, reason: "unreachable" };
  }
  const data = (await res.json().catch(() => ({}))) as {
    user?: AccountUser;
    expiresIn?: number;
    link?: string | null;
    error?: string;
  };
  if (res.ok && data.user && typeof data.expiresIn === "number")
    return {
      ok: true,
      session: { user: data.user, endsAt: endsAt(data.expiresIn), link: data.link ?? null },
    };
  if (res.status === 401)
    return { ok: false, reason: data.error === "expired" ? "expired" : "signed-out" };
  return { ok: false, reason: "unreachable" };
}

/** Ends the session on the server. Never throws: the screen signs out either way. */
export async function endSession(): Promise<void> {
  try {
    await fetch("/api/otp/signout", { method: "POST", credentials: "same-origin" });
  } catch {
    /* offline: the session still ends on the server after 30 minutes */
  }
}

/**
 * The session's end in this browser's clock, from the server's "time left", so a computer
 * clock that is off doesn't shorten or stretch the session.
 */
export const endsAt = (expiresIn: number, localNow = Date.now()) =>
  localNow + Math.max(0, expiresIn);
