import { NextResponse } from "next/server";
import { getBackendApiBaseUrl, getBridgeKey, resolveServerIdentity } from "@/lib/serverIdentity";

export const dynamic = "force-dynamic";

export async function GET() {
  const identity = await resolveServerIdentity();
  if (!identity) {
    return NextResponse.json({ books: [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }

  const bridgeKey = getBridgeKey();
  if (!bridgeKey) {
    return NextResponse.json({ books: [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }

  const params = new URLSearchParams();
  params.set("identity_user_id", identity.identityUserId);
  if (identity.email) params.set("email", identity.email);

  try {
    const response = await fetch(
      `${getBackendApiBaseUrl()}/books/internal/my-library?${params.toString()}`,
      {
        headers: { "x-koryxa-bridge-key": bridgeKey },
        cache: "no-store",
      },
    );
    if (!response.ok) {
      return NextResponse.json({ books: [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
    }
    const data = await response.json().catch(() => ({ books: [] }));
    return NextResponse.json(
      { books: Array.isArray(data?.books) ? data.books : [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ books: [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
