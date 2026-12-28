import { connection } from "next/server";
import { isDriveConfigured } from "@/lib/drive";

/**
 * GET /api/status
 * Tells the upload page whether Drive is connected and whether a shared
 * upload code is required. Deliberately cheap — it never touches Drive.
 */
export async function GET() {
  await connection();

  return Response.json(
    {
      configured: isDriveConfigured(),
      codeRequired: Boolean(process.env.WEDDING_UPLOAD_CODE),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
