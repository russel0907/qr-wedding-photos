#!/usr/bin/env node
/**
 * Generates the QR code that goes on the table cards.
 *
 * Writes public/qr-upload.svg (sharp for print) and public/qr-upload.png.
 *
 * Usage:
 *   npm run qr
 *   npm run qr -- https://example.com/upload
 */

import { mkdir, writeFile } from "node:fs/promises";
import QRCode from "qrcode";

const target =
  process.argv[2] ??
  process.env.QR_URL ??
  "https://qr-wedding-photos.vercel.app/upload";

const options = {
  margin: 2,
  width: 1024,
  errorCorrectionLevel: "M",
};

await mkdir("public", { recursive: true });

const svg = await QRCode.toString(target, { ...options, type: "svg" });
await writeFile("public/qr-upload.svg", svg);

await QRCode.toFile("public/qr-upload.png", target, options);

console.log(`QR code written for:\n  ${target}\n`);
console.log("  → public/qr-upload.svg");
console.log("  → public/qr-upload.png");
