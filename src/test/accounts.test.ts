import { describe, expect, it } from "vitest";

import {
  REVIEW_TTL_MS,
  canSignIn,
  decide,
  invite,
  inviteToken,
  readInviteToken,
  memoryRepo,
  readReviewToken,
  register,
  reviewToken,
} from "../../server/accounts";
import { esc } from "../../server/emails";

const EMAIL = "new.person@aria.example";
const T = 1_700_000_000_000;
const ask = (repo = memoryRepo(), now = T) => {
  const r = register(repo, { email: EMAIL, name: "  New   Person ", org: "Halden Health" }, now);
  return { repo, r };
};

describe("Access requests", () => {
  it("saves a request as pending; the person cannot sign in until approved", () => {
    const { repo, r } = ask();
    expect(r).toMatchObject({ ok: true, account: { name: "New Person", status: "pending" } });
    expect(canSignIn(repo.get(EMAIL))).toBe("pending");
    expect(canSignIn(repo.get("nobody@aria.example"))).toBe("not-registered");
  });

  it("needs a name and organization, and does not take a second request while one is open", () => {
    const repo = memoryRepo();
    expect(register(repo, { email: EMAIL, name: "", org: "X Co" }, T)).toMatchObject({ ok: false, error: "bad-name" });
    expect(register(repo, { email: EMAIL, name: "Ann", org: "" }, T)).toMatchObject({ ok: false, error: "bad-org" });
    ask(repo);
    expect(ask(repo).r).toMatchObject({ ok: false, error: "already-pending" });
  });

  it("approving lets them sign in; an approved person cannot request again", () => {
    const { repo } = ask();
    expect(decide(repo, EMAIL, "approved", T + 1)?.status).toBe("approved");
    expect(canSignIn(repo.get(EMAIL))).toBe("ok");
    expect(ask(repo).r).toMatchObject({ ok: false, error: "already-approved" });
    expect(decide(repo, EMAIL, "approved", T + 2)).toBeNull();
  });

  it("a declined person may ask again; a revoked person may not", () => {
    const { repo } = ask();
    decide(repo, EMAIL, "declined", T + 1);
    expect(canSignIn(repo.get(EMAIL))).toBe("declined");
    expect(ask(repo, T + 2).r).toMatchObject({ ok: true });
    decide(repo, EMAIL, "approved", T + 3);
    decide(repo, EMAIL, "revoked", T + 4);
    expect(canSignIn(repo.get(EMAIL))).toBe("revoked");
    expect(ask(repo, T + 5).r).toMatchObject({ ok: false, error: "revoked" });
  });
});

describe("Review links", () => {
  it("work for the current request only, and expire", () => {
    const { repo, r } = ask();
    if (!r.ok) throw new Error("expected request");
    const token = reviewToken("s3cret", r.account, T);
    expect(readReviewToken(repo, "s3cret", token, T)?.email).toBe(EMAIL);
    expect(readReviewToken(repo, "other-secret", token, T)).toBeNull();
    expect(readReviewToken(repo, "s3cret", token.slice(0, -2) + "xx", T)).toBeNull();
    expect(readReviewToken(repo, "s3cret", token, T + REVIEW_TTL_MS + 1)).toBeNull();
    // A newer request (after a decline) makes the old link stale.
    decide(repo, EMAIL, "declined", T + 1);
    ask(repo, T + 2);
    expect(readReviewToken(repo, "s3cret", token, T + 3)).toBeNull();
  });

  it("escapes what people type before it goes into an email or page", () => {
    expect(esc(`<img src=x onerror="alert(1)">`)).toBe("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});

describe("Removing an account", () => {
  it("deletes it, so the email can request access again", () => {
    const { repo } = ask();
    decide(repo, EMAIL, "approved", T + 1);
    expect(repo.remove(EMAIL)).toBe(true);
    expect(canSignIn(repo.get(EMAIL))).toBe("not-registered");
    expect(repo.remove(EMAIL)).toBe(false);
    expect(ask(repo, T + 2).r).toMatchObject({ ok: true });
  });
});

describe("Inviting someone who tried to sign in", () => {
  it("invite links are signed for one email and expire", () => {
    const token = inviteToken("s3cret", EMAIL, T);
    expect(readInviteToken("s3cret", token, T)).toBe(EMAIL);
    expect(readInviteToken("other", token, T)).toBeNull();
    expect(readInviteToken("s3cret", token, T + REVIEW_TTL_MS + 1)).toBeNull();
    // A review link cannot be used as an invite link, or the other way round.
    const { repo, r } = ask();
    if (!r.ok) throw new Error("expected request");
    expect(readInviteToken("s3cret", reviewToken("s3cret", r.account, T), T)).toBeNull();
    expect(readReviewToken(repo, "s3cret", token, T)).toBeNull();
  });

  it("creates the account as approved, with a fallback name", () => {
    const repo = memoryRepo();
    expect(invite(repo, { email: EMAIL, name: "", org: "" }, T)).toMatchObject({
      ok: true,
      account: { name: "new.person", status: "approved" },
    });
    expect(canSignIn(repo.get(EMAIL))).toBe("ok");
    expect(invite(repo, { email: EMAIL, name: "X", org: "Y" }, T)).toMatchObject({ ok: false, error: "already-approved" });
  });

  it("approves a pending request and keeps its details when none are given", () => {
    const { repo } = ask();
    expect(invite(repo, { email: EMAIL, name: "", org: "" }, T + 1)).toMatchObject({
      ok: true,
      account: { name: "New Person", org: "Halden Health", status: "approved" },
    });
  });
});
