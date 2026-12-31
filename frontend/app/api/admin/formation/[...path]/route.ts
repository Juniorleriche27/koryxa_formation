import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedKoryxaEmail, verifyEmailInDatabase } from "@/lib/storiesAdminAuth";

export const dynamic = "force-dynamic";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

function resolveBackendTarget(method: string, segments: string[], search: string): string | null {
  if (segments.length === 1 && segments[0] === "overview" && method === "GET") {
    return `${API_BASE_URL}/commerce/internal/admin/overview${search}`;
  }
  if (segments.length === 1 && segments[0] === "checkout-leads" && method === "GET") {
    return `${API_BASE_URL}/commerce/internal/checkout-leads${search}`;
  }
  if (segments.length === 1 && segments[0] === "grant" && method === "POST") {
    return `${API_BASE_URL}/commerce/internal/admin/grant`;
  }
  if (segments.length === 2 && segments[0] === "books" && segments[1] === "sync" && method === "POST") {
    return `${API_BASE_URL}/books/internal/admin/sync`;
  }
  if (segments.length === 2 && segments[0] === "courses" && segments[1] === "sync" && method === "POST") {
    return `${API_BASE_URL}/commerce/internal/admin/sync-courses${search}`;
  }
  if (segments.length === 3 && segments[0] === "books" && segments[2] === "pricing" && method === "PATCH") {
    return `${API_BASE_URL}/books/internal/admin/${encodeURIComponent(segments[1])}/pricing`;
  }
  if (segments.length === 2 && segments[0] === "meta-capi" && segments[1] === "manual-purchase" && method === "POST") {
    return `${API_BASE_URL}/commerce/internal/meta-capi/manual-purchase`;
  }
  return null;
}

async function proxyFormationAdmin(request: NextRequest, params: { path: string[] }) {
  const adminEmail = await getAuthenticatedKoryxaEmail(request);
  if (!adminEmail) {
    return NextResponse.json({ detail: "Connexion KORYXA requise." }, { status: 401 });
  }

  const allowed = await verifyEmailInDatabase(adminEmail);
  if (!allowed) {
    return NextResponse.json(
      { detail: "Cet email n'est pas autorisé à accéder à l'administration KORYXA." },
      { status: 403 }
    );
  }

  const bridgeKey = (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
  if (!bridgeKey) {
    return NextResponse.json({ detail: "KORYXA_IDENTITY_BRIDGE_KEY manquante." }, { status: 503 });
  }

  const targetUrl = resolveBackendTarget(
    request.method,
    params.path || [],
    request.nextUrl.search || ""
  );
  if (!targetUrl) {
    return NextResponse.json({ detail: "Route admin non autorisée." }, { status: 404 });
  }

  const body =
    request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();

  const res = await fetch(targetUrl, {
    method: request.method,
    headers: {
      "Content-Type": request.headers.get("content-type") || "application/json",
      "x-koryxa-bridge-key": bridgeKey,
      "x-koryxa-admin-email": adminEmail,
    },
    body,
    cache: "no-store",
  });

  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") || "application/json",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyFormationAdmin(request, context.params);
}

export async function POST(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyFormationAdmin(request, context.params);
}

export async function PATCH(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyFormationAdmin(request, context.params);
}
