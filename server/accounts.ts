/**
 * Accounts: who has asked for access, who may sign in.
 *
 *   register → "pending" → the Aria team is emailed a review link
 *   approve  → "approved" → the person is emailed an invitation and can sign in with a code
 *   decline  → "declined" (they may ask again later)
 *   revoke   → "revoked" (an approved person loses access; only the admin script does this)
 *
 * Storage is behind AccountRepo: SQLite in the service (server/db.ts), a Map in tests.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export type Status = "pending" | "approved" | "declined" | "revoked";
export type Account = {
  email: string;
  name: string;
  org: string;
  status: Status;
  requestedAt: number;
  decidedAt: number | null;
  lastSignInAt: number | null;
};

export interface AccountRepo {
  get(email: string): Account | null;
  save(account: Account): void;
  list(): Account[];
  /** Deletes the account entirely, so the email counts as new again. */
  remove(email: string): boolean;
}

export function memoryRepo(): AccountRepo {
  const rows = new Map<string, Account>();
  return {
    get: (email) => {
      const a = rows.get(email);
      return a ? { ...a } : null;
    },
    save: (a) => void rows.set(a.email, { ...a }),
    list: () => [...rows.values()].map((a) => ({ ...a })),
    remove: (email) => rows.delete(email),
  };
}

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

export type RegisterInput = { email: string; name: unknown; org: unknown };
export type RegisterResult =
  | { ok: true; outcome: "requested"; account: Account }
  | { ok: false; error: "bad-name" | "bad-org" | "already-pending" | "already-approved" | "revoked" };

/** Records an access request. Only a new (or previously declined) request notifies the team. */
export function register(repo: AccountRepo, input: RegisterInput, now: number): RegisterResult {
  const name = clean(input.name, 120);
  const org = clean(input.org, 160);
  if (name.length < 2) return { ok: false, error: "bad-name" };
  if (org.length < 2) return { ok: false, error: "bad-org" };
  const existing = repo.get(input.email);
  if (existing?.status === "pending") return { ok: false, error: "already-pending" };
  if (existing?.status === "approved") return { ok: false, error: "already-approved" };
  if (existing?.status === "revoked") return { ok: false, error: "revoked" };
  const account: Account = {
    email: input.email,
    name,
    org,
    status: "pending",
    requestedAt: now,
    decidedAt: null,
    lastSignInAt: existing?.lastSignInAt ?? null,
  };
  repo.save(account);
  return { ok: true, outcome: "requested", account };
}

export type SignInCheck = "ok" | "not-registered" | "pending" | "declined" | "revoked";
export function canSignIn(account: Account | null): SignInCheck {
  if (!account) return "not-registered";
  return account.status === "approved" ? "ok" : account.status;
}

/** Approves or declines a pending (or declined) request. Returns the updated account, or null. */
export function decide(
  repo: AccountRepo,
  email: string,
  decision: "approved" | "declined" | "revoked",
  now: number,
): Account | null {
  const a = repo.get(email);
  if (!a) return null;
  if (decision === "revoked" ? a.status !== "approved" : a.status === "approved" || a.status === "revoked")
    return null;
  const updated = { ...a, status: decision, decidedAt: now };
  repo.save(updated);
  return updated;
}

export function recordSignIn(repo: AccountRepo, email: string, now: number) {
  const a = repo.get(email);
  if (a) repo.save({ ...a, lastSignInAt: now });
}

// Review links in the team's email: signed, tied to one request, valid for REVIEW_TTL_MS.
export const REVIEW_TTL_MS = 14 * 24 * 60 * 60_000;
const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();
type Purpose = "review" | "invite";
const sign = (secret: string, purpose: Purpose, payload: string) =>
  createHmac("sha256", secret).update(`${purpose}\n${payload}`).digest("base64url");
const makeToken = (secret: string, purpose: Purpose, payload: string) =>
  `${b64(payload)}.${sign(secret, purpose, payload)}`;
/** The signed payload's fields, or null if the token is not genuine for this purpose. */
function openToken(secret: string, purpose: Purpose, token: unknown): string[] | null {
  if (typeof token !== "string") return null;
  const [body = "", mac = ""] = token.split(".");
  let payload: string;
  try {
    payload = unb64(body);
  } catch {
    return null;
  }
  const expected = Buffer.from(sign(secret, purpose, payload));
  const given = Buffer.from(mac);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return payload.split("\n");
}

export function reviewToken(secret: string, account: Account, now: number) {
  return makeToken(secret, "review", `${account.email}\n${account.requestedAt}\n${now + REVIEW_TTL_MS}`);
}

/** The account a review link is for, if the link is genuine, unexpired and for the current request. */
export function readReviewToken(repo: AccountRepo, secret: string, token: unknown, now: number): Account | null {
  const [email = "", requestedAt = "", expires = ""] = openToken(secret, "review", token) ?? [];
  if (!email || now > Number(expires)) return null;
  const account = repo.get(email);
  return account && account.requestedAt === Number(requestedAt) ? account : null;
}

// Invite links: sent to the team when someone who isn't registered tries to sign in.
export function inviteToken(secret: string, email: string, now: number) {
  return makeToken(secret, "invite", `${email}\n${now + REVIEW_TTL_MS}`);
}

/** The email an invite link is for, if the link is genuine and unexpired. */
export function readInviteToken(secret: string, token: unknown, now: number): string | null {
  const [email = "", expires = ""] = openToken(secret, "invite", token) ?? [];
  return email && now <= Number(expires) ? email : null;
}

export type InviteResult = { ok: true; account: Account } | { ok: false; error: "already-approved" | "revoked" };

/** Lets someone in directly (no request needed): creates or updates the account as approved. */
export function invite(repo: AccountRepo, input: RegisterInput, now: number): InviteResult {
  const existing = repo.get(input.email);
  if (existing?.status === "approved") return { ok: false, error: "already-approved" };
  if (existing?.status === "revoked") return { ok: false, error: "revoked" };
  const account: Account = {
    email: input.email,
    name: clean(input.name, 120) || existing?.name || input.email.split("@")[0]!,
    org: clean(input.org, 160) || existing?.org || "",
    status: "approved",
    requestedAt: existing?.requestedAt ?? now,
    decidedAt: now,
    lastSignInAt: existing?.lastSignInAt ?? null,
  };
  repo.save(account);
  return { ok: true, account };
}
