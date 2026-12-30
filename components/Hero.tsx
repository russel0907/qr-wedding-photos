"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { wedding } from "@/lib/config";
import type { GalleryImage } from "@/lib/drive";

const REFRESH_MS = 15_000;
const SLIDE_MS = 5_000;
const SLIDE_FADE = "animate-[hero-fade_1800ms_ease-in-out_both]";

function CameraIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.2a2 2 0 0 0 1.7-.95l.6-1.05A2 2 0 0 1 10.7 3h2.6a2 2 0 0 1 1.7 1l.6 1.05A2 2 0 0 0 17.3 6h1.2A2.5 2.5 0 0 1 21 8.5v8A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-8Z" />
      <circle cx="12" cy="12.5" r="3.5" />
    </svg>
  );
}

export function Hero() {
  const [images, setImages] = useState<GalleryImage[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/images", { cache: "no-store" });
        const data = (await res.json()) as { images?: GalleryImage[] };
        if (!cancelled) setImages(data.images ?? []);
      } catch {
        if (!cancelled) setImages([]);
      }
    }

    // Kick off via a timer so the first load runs outside the effect body.
    const kickoff = window.setTimeout(load, 0);
    const id = window.setInterval(load, REFRESH_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(kickoff);
      window.clearInterval(id);
    };
  }, []);

  // Rotate the cover through the uploaded photos.
  const [index, setIndex] = useState(0);
  const slideCount = images?.length ?? 0;

  useEffect(() => {
    if (slideCount < 2) return;
    const id = window.setInterval(() => {
      setIndex((current) => (current + 1) % slideCount);
    }, SLIDE_MS);
    return () => window.clearInterval(id);
  }, [slideCount]);

  const count = slideCount;

  const activeIndex = slideCount ? index % slideCount : 0;
  const cover = images?.[activeIndex];
  // Kept mounted underneath so the incoming photo has something to fade over.
  const previous =
    slideCount > 1
      ? images?.[(activeIndex - 1 + slideCount) % slideCount]
      : undefined;

  return (
    <section className="relative isolate flex min-h-[68vh] w-full flex-col justify-end overflow-hidden">
      {cover ? (
        <>
          {previous && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={previous.id}
              src={`/api/thumb/${previous.id}`}
              alt=""
              className="absolute inset-0 -z-20 h-full w-full object-cover"
            />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={cover.id}
            src={`/api/thumb/${cover.id}`}
            alt=""
            className={`absolute inset-0 -z-20 h-full w-full object-cover ${SLIDE_FADE}`}
          />
        </>
      ) : (
        <div className="absolute inset-0 -z-20 bg-gradient-to-br from-[#4b3f33] via-[#6d5c47] to-[#2a2521]" />
      )}

      {/* Legibility scrim. */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/35 to-black/5" />

      <div className="w-full px-6 pb-8 pt-24 text-left">
        <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
          {wedding.first} &amp; {wedding.second}
        </h1>
        <p className="mt-1 font-serif text-2xl italic text-white/90 sm:text-3xl">
          {wedding.dateShort}
        </p>

        <Link
          href="/upload"
          className="mt-6 inline-flex items-center gap-2.5 rounded-xl bg-gold px-6 py-3.5 text-sm font-semibold text-cream shadow-lg transition-transform hover:scale-[1.02]"
        >
          <CameraIcon />
          Upload Photos
        </Link>

        <p className="mt-4 text-sm text-white/75">
          <span className="font-semibold text-white">
            {images === null ? "…" : count}
          </span>{" "}
          photo{count === 1 ? "" : "s"} collected
        </p>
      </div>
    </section>
  );
}
