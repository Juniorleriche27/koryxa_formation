import { ACCESS_COOKIE_NAME, getAccessSessionPayload } from "@/lib/accessControl";
import { resolveServerIdentity } from "@/lib/serverIdentity";

function backendBaseUrl() {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
}

export function backendUrl(path: string) {
  return `${backendBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function proxyBackend(request: Request, path: string, init: RequestInit = {}) {
  const body = init.body ?? (request.method === "GET" || request.method === "HEAD" ? undefined : await request.text());
  const cookieHeader = request.headers.get("cookie") || "";
  const accessCookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ACCESS_COOKIE_NAME}=`))
    ?.slice(ACCESS_COOKIE_NAME.length + 1);
  const sessionPayload = await getAccessSessionPayload(accessCookie ? decodeURIComponent(accessCookie) : null);
  const identity = await resolveServerIdentity();
  const internalSecret = (process.env.KORYXA_IDENTITY_BRIDGE_KEY || "").trim();

  const internalHeaders: Record<string, string> = {};
  if (internalSecret && (sessionPayload?.sub || identity?.identityUserId || identity?.email)) {
    internalHeaders["x-koryxa-internal-secret"] = internalSecret;
    if (sessionPayload?.sub) {
      internalHeaders["x-koryxa-access-id"] = sessionPayload.sub;
    }
    if (identity?.identityUserId) {
      internalHeaders["x-koryxa-identity-user-id"] = identity.identityUserId;
    }
    if (identity?.email) {
      internalHeaders["x-koryxa-identity-email"] = identity.email;
    }
  }

  const response = await fetch(backendUrl(path), {
    method: init.method || request.method,
    headers: {
      Accept: "application/json",
      "Content-Type": request.headers.get("content-type") || "application/json",
      cookie: cookieHeader,
      ...internalHeaders,
      ...(init.headers || {}),
    },
    body,
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") || "application/json";
  const payload = await response.text();

  return new Response(payload, {
    status: response.status,
    headers: {
      "content-type": contentType,
      "cache-control": "no-store, no-cache, must-revalidate",
    },
  });
}
