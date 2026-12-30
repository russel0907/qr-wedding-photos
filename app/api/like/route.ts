import { connection } from "next/server";
import { isDriveConfigured, isValidFileId, setLike } from "@/lib/drive";

/**
 * POST /api/like
 * Body: { id: string, liked: boolean } — liked=true adds a like, false removes.
 */
export async function POST(request: Request) {
  await connection();

  if (!isDriveConfigured()) {
    return Response.json(
      { error: "Google Drive isn't connected yet." },
      { status: 503 },
    );
  }

  let body: { id?: string; liked?: boolean };
  try {
    body = (await request.json()) as { id?: string; liked?: boolean };
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  const id = String(body.id ?? "");
  if (!isValidFileId(id)) {
    return Response.json({ error: "Unknown photo." }, { status: 404 });
  }

  try {
    const likes = await setLike(id, Boolean(body.liked));
    return Response.json({ likes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Like failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
