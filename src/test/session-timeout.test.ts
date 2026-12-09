import { describe, expect, it } from "vitest";

import { SESSION_MS, WARN_BEFORE_MS, sessionState } from "@/lib/session-timeout";

describe("30-minute session", () => {
  const start = 1_000_000;
  it("is active after sign-in, warns 2 minutes before the end, then expires", () => {
    expect(sessionState(start, start)).toBe("active");
    expect(sessionState(start, start + SESSION_MS - WARN_BEFORE_MS - 1)).toBe("active");
    expect(sessionState(start, start + SESSION_MS - WARN_BEFORE_MS)).toBe("warn");
    expect(sessionState(start, start + SESSION_MS)).toBe("expired");
  });

  it("treats a missing or future sign-in time as expired", () => {
    expect(sessionState(NaN, start)).toBe("expired");
    expect(sessionState(start + 60_000, start)).toBe("expired");
  });
});
