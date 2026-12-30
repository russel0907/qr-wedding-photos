import type { Metadata } from "next";
import { coupleLabel } from "@/lib/config";

export const metadata: Metadata = {
  title: `QR code — ${coupleLabel}`,
};

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://qr-wedding-photos.vercel.app";
const UPLOAD_URL = `${SITE}/upload`;

export default function QrPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col items-center px-6 py-16 text-center">
      <h1 className="font-serif text-3xl text-ink sm:text-4xl">
        Scan to share photos
      </h1>
      <p className="mt-2 text-sm text-muted">{coupleLabel}</p>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/qr-upload.png"
        alt={`QR code linking to ${UPLOAD_URL}`}
        className="mt-10 w-full max-w-xs rounded-3xl border border-gold/20 bg-white p-3 shadow-sm"
      />

      <p className="mt-6 break-all text-xs text-muted">{UPLOAD_URL}</p>
    </main>
  );
}
