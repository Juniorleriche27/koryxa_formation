import { auth, currentUser } from "@clerk/nextjs/server";

export type ResolvedServerIdentity = {
  identityUserId: string;
  email: string;
};

export async function resolveServerIdentity(): Promise<ResolvedServerIdentity | null> {
  try {
    const { userId } = auth();
    if (!userId) return null;
    const user = await currentUser();
    const email = user?.primaryEmailAddress?.emailAddress?.trim().toLowerCase() || "";
    return {
      identityUserId: userId,
      email,
    };
  } catch {
    return null;
  }
}

export function getBackendApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";
}

export function getBridgeKey(): string {
  return (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
}
