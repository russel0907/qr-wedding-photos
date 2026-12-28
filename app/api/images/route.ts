import { connection } from "next/server";
import { isDriveConfigured, listImages } from "@/lib/drive";

/**
 * GET /api/images
 * Returns every photo currently in the couple's Drive folder.
 */
export async function GET() {
  // Opt out of prerendering — this must hit the Drive API per request.
  await connection();

  const headers = { "Cache-Control": "no-store" };

  if (!isDriveConfigured()) {
    return Response.json(
      { configured: false, codeRequired: false, images: [] },
      { headers },
    );
  }

  try {
    const images = await listImages();
    return Response.json(
      {
        configured: true,
        codeRequired: Boolean(process.env.WEDDING_UPLOAD_CODE),
        images,
      },
      { headers },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load photos";
    return Response.json(
      { configured: true, codeRequired: false, images: [], error: message },
      { status: 500, headers },
    );
  }
}
