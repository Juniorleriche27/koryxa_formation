import { NextRequest, NextResponse } from "next/server";
import { getBackendApiBaseUrl, getBridgeKey, resolveServerIdentity } from "@/lib/serverIdentity";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: { slug: string } },
) {
  const slug = context.params.slug;
  const identity = await resolveServerIdentity();
  if (!identity) {
    return NextResponse.json(
      { slug, authenticated: false, has_access: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const bridgeKey = getBridgeKey();
  if (!bridgeKey) {
    return NextResponse.json(
      { slug, authenticated: true, has_access: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const params = new URLSearchParams();
  params.set("identity_user_id", identity.identityUserId);
  if (identity.email) params.set("email", identity.email);

  try {
    const res = await fetch(
      `${getBackendApiBaseUrl()}/books/internal/${encodeURIComponent(slug)}/access?${params.toString()}`,
      {
        headers: { "x-koryxa-bridge-key": bridgeKey },
        cache: "no-store",
      },
    );
    if (!res.ok) {
      return NextResponse.json(
        { slug, authenticated: true, has_access: false },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }
    const data = await res.json().catch(() => ({ has_access: false }));
    return NextResponse.json(
      { slug, authenticated: true, has_access: Boolean(data?.has_access) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { slug, authenticated: true, has_access: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
