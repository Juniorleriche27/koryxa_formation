import { auth, currentUser } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export async function POST(request: NextRequest) {
  const { userId } = auth();
  if (!userId) {
    return NextResponse.json({ detail: "Session KORYXA Identity requise" }, { status: 401 });
  }

  const bridgeKey = (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
  if (!bridgeKey) {
    return NextResponse.json({ detail: "Pont KORYXA non configuré" }, { status: 503 });
  }

  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress?.trim().toLowerCase();
  const payload = await request.json().catch(() => null);
  const customerName =
    user?.fullName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    payload?.customer_name;
  const customerPhone =
    payload?.customer_phone?.trim() || user?.phoneNumbers?.[0]?.phoneNumber?.trim();

  if (!customerName || !customerPhone) {
    return NextResponse.json(
      { detail: "Le nom et le numéro Mobile Money sont obligatoires" },
      { status: 422 },
    );
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    undefined;
  const clientUserAgent = request.headers.get("user-agent") || undefined;
  const cookieFbp = request.cookies.get("_fbp")?.value || payload?.meta_fbp;
  const cookieFbc = request.cookies.get("_fbc")?.value || payload?.meta_fbc;

  const bodyJson = JSON.stringify({
    ...payload,
    customer_id: userId,
    customer_email: email,
    customer_name: customerName,
    customer_phone: customerPhone,
    meta_fbp: cookieFbp,
    meta_fbc: cookieFbc,
    client_ip: clientIp,
    client_user_agent: clientUserAgent,
  });

  async function callBackend() {
    return fetch(`${API_BASE_URL}/commerce/internal/koryxa-pay/initiate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-koryxa-bridge-key": bridgeKey,
      },
      body: bodyJson,
      cache: "no-store",
    });
  }

  let response = await callBackend();
  // Retry up to 2 times on transient 502/503/504 (e.g. Render cold start or rolling restart)
  for (const delayMs of [2000, 4000]) {
    if (response.status !== 502 && response.status !== 503 && response.status !== 504) break;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) break;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    response = await callBackend();
  }

  const data = await response.json().catch(() => ({
    detail: "Passerelle temporairement en redémarrage. Merci de réessayer dans quelques secondes.",
  }));
  return NextResponse.json(data, { status: response.status });
}
