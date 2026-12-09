/**
 * Manage Aria accounts from the command line (same database as the access service).
 *
 *   bun run accounts list
 *   bun run accounts add <email> "<name>" "<organization>"   approved straight away, no email sent
 *   bun run accounts approve <email>                         also emails the invitation
 *   bun run accounts decline <email>
 *   bun run accounts revoke <email>                          an approved person loses access
 *   bun run accounts remove <email>                          deletes the account; the email counts as new again
 *
 * On the sandbox server: sudo aria-accounts list   (see deploy/aria-accounts.sh)
 */
import nodemailer from "nodemailer";

import { decide, register } from "./accounts";
import { sqliteRepo } from "./db";
import { invitationEmail } from "./emails";
import { isEmail, normalizeEmail } from "./otp-core";

const env = process.env;
const repo = sqliteRepo(env["OTP_DB_PATH"] ?? "data/aria.db");
const [cmd = "list", rawEmail = "", name = "", org = ""] = process.argv.slice(2);
const email = normalizeEmail(rawEmail);
const when = (t: number | null) => (t ? new Date(t).toISOString().replace("T", " ").slice(0, 16) : "-");

function need(ok: boolean, msg: string): asserts ok {
  if (!ok) {
    console.error(msg);
    process.exit(1);
  }
}

if (cmd === "list") {
  const rows = repo.list();
  if (!rows.length) console.log("No accounts yet.");
  for (const a of rows)
    console.log(`${a.status.padEnd(9)} ${a.email.padEnd(36)} ${a.name} · ${a.org} · requested ${when(a.requestedAt)} · last sign-in ${when(a.lastSignInAt)}`);
} else if (cmd === "add") {
  need(isEmail(email), "Usage: add <email> \"<name>\" \"<organization>\"");
  const r = register(repo, { email, name, org }, Date.now());
  need(r.ok, `Not added: ${r.ok ? "" : r.error}`);
  decide(repo, email, "approved", Date.now());
  console.log(`Added and approved ${email}. No email sent.`);
} else if (cmd === "approve" || cmd === "decline" || cmd === "revoke") {
  need(isEmail(email), `Usage: ${cmd} <email>`);
  const status = cmd === "approve" ? "approved" : cmd === "decline" ? "declined" : "revoked";
  const updated = decide(repo, email, status, Date.now());
  need(!!updated, `Nothing changed: ${email} is ${repo.get(email)?.status ?? "not registered"}.`);
  console.log(`${email} is now ${updated.status}.`);
  if (updated.status === "approved") {
    const mail = invitationEmail(updated, (env["APP_URL"] ?? "http://localhost:8080").replace(/\/$/, ""));
    if (!env["SMTP_HOST"]) console.log(`(no SMTP) invitation not sent:\n${mail.text}`);
    else {
      const port = Number(env["SMTP_PORT"] ?? 587);
      await nodemailer
        .createTransport({ host: env["SMTP_HOST"], port, secure: port === 465, auth: { user: env["SMTP_USER"] ?? "", pass: env["SMTP_PASS"] ?? "" } })
        .sendMail({ from: env["OTP_FROM"] ?? "Aria <getstarted@ariax.ai>", to: updated.email, ...mail });
      console.log("Invitation emailed.");
    }
  }
} else if (cmd === "remove") {
  need(isEmail(email), "Usage: remove <email>");
  need(repo.remove(email), `Nothing to remove: ${email} is not registered.`);
  console.log(`Removed ${email}. They can request access again.`);
} else {
  console.error("Commands: list | add <email> <name> <org> | approve <email> | decline <email> | revoke <email> | remove <email>");
  process.exit(1);
}
