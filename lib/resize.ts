/**
 * Browser-side image downscaling.
 *
 * Phone photos are typically 3-8 MB, which is far more than we need and far
 * too slow over wedding-venue wifi. Shrinking them in the browser before
 * upload keeps requests small and — usefully — turns iPhone HEIC files into
 * plain JPEG as a side effect of drawing them onto a canvas.
 */

export type ResizedPhoto = {
  blob: Blob;
  width: number;
  height: number;
};

/**
 * Decode an image file in the browser. Falls back to an <img> element, which
 * is the path Safari needs for HEIC.
 */
async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // The element keeps using the bitmap after revoke in practice, but to be
    // safe we only revoke once the caller is done drawing — see resizeImage.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export async function resizeImage(
  file: File,
  maxDimension: number,
  quality: number,
): Promise<ResizedPhoto> {
  const img = await decode(file);

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (!naturalWidth || !naturalHeight) {
    throw new Error("Could not read image dimensions");
  }

  const longest = Math.max(naturalWidth, naturalHeight);
  const scale = Math.min(1, maxDimension / longest);
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  // Already small enough and already a web-friendly format — send as-is.
  const alreadySmall = scale === 1 && file.size <= 1_500_000;
  if (alreadySmall && /^image\/(jpeg|webp)$/.test(file.type)) {
    return { blob: file, width, height };
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser");
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) =>
        result ? resolve(result) : reject(new Error("Could not encode image")),
      "image/jpeg",
      quality,
    );
  });

  return { blob, width, height };
}
