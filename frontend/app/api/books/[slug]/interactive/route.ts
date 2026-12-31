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
    return new NextResponse("Connexion KORYXA requise pour lire l'édition interactive.", {
      status: 401,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }

  const bridgeKey = getBridgeKey();
  if (!bridgeKey) {
    return new NextResponse("Service lecteur non configuré.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }

  const params = new URLSearchParams();
  if (identity) {
    params.set("identity_user_id", identity.identityUserId);
    if (identity.email) params.set("email", identity.email);
  }
  if (dlToken) params.set("dl_token", dlToken);

  const backendRes = await fetch(
    `${getBackendApiBaseUrl()}/books/internal/${encodeURIComponent(slug)}/interactive?${params.toString()}`,
    {
      headers: { "x-koryxa-bridge-key": bridgeKey },
      cache: "no-store",
    },
  );

  if (!backendRes.ok) {
    return new NextResponse("Accès réservé aux acheteurs du livre.", {
      status: backendRes.status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }

  const html = await backendRes.text();
  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
