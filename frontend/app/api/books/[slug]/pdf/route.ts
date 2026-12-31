import { NextRequest, NextResponse } from "next/server";
import { getBackendApiBaseUrl, getBridgeKey, resolveServerIdentity } from "@/lib/serverIdentity";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: { slug: string } },
) {
  const slug = context.params.slug;
  const fileId = request.nextUrl.searchParams.get("file");
  const dlToken = request.nextUrl.searchParams.get("dl_token")?.trim() || "";
  const identity = await resolveServerIdentity();
  if (!identity && !dlToken) {
    return NextResponse.json(
      { detail: "Connexion KORYXA requise pour télécharger cet ouvrage." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const bridgeKey = getBridgeKey();
  if (!bridgeKey) {
    return NextResponse.json(
      { detail: "Service de téléchargement non configuré." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const params = new URLSearchParams();
  if (identity) {
    params.set("identity_user_id", identity.identityUserId);
    if (identity.email) params.set("email", identity.email);
  }
  if (dlToken) params.set("dl_token", dlToken);
  if (fileId) params.set("file", fileId);

  const backendRes = await fetch(
    `${getBackendApiBaseUrl()}/books/internal/${encodeURIComponent(slug)}/download-pdf?${params.toString()}`,
    {
      headers: { "x-koryxa-bridge-key": bridgeKey },
      cache: "no-store",
    },
  );

  if (!backendRes.ok) {
    const err = await backendRes.json().catch(() => ({ detail: "Accès refusé." }));
    return NextResponse.json(err, {
      status: backendRes.status,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const fileBuffer = await backendRes.arrayBuffer();
  const contentType = backendRes.headers.get("content-type") || "application/pdf";
  const contentDisposition =
    backendRes.headers.get("content-disposition") ||
    `attachment; filename="${slug}.pdf"`;

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": contentDisposition,
      "Cache-Control": "private, no-store",
    },
  });
}
