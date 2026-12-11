// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import { decide, memoryRepo, register } from "../../server/accounts";
import { createApp } from "../../server/app";
import type { Mail } from "../../server/emails";
import { MAX_FAILS_PER_ADDRESS, memoryLinkRepo } from "../../server/links";
import { COOKIE, SESSION_MS, memorySessionRepo } from "../../server/sessions";
import { codeAt, newSecret, seal, sealingKey, stepAt } from "../../server/totp";

const SECRET = "test-secret-that-is-long-enough-0123456789";
const SRIDHAR = Buffer.from("12345678901234567890");

let server: Server | null = null;
afterEach(() => {
  server?.close();
  server = null;
});

async function start(opts: { secureCookies?: boolean } = {}) {
  let t = 1_765_000_000_000;
  const links = memoryLinkRepo();
  links.save({
    slug: "sridhar",
    name: "Sridhar",
    sealed: seal(sealingKey(SECRET), SRIDHAR),
    enabled: true,
    createdAt: t,
  });
  links.save({
    slug: "chad",
    name: "Chad",
    sealed: seal(sealingKey(SECRET), newSecret()),
    enabled: true,
    createdAt: t,
  });
  const accounts = memoryRepo();
  const sent: { to: string; mail: Mail }[] = [];
  const app = createApp({
    secret: SECRET,
    accounts,
    links,
    sessions: memorySessionRepo(),
    send: async (to, mail) => void sent.push({ to, mail }),
    appUrl: "https://sandbox.example",
    teamEmail: "team@aria.example",
    secureCookies: opts.secureCookies ?? false,
    now: () => t,
  });
  server = createServer((req, res) => void app.handle(req, res));
  await new Promise<void>((r) => server!.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;

  const call = async (
    path: string,
    init: { method?: string; body?: object; cookie?: string | null; ip?: string } = {},
  ) => {
    const res = await fetch(base + path, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: {
        "Content-Type": "application/json",
        ...(init.cookie ? { Cookie: init.cookie } : {}),
        ...(init.ip ? { "X-Real-IP": init.ip } : {}),
      },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    });
    const setCookie = res.headers.get("set-cookie");
    return { status: res.status, data: (await res.json()) as Record<string, unknown>, setCookie };
  };
  const code = () => codeAt(SRIDHAR, stepAt(t));
  /** Signs in through /sridhar; returns the cookie to send back. */
  const signIn = async (ip = "10.0.0.1") => {
    const r = await call("/api/otp/link/sridhar/verify", { body: { code: code() }, ip });
    expect(r.status).toBe(200);
    return r.setCookie!.split(";")[0]!;
  };
  return { call, code, signIn, links, accounts, sent, advance: (ms: number) => (t += ms) };
}

describe("Access service: sign-in links", () => {
  it("names a link's owner, and 404s unknown links and app paths", async () => {
    const { call } = await start();
    expect(await call("/api/otp/link/sridhar")).toMatchObject({
      status: 200,
      data: { name: "Sridhar" },
    });
    expect((await call("/api/otp/link/nobody")).status).toBe(404);
    expect((await call("/api/otp/link/control-centre")).status).toBe(404);
  });

  it("starts a 30-minute server session with an HttpOnly cookie on a correct code", async () => {
    const { call, code } = await start();
    const r = await call("/api/otp/link/sridhar/verify", { body: { code: code() } });
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({
      ok: true,
      user: { name: "Guest", org: "Invited by Sridhar" },
      expiresIn: SESSION_MS,
    });
    expect(r.setCookie).toMatch(
      new RegExp(
        `^${COOKIE}=[A-Za-z0-9_-]{40,}; Path=/api/otp; Max-Age=1800; HttpOnly; SameSite=Strict$`,
      ),
    );
  });

  it("marks the cookie Secure in production", async () => {
    const { call, code } = await start({ secureCookies: true });
    const r = await call("/api/otp/link/sridhar/verify", { body: { code: code() } });
    expect(r.setCookie).toMatch(/; Secure$/);
  });

  it("rejects a wrong code, another link's code and a used code, with no cookie", async () => {
    const { call, code } = await start();
    const wrong = String((Number(code()) + 1) % 1e6).padStart(6, "0");
    const bad = await call("/api/otp/link/sridhar/verify", { body: { code: wrong } });
    expect(bad).toMatchObject({ status: 400, data: { error: "invalid" }, setCookie: null });
    expect((await call("/api/otp/link/chad/verify", { body: { code: code() } })).status).toBe(400);
    expect((await call("/api/otp/link/sridhar/verify", { body: { code: code() } })).status).toBe(
      200,
    );
    expect(await call("/api/otp/link/sridhar/verify", { body: { code: code() } })).toMatchObject({
      status: 409,
      data: { error: "used" },
    });
  });

  it("locks an address out after repeated wrong codes and says for how long", async () => {
    const { call, code } = await start();
    for (let i = 0; i < MAX_FAILS_PER_ADDRESS; i++)
      await call("/api/otp/link/sridhar/verify", {
        body: { code: "000000" === code() ? "111111" : "000000" },
        ip: "10.9.9.9",
      });
    const locked = await call("/api/otp/link/sridhar/verify", {
      body: { code: code() },
      ip: "10.9.9.9",
    });
    expect(locked.status).toBe(429);
    expect(locked.data["error"]).toBe("too-many");
    expect(locked.data["retryAfter"]).toBeGreaterThan(14 * 60);
  });
});

describe("Access service: sessions", () => {
  it("answers who is signed in, only with the cookie", async () => {
    const { call, signIn } = await start();
    const cookie = await signIn();
    expect(await call("/api/otp/session", { cookie })).toMatchObject({
      status: 200,
      data: { user: { name: "Guest" }, link: "sridhar", expiresIn: SESSION_MS },
    });
    expect(await call("/api/otp/session")).toMatchObject({
      status: 401,
      data: { error: "signed-out" },
    });
    expect(
      (await call("/api/otp/session", { cookie: `${COOKIE}=forged-token-forged-token-forged` }))
        .status,
    ).toBe(401);
  });

  it("ends 30 minutes after sign-in, however active", async () => {
    const { call, signIn, advance } = await start();
    const cookie = await signIn();
    advance(SESSION_MS - 1000);
    expect((await call("/api/otp/session", { cookie })).data["expiresIn"]).toBe(1000);
    advance(1000);
    const r = await call("/api/otp/session", { cookie });
    expect(r).toMatchObject({ status: 401, data: { error: "expired" } });
    expect(r.setCookie).toMatch(/Max-Age=0/);
  });

  it("ends on sign-out", async () => {
    const { call, signIn } = await start();
    const cookie = await signIn();
    const out = await call("/api/otp/signout", { method: "POST", cookie });
    expect(out.status).toBe(200);
    expect(out.setCookie).toMatch(/Max-Age=0/);
    expect((await call("/api/otp/session", { cookie })).status).toBe(401);
  });

  it("ends when its link is switched off", async () => {
    const { call, signIn, links } = await start();
    const cookie = await signIn();
    links.save({ ...links.get("sridhar")!, enabled: false });
    expect(await call("/api/otp/session", { cookie })).toMatchObject({
      status: 401,
      data: { error: "signed-out" },
    });
    links.save({ ...links.get("sridhar")!, enabled: true });
    expect((await call("/api/otp/session", { cookie })).status).toBe(401);
  });

  it("works the same for the email sign-in, and ends when the account is revoked", async () => {
    const { call, sent, accounts } = await start();
    const email = "invited@aria.example";
    register(accounts, { email, name: "Invited Person", org: "Example Org" }, Date.now());
    decide(accounts, email, "approved", Date.now());
    expect((await call("/api/otp/send", { body: { email } })).status).toBe(200);
    const code = /\b(\d{6})\b/.exec(sent.at(-1)!.mail.text)![1];
    const r = await call("/api/otp/verify", { body: { email, code } });
    expect(r).toMatchObject({ status: 200, data: { user: { email }, expiresIn: SESSION_MS } });
    const cookie = r.setCookie!.split(";")[0]!;
    expect(await call("/api/otp/session", { cookie })).toMatchObject({
      status: 200,
      data: { link: null },
    });
    decide(accounts, email, "revoked", Date.now());
    expect((await call("/api/otp/session", { cookie })).status).toBe(401);
  });

  it("answers JSON 404 for unknown paths", async () => {
    const { call } = await start();
    expect(await call("/api/otp/nothing")).toMatchObject({
      status: 404,
      data: { error: "not-found" },
    });
  });
});
