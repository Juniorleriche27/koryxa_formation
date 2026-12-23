import { NextResponse } from "next/server";

export const STORIES_ADMIN_COOKIE_NAME = "koryxa_stories_admin";

type StoriesAdminPayload = {
  email: string;
  iat: number;
  exp: number;
};

function getBridgeSecret(): string {
  return (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
}

function b64UrlEncode(input: string | Uint8Array): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64UrlDecode(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function signValue(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return b64UrlEncode(new Uint8Array(sig));
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createStoriesAdminToken(email: string): Promise<string | null> {
  const secret = getBridgeSecret();
  if (!secret) return null;
  const now = Math.floor(Date.now() / 1000);
  const payload: StoriesAdminPayload = {
    email: email.trim().toLowerCase(),
    iat: now,
    exp: now + 60 * 60 * 12,
  };
  const body = b64UrlEncode(JSON.stringify(payload));
  const sig = await signValue(body, secret);
  return `${body}.${sig}`;
}

export async function verifyStoriesAdminToken(token: string | undefined): Promise<string | null> {
  const secret = getBridgeSecret();
  if (!secret || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = await signValue(body, secret);
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const decoded = JSON.parse(new TextDecoder().decode(b64UrlDecode(body))) as StoriesAdminPayload;
    if (!decoded.email || typeof decoded.exp !== "number") return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded.email.trim().toLowerCase();
  } catch {
    return null;
  }
}

export function setStoriesAdminCookie(res: NextResponse, token: string): void {
  res.cookies.set(STORIES_ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export function clearStoriesAdminCookie(res: NextResponse): void {
  res.cookies.set(STORIES_ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function verifyEmailInDatabase(email: string): Promise<boolean> {
  const bridgeKey = getBridgeSecret();
  if (!bridgeKey || !email) return false;
  const apiBase =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";
  try {
    const res = await fetch(`${apiBase}/stories/admin/auth/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-koryxa-bridge-key": bridgeKey,
      },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { authorized?: boolean };
    return Boolean(data.authorized);
  } catch {
    return false;
  }
}
