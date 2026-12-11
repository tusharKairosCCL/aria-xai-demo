/**
 * Authenticator-app codes (TOTP, RFC 6238): 6 digits, a new one every 30 seconds, HMAC-SHA1.
 * This is what Google Authenticator, Microsoft Authenticator, 1Password and the like produce.
 *
 * Secrets are stored sealed (AES-256-GCM) with a key derived from OTP_SECRET, so a copy of the
 * database alone does not let anyone make codes.
 */
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export const STEP_SECONDS = 30;
/** Codes from one step either side are accepted too, for phone clocks that are a little off. */
export const DRIFT_STEPS = 1;

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("not base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new 160-bit secret, the size RFC 4226 recommends. */
export const newSecret = () => randomBytes(20);

export const stepAt = (ms: number) => Math.floor(ms / 1000 / STEP_SECONDS);

/** The code for one 30-second step (RFC 4226 HOTP with the step as counter). */
export function codeAt(secret: Buffer, step: number, digits = 6): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", secret).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0xf;
  const n = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(n % 10 ** digits).padStart(digits, "0");
}

/** The step `code` belongs to, if it is current (within DRIFT_STEPS); otherwise null. */
export function matchStep(secret: Buffer, code: string, nowMs: number): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const now = stepAt(nowMs);
  for (let s = now - DRIFT_STEPS; s <= now + DRIFT_STEPS; s++)
    if (timingSafeEqual(Buffer.from(codeAt(secret, s)), Buffer.from(code))) return s;
  return null;
}

/** The address an authenticator app reads from the QR code. */
export const otpauthUrl = (issuer: string, account: string, secret: Buffer) =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${base32Encode(secret)}` +
  `&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SECONDS}`;

/** Key for sealing link secrets, derived from OTP_SECRET. */
export const sealingKey = (otpSecret: string) =>
  createHmac("sha256", otpSecret).update("aria link secrets v1").digest();

export function seal(key: Buffer, secret: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(secret), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Null when the key is wrong (OTP_SECRET changed) or the value was tampered with. */
export function unseal(key: Buffer, sealed: string): Buffer | null {
  try {
    const raw = Buffer.from(sealed, "base64");
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
  } catch {
    return null;
  }
}
