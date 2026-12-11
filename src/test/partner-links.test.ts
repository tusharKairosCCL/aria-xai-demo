import { describe, expect, it } from "vitest";

import {
  LOCK_MS,
  MAX_FAILS_PER_ADDRESS,
  MAX_FAILS_PER_LINK,
  createLinkGate,
  isLinkSlug,
  memoryLinkRepo,
} from "../../server/links";
import {
  base32Decode,
  base32Encode,
  codeAt,
  matchStep,
  newSecret,
  otpauthUrl,
  seal,
  sealingKey,
  stepAt,
  unseal,
} from "../../server/totp";

describe("Authenticator codes (TOTP)", () => {
  // RFC 6238 appendix B, SHA-1 seed; the last 6 of its 8 digits.
  const seed = Buffer.from("12345678901234567890");
  it.each([
    [59, "287082"],
    [1111111109, "081804"],
    [1234567890, "005924"],
    [2000000000, "279037"],
  ])("matches the RFC test vector at %i s", (seconds, code) => {
    expect(codeAt(seed, stepAt(seconds * 1000))).toBe(code);
  });

  it("round-trips base32 and builds an otpauth address apps can read", () => {
    const secret = newSecret();
    expect(base32Decode(base32Encode(secret)).equals(secret)).toBe(true);
    expect(base32Encode(seed)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(otpauthUrl("Aria sandbox", "/sridhar", seed)).toBe(
      "otpauth://totp/Aria%20sandbox%3A%2Fsridhar?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Aria%20sandbox&algorithm=SHA1&digits=6&period=30",
    );
  });

  it("accepts the codes 30 seconds either side, and no further", () => {
    const now = 1_700_000_000_000;
    const s = stepAt(now);
    expect(matchStep(seed, codeAt(seed, s - 1), now)).toBe(s - 1);
    expect(matchStep(seed, codeAt(seed, s + 1), now)).toBe(s + 1);
    expect(matchStep(seed, codeAt(seed, s - 2), now)).toBeNull();
    expect(matchStep(seed, "12345", now)).toBeNull();
  });

  it("seals secrets so only the same OTP_SECRET opens them", () => {
    const secret = newSecret();
    const sealed = seal(sealingKey("one"), secret);
    expect(unseal(sealingKey("one"), sealed)?.equals(secret)).toBe(true);
    expect(unseal(sealingKey("two"), sealed)).toBeNull();
  });
});

describe("Partner sign-in links", () => {
  const key = sealingKey("test-secret");
  const secret = Buffer.from("12345678901234567890");
  const setup = (enabled = true) => {
    let t = 1_700_000_000_000;
    const repo = memoryLinkRepo();
    repo.save({
      slug: "sridhar",
      name: "Sridhar",
      sealed: seal(key, secret),
      enabled,
      createdAt: t,
    });
    repo.save({
      slug: "chad",
      name: "Chad",
      sealed: seal(key, newSecret()),
      enabled: true,
      createdAt: t,
    });
    const gate = createLinkGate(repo, key, () => t);
    return { repo, gate, now: () => t, advance: (ms: number) => (t += ms) };
  };
  const current = (now: number) => codeAt(secret, stepAt(now));
  const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

  it("keeps app paths out of links", () => {
    expect(isLinkSlug("sridhar")).toBe(true);
    expect(isLinkSlug("kairos")).toBe(true);
    for (const s of ["control-centre", "agents", "api", "Sridhar", "a", ""])
      expect(isLinkSlug(s)).toBe(false);
  });

  it("names the link's owner, and nothing for unknown or switched-off links", () => {
    expect(setup().gate.info("sridhar")).toEqual({ name: "Sridhar" });
    expect(setup().gate.info("SRIDHAR")).toEqual({ name: "Sridhar" });
    expect(setup().gate.info("nobody")).toBeNull();
    expect(setup(false).gate.info("sridhar")).toBeNull();
    expect(setup(false).gate.verify("sridhar", current(Date.now()), "1.1.1.1")).toEqual({
      ok: false,
      error: "not-found",
    });
  });

  it("signs in with the owner's current code, once, and logs it", () => {
    const { gate, repo, now } = setup();
    const r = gate.verify("sridhar", current(now()), "1.1.1.1");
    expect(r).toEqual({ ok: true, user: { name: "Guest", email: "", org: "Invited by Sridhar" } });
    expect(gate.verify("sridhar", current(now()), "2.2.2.2")).toEqual({ ok: false, error: "used" });
    expect(repo.signIns("sridhar")).toEqual({ count: 1, last: now() });
  });

  it("does not accept one link's code on another", () => {
    const { gate, now } = setup();
    expect(gate.verify("chad", current(now()), "1.1.1.1")).toEqual({ ok: false, error: "invalid" });
  });

  it("locks an address out after 5 wrong codes, for 15 minutes", () => {
    const { gate, now, advance } = setup();
    for (let i = 0; i < MAX_FAILS_PER_ADDRESS; i++)
      expect(gate.verify("sridhar", wrong(current(now())), "1.1.1.1")).toEqual({
        ok: false,
        error: "invalid",
      });
    expect(gate.verify("sridhar", current(now()), "1.1.1.1")).toMatchObject({
      ok: false,
      error: "too-many",
    });
    expect(gate.verify("sridhar", current(now()), "2.2.2.2").ok).toBe(true);
    advance(LOCK_MS + 60_000);
    expect(gate.verify("sridhar", current(now()), "1.1.1.1").ok).toBe(true);
  });

  it("locks the whole link after 30 wrong codes from anywhere", () => {
    const { gate, now } = setup();
    for (let i = 0; i < MAX_FAILS_PER_LINK; i++)
      gate.verify("sridhar", wrong(current(now())), `10.0.0.${i}`);
    expect(gate.verify("sridhar", current(now()), "9.9.9.9")).toMatchObject({
      ok: false,
      error: "too-many",
    });
    expect(gate.verify("chad", "000000", "9.9.9.9").ok).toBe(false);
  });

  it("reports a secret it cannot open instead of rejecting every code", () => {
    const { repo, now } = setup();
    const gate = createLinkGate(repo, sealingKey("changed"), now);
    expect(gate.verify("sridhar", current(now()), "1.1.1.1")).toEqual({
      ok: false,
      error: "unavailable",
    });
  });
});
