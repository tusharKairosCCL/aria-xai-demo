/**
 * Account storage: one SQLite file, built into bun (no separate database to install or run).
 * Path: OTP_DB_PATH, default data/aria.db (git-ignored). The service creates it on first start.
 * On the sandbox server it is /var/lib/aria-otp/aria.db (see deploy/aria-otp.service).
 */
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import type { Account, AccountRepo } from "./accounts";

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
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true });
  db.exec("PRAGMA journal_mode = WAL;");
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
