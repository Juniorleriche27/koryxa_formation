import { auth, currentUser } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

function getBridgeSecret(): string {
  return (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
}

/**
 * Réutilise directement l'authentification KORYXA déjà en place
 * (Clerk / KORYXA Identity, puis secours via le cookie de session /access/me).
 */
export async function getAuthenticatedKoryxaEmail(request: NextRequest): Promise<string | null> {
  try {
    const { userId } = auth();
    if (userId) {
      const user = await currentUser();
      const email = user?.primaryEmailAddress?.emailAddress?.trim().toLowerCase() || "";
      if (email) return email;
    }
  } catch {
    // Secours via la session Formation si Clerk n'est pas actif dans cet environnement.
  }

  try {
    const cookieHeader = request.headers.get("cookie") || "";
    if (!cookieHeader) return null;
    const response = await fetch(`${API_BASE_URL}/access/me`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });
    if (response.ok) {
      const data = (await response.json()) as { email?: string; user?: { email?: string } };
      const email = (data.email || data.user?.email || "").trim().toLowerCase();
      if (email) return email;
    }
  } catch {
    // Session absente
  }

  return null;
}

export async function verifyEmailInDatabase(email: string): Promise<boolean> {
  const bridgeKey = getBridgeSecret();
  if (!bridgeKey || !email) return false;
  try {
    const res = await fetch(`${API_BASE_URL}/stories/admin/auth/verify`, {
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
