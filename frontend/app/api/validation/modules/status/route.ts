import { proxyBackend } from "@/lib/backendProxy";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const course = url.searchParams.get("course");
  const target = course
    ? `/access/validation/modules/status?course=${encodeURIComponent(course)}`
    : "/access/validation/modules/status";
  return proxyBackend(request, target);
}
