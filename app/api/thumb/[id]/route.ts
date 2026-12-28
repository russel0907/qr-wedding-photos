import { connection } from "next/server";
import {
  fetchImageBytes,
  fetchThumbnail,
  isDriveConfigured,
  isValidFileId,
} from "@/lib/drive";

/** Long edge, in px, of the grid thumbnails we hand to the browser. */
const THUMB_SIZE = 800;

const CACHE = "public, s-maxage=31536000, immutable";

/**
 * GET /api/thumb/[id]
 * Serves a small version of a photo. Proxied through us so we can cache the
 * bytes at the edge — otherwise every guest would hit the Drive API.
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
    const thumbnail = await fetchThumbnail(id, THUMB_SIZE);

    if (thumbnail?.body) {
      return new Response(thumbnail.body, {
        headers: {
          "Content-Type": thumbnail.headers.get("content-type") ?? "image/jpeg",
          "Cache-Control": CACHE,
        },
      });
    }

    // No thumbnail yet (Drive still processing) — fall back to the original.
    const full = await fetchImageBytes(id);
    if (!full.ok || !full.body) {
      return new Response("Not found", { status: 404 });
    }

    return new Response(full.body, {
      headers: {
        "Content-Type": full.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": CACHE,
      },
    });
  } catch {
    return new Response("Could not load photo", { status: 502 });
  }
}
