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
 * Sign-in links (sandbox.ariax.ai/<slug>: kairos, sridhar, chad; the owner reads codes from an authenticator app).
 * Need OTP_SECRET, the same value as the access service:
 *   bun run accounts link list
 *   bun run accounts link add <slug> "<owner name>"           prints a QR code for the owner to scan
 *   bun run accounts link import <slug> "<owner name>"        reads an existing setup key from stdin, so a QR
 *                                                             code already scanned keeps working (e.g. on the server)
 *   add/rotate/import take --png <file> to also save the QR code as an image (keep it private, delete after use)
 *   bun run accounts link rotate <slug>                       new secret and QR code (lost phone); old codes stop
 *   bun run accounts link disable <slug> | enable <slug>
 *   bun run accounts link remove <slug>
 *   bun run accounts link code <slug>                         current code, for testing or as a fallback
 *
 * On the sandbox server: sudo aria-accounts list   (see deploy/aria-accounts.sh)
 */

import QRCode from "qrcode";

import { writeFileSync } from "node:fs";

import { decide, register } from "./accounts";
import { sqliteLinkRepo, sqliteRepo, sqliteSessionRepo } from "./db";
import { invitationEmail } from "./emails";
import { createMailer, smtpFromEnv } from "./mailer";
import { isEmail, normalizeEmail } from "./otp-core";
import { isLinkSlug, normalizeSlug, type Link } from "./links";
import { base32Decode, codeAt, newSecret, otpauthUrl, seal, sealingKey, stepAt, unseal } from "./totp";

const env = process.env;
const repo = sqliteRepo(env["OTP_DB_PATH"] ?? "data/aria.db");
const sessions = sqliteSessionRepo(env["OTP_DB_PATH"] ?? "data/aria.db");
/** Ends open sessions at once (the access service reads the same database). */
const endSessions = (kind: "link" | "email", subject: string) => {
  const n = sessions.endFor(kind, subject, Date.now());
  if (n) console.log(`Ended ${n} open session${n === 1 ? "" : "s"}.`);
};
const [cmd = "list", rawEmail = "", name = "", org = ""] = process.argv.slice(2);
const email = normalizeEmail(rawEmail);
const when = (t: number | null) => (t ? new Date(t).toISOString().replace("T", " ").slice(0, 16) : "-");

function need(ok: boolean, msg: string): asserts ok {
  if (!ok) {
    console.error(msg);
    process.exit(1);
  }
}

async function linkCommand(sub: string, slug: string, owner: string, png: string | null) {
  const links = sqliteLinkRepo(env["OTP_DB_PATH"] ?? "data/aria.db");
  const otpSecret = (env["OTP_SECRET"] ?? "").trim();
  const appUrl = (env["APP_URL"] ?? "http://localhost:8080").replace(/\/$/, "");
  if (sub === "list") {
    const rows = links.list();
    if (!rows.length) console.log("No partner links yet.");
    for (const l of rows) {
      const s = links.signIns(l.slug);
      console.log(`${(l.enabled ? "on" : "off").padEnd(4)} ${`${appUrl}/${l.slug}`.padEnd(40)} codes from ${l.name} · ${s.count} sign-ins · last ${when(s.last)}`);
    }
    return;
  }
  need(!!otpSecret, "Set OTP_SECRET first (the same value the access service uses), e.g. in .env.local.");
  const key = sealingKey(otpSecret);
  need(isLinkSlug(slug), `Usage: link ${sub} <slug>  (lowercase letters, digits and -, not control-centre/agents)`);
  const existing = links.get(slug);

  const enrol = async (link: Link, secret: Buffer) => {
    links.save(link);
    const url = otpauthUrl("Aria sandbox", `/${link.slug}`, secret);
    console.log(`\nLink: ${appUrl}/${link.slug}  (codes from ${link.name})\n`);
    console.log(`${link.name}: scan this with an authenticator app (Google Authenticator, Microsoft Authenticator...):\n`);
    console.log(await QRCode.toString(url, { type: "terminal", small: true }));
    if (png) {
      writeFileSync(png, await QRCode.toBuffer(url, { width: 360, margin: 2 }));
      console.log(`QR code also saved to ${png}`);
    }
    console.log(`Or type this setup key: ${url.match(/secret=([A-Z2-7]+)/)![1]}  (time-based, 6 digits)`);
    console.log("\nShare the QR code or key with them privately; it is not shown again. Then ask them to read you a code");
    console.log(`and check it with: link code ${link.slug}`);
  };

  if (sub === "add") {
    need(!existing, `/${slug} already exists. Use: link rotate ${slug}`);
    need(owner.trim().length >= 2, 'Usage: link add <slug> "<owner name>"');
    const secret = newSecret();
    await enrol({ slug, name: owner.trim(), sealed: seal(key, secret), enabled: true, createdAt: Date.now() }, secret);
  } else if (sub === "import") {
    need(!existing, `/${slug} already exists. Remove it first: link remove ${slug}`);
    need(owner.trim().length >= 2, 'Usage: echo <setup key> | link import <slug> "<owner name>"');
    let secret: Buffer | null = null;
    try {
      let input = "";
      for await (const chunk of process.stdin) input += String(chunk);
      secret = base32Decode(input.trim());
    } catch {
      secret = null;
    }
    need(!!secret && secret.length >= 16, "Pass the setup key (letters A-Z and 2-7) on stdin.");
    await enrol({ slug, name: owner.trim(), sealed: seal(key, secret), enabled: true, createdAt: Date.now() }, secret);
  } else if (sub === "rotate") {
    need(!!existing, `No link /${slug}.`);
    const secret = newSecret();
    await enrol({ ...existing, sealed: seal(key, secret), createdAt: Date.now() }, secret);
    endSessions("link", slug);
  } else if (sub === "disable" || sub === "enable") {
    need(!!existing, `No link /${slug}.`);
    links.save({ ...existing, enabled: sub === "enable" });
    if (sub === "disable") endSessions("link", slug);
    console.log(`/${slug} is now ${sub === "enable" ? "on" : "off"}.`);
  } else if (sub === "remove") {
    need(links.remove(slug), `No link /${slug}.`);
    endSessions("link", slug);
    console.log(`Removed /${slug}.`);
  } else if (sub === "code") {
    need(!!existing, `No link /${slug}.`);
    const secret = unseal(key, existing.sealed);
    need(!!secret, `Can't open the secret for /${slug}: OTP_SECRET is not the one it was made with. Run: link rotate ${slug}`);
    const left = 30 - (Math.floor(Date.now() / 1000) % 30);
    console.log(`${codeAt(secret, stepAt(Date.now()))}  (changes in ${left}s)`);
  } else {
    console.error('Link commands: list | add <slug> "<owner>" | import <slug> "<owner>" (key on stdin) | rotate <slug> | disable <slug> | enable <slug> | remove <slug> | code <slug>');
    process.exit(1);
  }
}

if (cmd === "link") {
  const args = process.argv.slice(3);
  const at = args.indexOf("--png");
  const png = at >= 0 ? (args.splice(at, 2)[1] ?? null) : null;
  const [sub = "list", slug = "", owner = ""] = args;
  await linkCommand(sub, normalizeSlug(slug), owner, png);
} else if (cmd === "list") {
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
  if (updated.status !== "approved") endSessions("email", email);
  if (updated.status === "approved") {
    const mail = invitationEmail(updated, (env["APP_URL"] ?? "http://localhost:8080").replace(/\/$/, ""));
    const smtp = smtpFromEnv(env);
    if (!smtp) console.log(`(no SMTP) invitation not sent:\n${mail.text}`);
    else {
      await createMailer(smtp)(updated.email, mail);
      console.log("Invitation emailed.");
    }
  }
} else if (cmd === "remove") {
  need(isEmail(email), "Usage: remove <email>");
  need(repo.remove(email), `Nothing to remove: ${email} is not registered.`);
  endSessions("email", email);
  console.log(`Removed ${email}. They can request access again.`);
} else {
  console.error("Commands: list | add <email> <name> <org> | approve <email> | decline <email> | revoke <email> | remove <email> | link ...");
  process.exit(1);
}
