import { connection } from "next/server";
import { photoSettings } from "@/lib/config";
import { invalidateListCache, isDriveConfigured, uploadImage } from "@/lib/drive";

/**
 * POST /api/upload
 * Accepts a multipart form with one photo and stores it in Drive.
 */
export async function POST(request: Request) {
  await connection();

  if (!isDriveConfigured()) {
    return Response.json(
      { error: "Google Drive isn't connected yet." },
      { status: 503 },
    );
  }

  const requiredCode = process.env.WEDDING_UPLOAD_CODE;
  if (requiredCode && request.headers.get("x-upload-code") !== requiredCode) {
    return Response.json({ error: "That upload code isn't right." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Could not read the upload." }, { status: 400 });
  }

  const file = form.get("photo");
  const uploader = String(form.get("uploader") ?? "").trim();
  const albumField = String(form.get("album") ?? "").trim();
  const caption = String(form.get("caption") ?? "").trim();
  const width = Number(form.get("width") ?? 0);
  const height = Number(form.get("height") ?? 0);

  if (!(file instanceof File)) {
    return Response.json({ error: "No photo was sent." }, { status: 400 });
  }
  if (!uploader) {
    return Response.json({ error: "Please add your name first." }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return Response.json({ error: "Only image files are allowed." }, { status: 415 });
  }
  if (file.size > photoSettings.maxFileBytes) {
    return Response.json({ error: "That photo is too large." }, { status: 413 });
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = await uploadImage({
      bytes,
      filename: buildFilename(uploader, file.name, file.type),
      // No album name given → the album is simply the person's name.
      album: albumField || uploader,
      mimeType: file.type,
      uploader,
      caption: caption.slice(0, 500),
      width: Number.isFinite(width) ? width : 0,
      height: Number.isFinite(height) ? height : 0,
    });

    invalidateListCache();
    return Response.json({ image });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Upload failed for an unknown reason";
    return Response.json({ error: message }, { status: 502 });
  }
}

function buildFilename(uploader: string, original: string, mimeType: string): string {
  const stamp = new Date()
    .toISOString()
    .slice(0, 16)
    .replace("T", " ")
    .replace(":", "");

  const extension =
    mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";

  const base =
    original
      .replace(/\.[^.]+$/, "")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .slice(0, 60) || "photo";

  const who =
    uploader.replace(/[^\w\s-]/g, "").trim().slice(0, 32) || "guest";

  return `${stamp} - ${who} - ${base}.${extension}`;
}
