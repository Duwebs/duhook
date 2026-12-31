import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const GH_COOKIE_NAME = "duhook_gh_token";
export const OWNER_COOKIE_NAME = "duhook_owner_uid";

interface GhSessionPayload {
  token: string;
  username: string;
}

function encryptJson(payload: unknown): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const data = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

function decryptJson<T>(raw: string): T | null {
  try {
    const buf = Buffer.from(raw, "base64url");
    if (buf.length < 28) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const encrypted = buf.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
}

function getKey(): Buffer {
  const secret =
    process.env.GH_COOKIE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error("Missing GH_COOKIE_SECRET or SUPABASE_SERVICE_ROLE_KEY");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptGhSession(payload: GhSessionPayload): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const data = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptGhSession(raw: string): GhSessionPayload | null {
  try {
    const buf = Buffer.from(raw, "base64url");
    if (buf.length < 28) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const encrypted = buf.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    const parsed = JSON.parse(decrypted.toString("utf8")) as GhSessionPayload;
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function readGhSession(req: NextRequest): GhSessionPayload | null {
  const raw = req.cookies.get(GH_COOKIE_NAME)?.value;
  if (!raw) return null;
  return decryptGhSession(raw);
}

export function setGhCookie(
  res: NextResponse,
  payload: GhSessionPayload,
  isHttps: boolean
): void {
  res.cookies.set(GH_COOKIE_NAME, encryptGhSession(payload), {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

export function readOwnerUid(req: NextRequest): string | null {
  const raw = req.cookies.get(OWNER_COOKIE_NAME)?.value;
  if (!raw) return null;
  const parsed = decryptJson<{ uid?: string }>(raw);
  return typeof parsed?.uid === "string" && parsed.uid ? parsed.uid : null;
}

export function setOwnerUidCookie(
  res: NextResponse,
  uid: string,
  isHttps: boolean
): void {
  res.cookies.set(OWNER_COOKIE_NAME, encryptJson({ uid }), {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 90,
    path: "/",
  });
}
