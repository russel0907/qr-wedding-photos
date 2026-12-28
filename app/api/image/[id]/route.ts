import { connection } from "next/server";
import { fetchImageBytes, isDriveConfigured, isValidFileId } from "@/lib/drive";

const CACHE = "public, s-maxage=31536000, immutable";

/**
 * GET /api/image/[id]
 * Serves the full-size photo, used by the gallery lightbox.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();

  const { id } = await params;

  if (!isValidFileId(id)) {
    return new Response("Not found", { status: 404 });
  }
  if (!isDriveConfigured()) {
    return new Response("Google Drive isn't connected yet", { status: 503 });
  }

  try {
    const upstream = await fetchImageBytes(id);
    if (!upstream.ok || !upstream.body) {
      return new Response("Not found", { status: 404 });
    }

    return new Response(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": CACHE,
      },
    });
  } catch {
    return new Response("Could not load photo", { status: 502 });
  }
}
