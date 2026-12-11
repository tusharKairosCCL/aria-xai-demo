/**
 * Sign-in links: sandbox.ariax.ai/kairos (where / goes), /sridhar and /chad. Each link's owner
 * shares it and reads the customer a code from their authenticator app (server/links.ts).
 *
 * The link someone came in through is remembered for this tab, so when the 30-minute session
 * ends they are asked for the same kind of code again.
 */
import type { AccountUser } from "./app-state";
import { OtpError } from "./email-otp";
import { endsAt } from "./session-api";

export const KAIROS = "kairos";
const ENTRY_KEY = "aria-sandbox-entry-link";

export function rememberEntry(slug: string) {
  try {
    sessionStorage.setItem(ENTRY_KEY, slug);
  } catch {
    // Storage blocked: the link is still used for this page.
  }
}
export function rememberedEntry(): string {
  try {
    return sessionStorage.getItem(ENTRY_KEY) || KAIROS;
  } catch {
    return KAIROS;
  }
}

const messages = (owner: string): Record<string, string> => ({
  "not-found": "This link isn't valid. Check the address with the person who sent it.",
  invalid: `That code isn't right, or it has changed. Ask ${owner} for the current code.`,
  used: `That code has just been used. Ask ${owner} for the next one (it changes every 30 seconds).`,
  "too-many": "Too many wrong codes. Wait a few minutes and try again.",
  unavailable:
    "Sign-in through this link isn't working right now. Let the person who sent it know.",
  network: "Can't reach Aria. Check your connection and try again.",
});
const fail = (key: string, owner = "the person who sent the link") =>
  new OtpError(messages(owner)[key] ?? "Something went wrong. Try again.", key);

/** Who gives out codes for `slug`; throws OtpError("not-found") for an unknown or switched-off link. */
export async function linkOwner(slug: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`/api/otp/link/${encodeURIComponent(slug)}`, {
      headers: { Accept: "application/json" },
    });
  } catch {
    throw fail("network");
  }
  const data = (await res.json().catch(() => ({}))) as { name?: string; error?: string };
  if (res.ok && data.name) return data.name;
  throw fail(
    res.status === 404
      ? "not-found"
      : res.status >= 500
        ? "network"
        : (data.error ?? "unavailable"),
  );
}

const waitText = (seconds: number) => {
  const m = Math.ceil(seconds / 60);
  return m <= 1 ? "a minute" : `${m} minutes`;
};

/** Checks a code from the link owner's authenticator app; the server starts the session. */
export async function verifyLinkCode(
  slug: string,
  code: string,
  owner: string,
): Promise<{ user: AccountUser; endsAt: number }> {
  let res: Response;
  try {
    res = await fetch(`/api/otp/link/${encodeURIComponent(slug)}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
  } catch {
    throw fail("network", owner);
  }
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    user?: AccountUser;
    expiresIn?: number;
    retryAfter?: number;
  };
  if (res.ok && data.user && typeof data.expiresIn === "number")
    return { user: data.user, endsAt: endsAt(data.expiresIn) };
  if (data.error === "too-many" && data.retryAfter)
    throw new OtpError(
      `Too many wrong codes. Try again in ${waitText(data.retryAfter)}.`,
      "too-many",
    );
  throw fail(data.error ?? (res.status === 429 ? "too-many" : "network"), owner);
}
