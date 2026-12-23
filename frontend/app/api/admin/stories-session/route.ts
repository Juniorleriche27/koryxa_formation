import { NextRequest, NextResponse } from "next/server";
import {
  clearStoriesAdminCookie,
  createStoriesAdminToken,
  setStoriesAdminCookie,
  STORIES_ADMIN_COOKIE_NAME,
  timingSafeEqualStr,
  verifyEmailInDatabase,
  verifyStoriesAdminToken,
} from "@/lib/storiesAdminAuth";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(STORIES_ADMIN_COOKIE_NAME)?.value;
  const email = await verifyStoriesAdminToken(token);
  if (!email) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
  const stillAllowed = await verifyEmailInDatabase(email);
  if (!stillAllowed) {
    const res = NextResponse.json({ authenticated: false }, { status: 200 });
    clearStoriesAdminCookie(res);
    return res;
  }
  return NextResponse.json({ authenticated: true, email }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const bridgeKey = (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
  if (!bridgeKey) {
    return NextResponse.json(
      { detail: "Configuration serveur incomplète (KORYXA_IDENTITY_BRIDGE_KEY manquante)." },
      { status: 503 }
    );
  }

  let body: { email?: string; secret?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "Requête invalide." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  const secret = (body.secret || "").trim();

  if (!email || !secret) {
    return NextResponse.json({ detail: "Email et clé secrète requis." }, { status: 400 });
  }

  if (!timingSafeEqualStr(secret, bridgeKey)) {
    return NextResponse.json({ detail: "Clé secrète administrateur invalide." }, { status: 401 });
  }

  const allowed = await verifyEmailInDatabase(email);
  if (!allowed) {
    return NextResponse.json(
      { detail: "Cet email n'est pas déclaré dans la table story_admin_emails de la base de données." },
      { status: 403 }
    );
  }

  const token = await createStoriesAdminToken(email);
  if (!token) {
    return NextResponse.json({ detail: "Impossible de créer la session." }, { status: 500 });
  }

  const res = NextResponse.json({ authenticated: true, email }, { status: 200 });
  setStoriesAdminCookie(res, token);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false }, { status: 200 });
  clearStoriesAdminCookie(res);
  return res;
}
