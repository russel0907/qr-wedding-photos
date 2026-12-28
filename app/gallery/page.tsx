import type { Metadata } from "next";
import Link from "next/link";
import { Gallery } from "@/components/Gallery";
import { coupleLabel, monogram } from "@/lib/config";

export const metadata: Metadata = {
  title: `Gallery — ${coupleLabel}`,
};

export default function GalleryPage() {
  return (
    <main className="relative flex flex-1 flex-col">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-72 w-72 rounded-full bg-gold/15 blur-[100px]" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-sand blur-[100px]" />
      </div>

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link
          href="/"
          className="font-serif text-xl tracking-[0.2em] text-gold"
        >
          {monogram}
        </Link>
        <Link
          href="/upload"
          className="rounded-full border border-gold/40 px-5 py-2 text-sm text-ink transition-colors hover:bg-gold hover:text-cream"
        >
          Upload
        </Link>
      </header>

      <section className="mx-auto w-full max-w-6xl px-6 pb-24 pt-4">
        <h1 className="text-center font-serif text-4xl text-ink sm:text-5xl">
          The gallery
        </h1>
        <p className="mx-auto mb-12 mt-4 max-w-md text-center text-sm leading-relaxed text-muted">
          Every photo shared from {coupleLabel}&apos;s wedding, all in one place.
        </p>

        <Gallery />
      </section>
    </main>
  );
}
