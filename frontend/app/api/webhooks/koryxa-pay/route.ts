import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(request: NextRequest) {
  const expectedKey = (
    process.env.KORYXA_IDENTITY_BRIDGE_KEY ||
    process.env.KORYXA_INTERNAL_SECRET ||
    ""
  ).trim();

  const bridgeKey = (
    request.headers.get("x-koryxa-bridge-key") ||
    request.headers.get("x-koryxa-internal-secret") ||
    ""
  ).trim();

  if (!expectedKey || bridgeKey !== expectedKey) {
    return jsonError("Accès webhook non autorisé.", 401);
  }

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return jsonError("Payload invalide.");
  }

  const event = typeof payload.event === "string" ? payload.event : "payment.success";
  if (event === "payment.failed") {
    return NextResponse.json({ success: true, status: "acknowledged", event });
  }

  const rawItemType = typeof payload.item_type === "string" ? payload.item_type.trim() : "course";
  const itemType =
    rawItemType === "pack" || rawItemType === "challenge" || rawItemType === "book" ? rawItemType : "course";
  const itemSlug = typeof payload.item_slug === "string" ? payload.item_slug.trim() : "";
  const learnerEmail =
    typeof payload.learner_email === "string" ? payload.learner_email.trim().toLowerCase() : "";

  if (!itemSlug || !learnerEmail) {
    return jsonError("item_slug et learner_email sont requis.");
  }

  const normalizedPayload = {
    event,
    transaction_id:
      typeof payload.transaction_id === "string" && payload.transaction_id.trim().length >= 3
        ? payload.transaction_id.trim()
        : `KP-${Date.now()}`,
    learner_email: learnerEmail,
    clerk_user_id:
      typeof payload.clerk_user_id === "string" && payload.clerk_user_id.trim()
        ? payload.clerk_user_id.trim()
        : null,
    item_type: itemType,
    item_slug: itemSlug,
    amount: Number(payload.amount || 0),
    currency: typeof payload.currency === "string" && payload.currency.trim() ? payload.currency.trim() : "XOF",
    payment_method:
      typeof payload.payment_method === "string" && payload.payment_method.trim()
        ? payload.payment_method.trim()
        : "other",
    payment_reference:
      typeof payload.payment_reference === "string" && payload.payment_reference.trim()
        ? payload.payment_reference.trim()
        : null,
    partner_code:
      typeof payload.partner_code === "string" && payload.partner_code.trim()
        ? payload.partner_code.trim()
        : null,
    purchase_attempt_id:
      typeof payload.purchase_attempt_id === "string" && payload.purchase_attempt_id.trim()
        ? payload.purchase_attempt_id.trim()
        : null,
  };

  try {
    const response = await fetch(`${API_BASE_URL}/commerce/internal/webhook/koryxa-pay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-koryxa-bridge-key": expectedKey,
      },
      body: JSON.stringify(normalizedPayload),
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({
      success: false,
      message: "Réponse invalide du backend KORYXA Formation.",
    }));

    return NextResponse.json(data, { status: response.status });
  } catch {
    return jsonError("Impossible de joindre le backend KORYXA Formation.", 502);
  }
}
