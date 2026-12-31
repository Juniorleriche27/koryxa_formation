import { NextRequest, NextResponse } from "next/server";
import { getBackendApiBaseUrl, getBridgeKey, resolveServerIdentity } from "@/lib/serverIdentity";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: { slug: string } },
) {
  const slug = context.params.slug;
  const dlToken = request.nextUrl.searchParams.get("dl_token")?.trim() || "";
  const identity = await resolveServerIdentity();
  if (!identity && !dlToken) {
    return NextResponse.json(
      { slug, authenticated: false, has_access: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const bridgeKey = getBridgeKey();
  if (!bridgeKey) {
    return NextResponse.json(
      { slug, authenticated: Boolean(identity), has_access: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const params = new URLSearchParams();
  if (identity) {
    params.set("identity_user_id", identity.identityUserId);
    if (identity.email) params.set("email", identity.email);
  }
  if (dlToken) params.set("dl_token", dlToken);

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
        { slug, authenticated: Boolean(identity), has_access: false },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }
    const data = await res.json().catch(() => ({ has_access: false }));
    return NextResponse.json(
      { slug, authenticated: Boolean(identity), has_access: Boolean(data?.has_access) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { slug, authenticated: Boolean(identity), has_access: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
