import type { Metadata } from "next";
import Link from "next/link";
import { Uploader } from "@/components/Uploader";
import { coupleLabel, monogram } from "@/lib/config";

export const metadata: Metadata = {
  title: `Upload photos — ${coupleLabel}`,
};

export default function UploadPage() {
  return (
    <main className="relative flex flex-1 flex-col">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-80 w-80 rounded-full bg-sage/20 blur-[100px]" />
        <div className="absolute -right-32 top-40 h-96 w-96 rounded-full bg-gold/20 blur-[110px]" />
      </div>

      <header className="mx-auto flex w-full max-w-4xl items-center justify-between px-6 py-6">
        <Link
          href="/"
          className="font-serif text-xl tracking-[0.2em] text-gold"
        >
          {monogram}
        </Link>
        <Link
          href="/gallery"
          className="rounded-full border border-gold/40 px-5 py-2 text-sm text-ink transition-colors hover:bg-gold hover:text-cream"
        >
          Gallery
        </Link>
      </header>

      <section className="mx-auto w-full max-w-2xl px-6 pb-24 pt-6">
        <h1 className="text-center font-serif text-4xl text-ink sm:text-5xl">
          Share your photos
        </h1>
        <p className="mx-auto mt-4 max-w-md text-center text-sm leading-relaxed text-muted">
          Pictures from {coupleLabel}&apos;s wedding. Large files are shrunk in
          your browser before uploading, so they stay sharp without eating your
          data.
        </p>

        <div className="mt-12">
          <Uploader />
        </div>
      </section>
    </main>
  );
}
