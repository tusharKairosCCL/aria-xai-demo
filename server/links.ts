/**
 * Sign-in links: sandbox.ariax.ai/<slug>, i.e. /kairos (the default), /sridhar and /chad.
 *
 * The link's owner shares it with a customer and reads them the current 6-digit code from their
 * authenticator app. The code opens a 30-minute session.
 *
 * Rules: a code works once per link (a second customer waits for the next code); 5 wrong codes
 * from one address lock that address out of the link for 15 minutes; 30 wrong codes on a link
 * from anywhere lock the link for 15 minutes.
 */
import { matchStep, unseal } from "./totp";

export type Link = {
  slug: string;
  /** Who shares the link and gives out its codes, e.g. "Sridhar". */
  name: string;
  /** The authenticator secret, sealed with the key from OTP_SECRET. */
  sealed: string;
  enabled: boolean;
  createdAt: number;
};

export interface LinkRepo {
  get(slug: string): Link | null;
  save(link: Link): void;
  list(): Link[];
  /** Deletes the link and its sign-in history. */
  remove(slug: string): boolean;
  /** Records a successful sign-in through the link. */
  logSignIn(slug: string, at: number): void;
  signIns(slug: string): { count: number; last: number | null };
}

export function memoryLinkRepo(): LinkRepo {
  const links = new Map<string, Link>();
  const log: { slug: string; at: number }[] = [];
  return {
    get: (slug) => links.get(slug) ?? null,
    save: (l) => void links.set(l.slug, { ...l }),
    list: () => [...links.values()].sort((a, b) => a.slug.localeCompare(b.slug)),
    remove: (slug) => {
      for (let i = log.length - 1; i >= 0; i--) if (log[i]!.slug === slug) log.splice(i, 1);
      return links.delete(slug);
    },
    logSignIn: (slug, at) => void log.push({ slug, at }),
    signIns: (slug) => {
      const mine = log.filter((e) => e.slug === slug);
      return { count: mine.length, last: mine.at(-1)?.at ?? null };
    },
  };
}

/** Paths the app itself uses; a link can't take them. */
export const RESERVED_SLUGS = new Set(["control-centre", "agents", "api", "assets", "release.txt"]);
export const SLUG_RE = /^[a-z][a-z0-9-]{1,31}$/;
export const normalizeSlug = (slug: unknown) =>
  typeof slug === "string" ? slug.trim().toLowerCase() : "";
export const isLinkSlug = (slug: string) => SLUG_RE.test(slug) && !RESERVED_SLUGS.has(slug);

export const LOCK_MS = 15 * 60_000;
export const MAX_FAILS_PER_ADDRESS = 5;
export const MAX_FAILS_PER_LINK = 30;

export type VerifyResult =
  | { ok: true; user: { name: string; email: string; org: string } }
  | { ok: false; error: "not-found" | "invalid" | "used" | "unavailable"; retryAfter?: undefined }
  | {
      ok: false;
      error: "too-many";
      /** Seconds until a code can be tried again. */ retryAfter: number;
    };

export function createLinkGate(repo: LinkRepo, key: Buffer, now: () => number = Date.now) {
  const fails = new Map<string, number[]>();
  const used = new Map<string, number>(); // "slug:step" → when it can be forgotten
  const recent = (k: string) => (fails.get(k) ?? []).filter((t) => now() - t < LOCK_MS);
  const live = (slug: string) => {
    const s = normalizeSlug(slug);
    const link = isLinkSlug(s) ? repo.get(s) : null;
    return link?.enabled ? link : null;
  };

  return {
    /** Who gives out codes for this link, or null if there is no such link (or it is switched off). */
    info(slug: string): { name: string } | null {
      const link = live(slug);
      return link ? { name: link.name } : null;
    },

    verify(slug: string, code: unknown, address: string): VerifyResult {
      const link = live(slug);
      if (!link) return { ok: false, error: "not-found" };
      const byAddress = `${link.slug}|${address}`;
      // Locked until enough of the failures in the window are older than LOCK_MS.
      const lockedFor = (list: number[], max: number) =>
        list.length >= max ? list[list.length - max]! + LOCK_MS - now() : 0;
      const wait = Math.max(
        lockedFor(recent(byAddress), MAX_FAILS_PER_ADDRESS),
        lockedFor(recent(link.slug), MAX_FAILS_PER_LINK),
      );
      if (wait > 0) return { ok: false, error: "too-many", retryAfter: Math.ceil(wait / 1000) };
      const secret = unseal(key, link.sealed);
      if (!secret) {
        console.error(
          `[links] cannot open the secret for /${link.slug}: was OTP_SECRET changed? Run: link rotate ${link.slug}`,
        );
        return { ok: false, error: "unavailable" };
      }
      const step = typeof code === "string" ? matchStep(secret, code, now()) : null;
      if (step === null) {
        const t = now();
        fails.set(byAddress, [...recent(byAddress), t]);
        fails.set(link.slug, [...recent(link.slug), t]);
        return { ok: false, error: "invalid" };
      }
      const usedKey = `${link.slug}:${step}`;
      if (used.has(usedKey)) return { ok: false, error: "used" };
      used.set(usedKey, now() + 3 * 30_000);
      repo.logSignIn(link.slug, now());
      return { ok: true, user: { name: "Guest", email: "", org: `Invited by ${link.name}` } };
    },

    /** Forgets old failures and used codes. */
    sweep() {
      const t = now();
      for (const [k, list] of fails) {
        const keep = list.filter((x) => t - x < LOCK_MS);
        if (keep.length) fails.set(k, keep);
        else fails.delete(k);
      }
      for (const [k, until] of used) if (t > until) used.delete(k);
    },
  };
}
