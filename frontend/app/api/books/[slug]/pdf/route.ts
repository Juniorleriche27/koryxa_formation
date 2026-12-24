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
      { detail: "Connexion KORYXA requise pour télécharger ce livre." },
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
  params.set("identity_user_id", identity.identityUserId);
  if (identity.email) params.set("email", identity.email);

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

  const pdfBuffer = await backendRes.arrayBuffer();
  return new NextResponse(pdfBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="La_statistique_appliquee_a_l_entreprise_KORYXA.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
