import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedKoryxaEmail, verifyEmailInDatabase } from "@/lib/storiesAdminAuth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const email = await getAuthenticatedKoryxaEmail(request);
  if (!email) {
    return NextResponse.json(
      { logged_in: false, authorized: false, email: null },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const authorized = await verifyEmailInDatabase(email);
  return NextResponse.json(
    { logged_in: true, authorized, email },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
