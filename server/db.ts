/**
 * Account storage: one SQLite file, built into bun (no separate database to install or run).
 * Path: OTP_DB_PATH, default data/aria.db (git-ignored). The service creates it on first start.
 * On the sandbox server it is /var/lib/aria-otp/aria.db (see deploy/aria-otp.service).
 */
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import type { Account, AccountRepo } from "./accounts";
import type { Link, LinkRepo } from "./links";
import type { Session, SessionRepo } from "./sessions";

// One connection per file, shared by the account and link stores.
const opened = new Map<string, Database>();
function open(path: string): Database {
  let db = opened.get(path);
  if (!db) {
    mkdirSync(dirname(path), { recursive: true });
    db = new Database(path, { create: true });
    db.exec("PRAGMA journal_mode = WAL;");
    opened.set(path, db);
  }
  return db;
}

type Row = {
  email: string;
  name: string;
  org: string;
  status: Account["status"];
  requested_at: number;
  decided_at: number | null;
  last_sign_in_at: number | null;
};
const toAccount = (r: Row): Account => ({
  email: r.email,
  name: r.name,
  org: r.org,
  status: r.status,
  requestedAt: r.requested_at,
  decidedAt: r.decided_at,
  lastSignInAt: r.last_sign_in_at,
});

export function sqliteRepo(path: string): AccountRepo {
  const db = open(path);
  db.exec(`CREATE TABLE IF NOT EXISTS accounts (
    email           TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    org             TEXT NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('pending','approved','declined','revoked')),
    requested_at    INTEGER NOT NULL,
    decided_at      INTEGER,
    last_sign_in_at INTEGER
  )`);
  const get = db.query<Row, [string]>("SELECT * FROM accounts WHERE email = ?");
  const all = db.query<Row, []>("SELECT * FROM accounts ORDER BY requested_at DESC");
  const del = db.query<Row, [string]>("DELETE FROM accounts WHERE email = ?");
  const upsert = db.query(`INSERT INTO accounts (email, name, org, status, requested_at, decided_at, last_sign_in_at)
    VALUES ($email, $name, $org, $status, $requestedAt, $decidedAt, $lastSignInAt)
    ON CONFLICT(email) DO UPDATE SET name = excluded.name, org = excluded.org, status = excluded.status,
      requested_at = excluded.requested_at, decided_at = excluded.decided_at, last_sign_in_at = excluded.last_sign_in_at`);
  return {
    get: (email) => {
      const r = get.get(email);
      return r ? toAccount(r) : null;
    },
    save: (a) =>
      void upsert.run({
        $email: a.email,
        $name: a.name,
        $org: a.org,
        $status: a.status,
        $requestedAt: a.requestedAt,
        $decidedAt: a.decidedAt,
        $lastSignInAt: a.lastSignInAt,
      }),
    list: () => all.all().map(toAccount),
    remove: (email) => del.run(email).changes > 0,
  };
}

type LinkRow = { slug: string; name: string; sealed: string; enabled: number; created_at: number };
const toLink = (r: LinkRow): Link => ({
  slug: r.slug,
  name: r.name,
  sealed: r.sealed,
  enabled: r.enabled === 1,
  createdAt: r.created_at,
});

/** Partner sign-in links (/sridhar, /chad...) and when each was used. No customer details are kept. */
export function sqliteLinkRepo(path: string): LinkRepo {
  const db = open(path);
  db.exec(`CREATE TABLE IF NOT EXISTS links (
    slug       TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    sealed     TEXT NOT NULL,
    enabled    INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS link_sign_ins (
    slug TEXT NOT NULL,
    at   INTEGER NOT NULL
  )`);
  const get = db.query<LinkRow, [string]>("SELECT * FROM links WHERE slug = ?");
  const all = db.query<LinkRow, []>("SELECT * FROM links ORDER BY slug");
  const del = db.query("DELETE FROM links WHERE slug = ?");
  const upsert = db.query(`INSERT INTO links (slug, name, sealed, enabled, created_at)
    VALUES ($slug, $name, $sealed, $enabled, $createdAt)
    ON CONFLICT(slug) DO UPDATE SET name = excluded.name, sealed = excluded.sealed,
      enabled = excluded.enabled, created_at = excluded.created_at`);
  const log = db.query("INSERT INTO link_sign_ins (slug, at) VALUES (?, ?)");
  const stats = db.query<{ count: number; last: number | null }, [string]>(
    "SELECT COUNT(*) AS count, MAX(at) AS last FROM link_sign_ins WHERE slug = ?",
  );
  return {
    get: (slug) => {
      const r = get.get(slug);
      return r ? toLink(r) : null;
    },
    save: (l) =>
      void upsert.run({
        $slug: l.slug,
        $name: l.name,
        $sealed: l.sealed,
        $enabled: l.enabled ? 1 : 0,
        $createdAt: l.createdAt,
      }),
    list: () => all.all().map(toLink),
    remove: (slug) => {
      db.query("DELETE FROM link_sign_ins WHERE slug = ?").run(slug);
      return del.run(slug).changes > 0;
    },
    logSignIn: (slug, at) => void log.run(slug, at),
    signIns: (slug) => stats.get(slug) ?? { count: 0, last: null },
  };
}

type SessionRow = {
  id_hash: string;
  kind: Session["kind"];
  subject: string;
  name: string;
  email: string;
  org: string;
  created_at: number;
  expires_at: number;
  ended_at: number | null;
};
const toSession = (r: SessionRow): Session => ({
  idHash: r.id_hash,
  kind: r.kind,
  subject: r.subject,
  name: r.name,
  email: r.email,
  org: r.org,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  endedAt: r.ended_at,
});

/** Sign-in sessions (server/sessions.ts). Holds a hash of each cookie token, never the token. */
export function sqliteSessionRepo(path: string): SessionRepo {
  const db = open(path);
  db.exec(`CREATE TABLE IF NOT EXISTS sessions (
    id_hash    TEXT PRIMARY KEY,
    kind       TEXT NOT NULL CHECK (kind IN ('link','email')),
    subject    TEXT NOT NULL,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL,
    org        TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    ended_at   INTEGER
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS sessions_subject ON sessions (kind, subject)");
  const insert = db.query(`INSERT INTO sessions (id_hash, kind, subject, name, email, org, created_at, expires_at, ended_at)
    VALUES ($idHash, $kind, $subject, $name, $email, $org, $createdAt, $expiresAt, NULL)`);
  const get = db.query<SessionRow, [string]>("SELECT * FROM sessions WHERE id_hash = ?");
  const end = db.query("UPDATE sessions SET ended_at = ? WHERE id_hash = ? AND ended_at IS NULL");
  const endFor = db.query(
    "UPDATE sessions SET ended_at = ? WHERE kind = ? AND subject = ? AND ended_at IS NULL AND expires_at > ?",
  );
  const purge = db.query("DELETE FROM sessions WHERE COALESCE(ended_at, expires_at) < ?");
  return {
    create: (s) =>
      void insert.run({
        $idHash: s.idHash,
        $kind: s.kind,
        $subject: s.subject,
        $name: s.name,
        $email: s.email,
        $org: s.org,
        $createdAt: s.createdAt,
        $expiresAt: s.expiresAt,
      }),
    get: (id) => {
      const r = get.get(id);
      return r ? toSession(r) : null;
    },
    end: (id, at) => void end.run(at, id),
    endFor: (kind, subject, at) => endFor.run(at, kind, subject, at).changes,
    purge: (before) => void purge.run(before),
  };
}
