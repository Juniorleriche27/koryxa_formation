import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedKoryxaEmail, verifyEmailInDatabase } from "@/lib/storiesAdminAuth";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

async function proxyStoriesAdmin(request: NextRequest, params: { path: string[] }) {
  const adminEmail = await getAuthenticatedKoryxaEmail(request);

  if (!adminEmail) {
    return NextResponse.json({ detail: "Connexion KORYXA requise." }, { status: 401 });
  }

  const allowed = await verifyEmailInDatabase(adminEmail);
  if (!allowed) {
    return NextResponse.json(
      { detail: "Cet email n'est pas autorisé dans story_admin_emails." },
      { status: 403 }
    );
  }

  const bridgeKey = (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
  if (!bridgeKey) {
    return NextResponse.json({ detail: "KORYXA_IDENTITY_BRIDGE_KEY manquante." }, { status: 503 });
  }

  const subpath = (params.path || []).map(encodeURIComponent).join("/");
  const search = request.nextUrl.search || "";
  const targetUrl = `${API_BASE_URL}/stories/admin/${subpath}${search}`;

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
    headers: { "Content-Type": res.headers.get("content-type") || "application/json" },
  });
}

export async function GET(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyStoriesAdmin(request, context.params);
}

export async function POST(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyStoriesAdmin(request, context.params);
}

export async function PATCH(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyStoriesAdmin(request, context.params);
}

export async function DELETE(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyStoriesAdmin(request, context.params);
}
