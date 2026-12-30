"use client";

import { useEffect, useState } from "react";
import { QuickUpload } from "@/components/QuickUpload";
import { wedding } from "@/lib/config";
import type { GalleryImage } from "@/lib/drive";

const REFRESH_MS = 15_000;
const SLIDE_MS = 5_000;
const SLIDE_FADE = "animate-[hero-fade_1800ms_ease-in-out_both]";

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
    <section className="relative isolate flex min-h-[44vh] w-full flex-col justify-end overflow-hidden">
      {cover ? (
        <div data-reveal="0" className="absolute inset-0 -z-20">
          {previous && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={previous.id}
              src={`/api/thumb/${previous.id}`}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={cover.id}
            src={`/api/thumb/${cover.id}`}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover ${SLIDE_FADE}`}
          />
        </div>
      ) : (
        <div
          data-reveal="0"
          className="absolute inset-0 -z-20 bg-gradient-to-br from-[#4b3f33] via-[#6d5c47] to-[#2a2521]"
        />
      )}

      {/* Legibility scrim. */}
      <div
        data-reveal="0"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/35 to-black/5"
      />

      <div className="w-full px-6 pb-8 pt-12 text-left">
        <h1
          data-reveal="1"
          className="font-serif text-5xl leading-[1.03] tracking-tight text-white sm:text-6xl"
        >
          {/* Groom upright and heavier; bride italic and lighter. */}
          <span className="font-semibold">{wedding.first}</span>
          <span className="mx-2 font-light text-white/70">&amp;</span>
          <span className="font-light italic">{wedding.second}</span>
        </h1>
        <p
          data-reveal="2"
          className="mt-1 font-serif text-2xl italic text-white/90 sm:text-3xl"
        >
          {wedding.dateShort}
        </p>

        <QuickUpload />

        <p data-reveal="4" className="mt-4 text-sm text-white/75">
          <span className="font-semibold text-white">
            {images === null ? "…" : count}
          </span>{" "}
          photo{count === 1 ? "" : "s"} collected
        </p>
      </div>
    </section>
  );
}
