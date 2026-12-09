import { describe, expect, it } from "vitest";

import {
  CODE_TTL_MS,
  MAX_ATTEMPTS,
  MAX_SENDS_PER_HOUR,
  RESEND_AFTER_MS,
  createOtpStore,
  isEmail,
  normalizeEmail,
} from "../../server/otp-core";
import { maskEmail } from "@/lib/email-otp";

const EMAIL = "someone@aria.example";
const setup = () => {
  let t = 1_000_000;
  const store = createOtpStore("test-secret", () => t);
  return { store, advance: (ms: number) => (t += ms) };
};
const issue = (store: ReturnType<typeof setup>["store"]) => {
  const r = store.issue(EMAIL);
  if (!r.ok) throw new Error("expected a code");
  return r.code;
};
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

describe("Email sign-in codes", () => {
  it("issues a 6-digit code that works once", () => {
    const { store } = setup();
    const code = issue(store);
    expect(code).toMatch(/^\d{6}$/);
    expect(store.check(EMAIL, code)).toBe("ok");
    expect(store.check(EMAIL, code)).toBe("expired");
  });

  it("rejects a wrong code, and expires codes after their time", () => {
    const { store, advance } = setup();
    const code = issue(store);
    expect(store.check(EMAIL, wrong(code))).toBe("invalid");
    expect(store.check("other@aria.example", code)).toBe("expired");
    advance(CODE_TTL_MS + 1);
    expect(store.check(EMAIL, code)).toBe("expired");
  });

  it(`locks the code after ${MAX_ATTEMPTS} wrong guesses`, () => {
    const { store } = setup();
    const code = issue(store);
    for (let i = 0; i < MAX_ATTEMPTS; i++) expect(store.check(EMAIL, wrong(code))).toBe("invalid");
    expect(store.check(EMAIL, code)).toBe("too-many");
  });

  it("replaces the old code when a new one is sent", () => {
    const { store, advance } = setup();
    const first = issue(store);
    advance(RESEND_AFTER_MS);
    const second = issue(store);
    if (first !== second) expect(store.check(EMAIL, first)).toBe("invalid");
    expect(store.check(EMAIL, second)).toBe("ok");
  });

  it("limits how often codes are sent to one email", () => {
    const { store, advance } = setup();
    issue(store);
    expect(store.issue(EMAIL)).toMatchObject({ ok: false, error: "too-soon" });
    for (let i = 1; i < MAX_SENDS_PER_HOUR; i++) {
      advance(RESEND_AFTER_MS);
      issue(store);
    }
    advance(RESEND_AFTER_MS);
    expect(store.issue(EMAIL)).toMatchObject({ ok: false, error: "too-many" });
  });

  it("checks and tidies email addresses", () => {
    expect(normalizeEmail("  Someone@Aria.Example ")).toBe("someone@aria.example");
    expect(isEmail("someone@aria.example")).toBe(true);
    expect(isEmail("not-an-email")).toBe(false);
    expect(maskEmail("vishal@kairos.example")).toBe("v•••••@kairos.example");
  });
});
