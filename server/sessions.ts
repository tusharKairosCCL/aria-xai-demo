/**
 * Server-side sign-in sessions. A correct code (from a link owner's authenticator app, or an
 * emailed one) starts a session that lasts SESSION_MS (30 minutes) from sign-in, however active
 * the person is. The browser holds only a random token in an HttpOnly cookie; the database holds
 * a SHA-256 of it, so a copy of the database cannot be used to sign in.
 *
 * Sessions end early on sign-out, or when their link is switched off, rotated or removed.
 */
import { createHash, randomBytes } from "node:crypto";

export const SESSION_MS = 30 * 60_000;
export const COOKIE = "aria_session";
/** The cookie is only sent to the access service, never to the static site. */
export const COOKIE_PATH = "/api/otp";

export type SessionKind = "link" | "email";
export type Session = {
  idHash: string;
  kind: SessionKind;
  /** The link's slug ("sridhar") or the account's email. */
  subject: string;
  name: string;
  email: string;
  org: string;
  createdAt: number;
  expiresAt: number;
  endedAt: number | null;
};

export interface SessionRepo {
  create(session: Session): void;
  get(idHash: string): Session | null;
  end(idHash: string, at: number): void;
  /** Ends every open session of a link or account; returns how many. */
  endFor(kind: SessionKind, subject: string, at: number): number;
  /** Deletes sessions that expired or ended before `before`. */
  purge(before: number): void;
}

export function memorySessionRepo(): SessionRepo {
  const rows = new Map<string, Session>();
  return {
    create: (s) => void rows.set(s.idHash, { ...s }),
    get: (id) => {
      const s = rows.get(id);
      return s ? { ...s } : null;
    },
    end: (id, at) => {
      const s = rows.get(id);
      if (s && s.endedAt === null) s.endedAt = at;
    },
    endFor: (kind, subject, at) => {
      let n = 0;
      for (const s of rows.values())
        if (s.kind === kind && s.subject === subject && s.endedAt === null && s.expiresAt > at) {
          s.endedAt = at;
          n++;
        }
      return n;
    },
    purge: (before) => {
      for (const [id, s] of rows) if ((s.endedAt ?? s.expiresAt) < before) rows.delete(id);
    },
  };
}

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type SessionUser = { name: string; email: string; org: string };
export type CheckResult =
  { ok: true; session: Session } | { ok: false; error: "signed-out" | "expired" };

export function createSessions(repo: SessionRepo, now: () => number = Date.now) {
  return {
    /** Starts a session; the token goes in the cookie and is not stored. */
    start(kind: SessionKind, subject: string, user: SessionUser) {
      const token = randomBytes(32).toString("base64url");
      const t = now();
      const expiresAt = t + SESSION_MS;
      repo.create({
        idHash: hash(token),
        kind,
        subject,
        ...user,
        createdAt: t,
        expiresAt,
        endedAt: null,
      });
      return { token, expiresAt };
    },

    check(token: string | null): CheckResult {
      const s = token ? repo.get(hash(token)) : null;
      if (!s || s.endedAt !== null) return { ok: false, error: "signed-out" };
      if (now() >= s.expiresAt) return { ok: false, error: "expired" };
      return { ok: true, session: s };
    },

    end(token: string | null) {
      if (token) repo.end(hash(token), now());
    },

    endFor: (kind: SessionKind, subject: string) => repo.endFor(kind, subject, now()),

    /** Forgets sessions more than a day past their end. */
    purge: () => repo.purge(now() - 24 * 60 * 60_000),
  };
}

export function sessionCookie(token: string, expiresAt: number, now: number, secure: boolean) {
  const maxAge = Math.max(0, Math.floor((expiresAt - now) / 1000));
  return `${COOKIE}=${token}; Path=${COOKIE_PATH}; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
}

export const clearedCookie = (secure: boolean) =>
  `${COOKIE}=; Path=${COOKIE_PATH}; Max-Age=0; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;

export function readCookie(header: string | undefined): string | null {
  for (const part of (header ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) {
      const value = v.join("=");
      return /^[A-Za-z0-9_-]{20,100}$/.test(value) ? value : null;
    }
  }
  return null;
}
