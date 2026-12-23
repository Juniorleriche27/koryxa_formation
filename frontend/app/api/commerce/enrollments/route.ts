import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { userId } = auth();
    if (!userId) {
      return NextResponse.json({ active_course_slugs: [] }, { status: 200 });
    }

    const bridgeKey = (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();
    if (!bridgeKey) {
      return NextResponse.json({ active_course_slugs: [] }, { status: 200 });
    }

    const user = await currentUser();
    const email = user?.primaryEmailAddress?.emailAddress?.trim().toLowerCase() || "";

    const params = new URLSearchParams();
    params.set("identity_user_id", userId);
    if (email) params.set("email", email);

    const response = await fetch(
      `${API_BASE_URL}/commerce/internal/enrollments?${params.toString()}`,
      {
        headers: {
          "x-koryxa-bridge-key": bridgeKey,
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json({ active_course_slugs: [] }, { status: 200 });
    }

    const data = await response.json().catch(() => ({ active_course_slugs: [] }));
    return NextResponse.json(
      { active_course_slugs: Array.isArray(data?.active_course_slugs) ? data.active_course_slugs : [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ active_course_slugs: [] }, { status: 200 });
  }
}
