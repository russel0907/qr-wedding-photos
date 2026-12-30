"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import type { GalleryImage } from "@/lib/drive";

type Payload = {
  configured?: boolean;
  images?: GalleryImage[];
  error?: string;
};

const REFRESH_MS = 15_000;

/**
 * Renders into <body> instead of in place.
 *
 * The landing page wraps its content in a div carrying `translate-y-0`, and any
 * `translate` value creates a containing block for `position: fixed`
 * descendants. Without this portal the lightbox would size itself to that
 * wrapper — the whole page, hero plus every gallery row — instead of the
 * viewport, making the preview absurdly tall.
 */
function Portal({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

const DEFAULT_COLUMNS = "columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4";
const DEFAULT_SKELETON = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4";

type GalleryProps = {
  /** Tailwind classes describing the CSS-columns grid. */
  columns?: string;
  /** Tailwind classes for the loading placeholder grid. */
  skeleton?: string;
  /** Show the "N photos shared so far" line above the grid. */
  showSummary?: boolean;
  /** Rigid grid of square tiles instead of masonry columns. */
  square?: boolean;
};

/**
 * Full-size photo in the lightbox.
 *
 * Fills its box (h-full w-full object-contain) so it can never push the dialog
 * taller than the viewport, and stays invisible behind a spinner until the
 * bytes have fully arrived — no half-painted image, no progressive reveal.
 */
function LightboxImage({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 items-center justify-center">
      {!loaded && (
        <span
          role="status"
          aria-label="Loading photo"
          className="absolute h-9 w-9 animate-spin rounded-full border-2 border-cream/20 border-t-cream"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`absolute inset-0 h-full w-full rounded-xl object-contain transition-opacity duration-500 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

export function Gallery({
  columns = DEFAULT_COLUMNS,
  skeleton = DEFAULT_SKELETON,
  showSummary = true,
  square = false,
}: GalleryProps) {
  const [images, setImages] = useState<GalleryImage[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/images", { cache: "no-store" });
      const data = (await res.json()) as Payload;
      setConfigured(data.configured !== false);
      setError(data.error ?? null);
      setImages(data.images ?? []);
    } catch {
      setError("Could not reach the gallery.");
      setImages((current) => current ?? []);
    }
  }, []);

  useEffect(() => {
    // Kick off via a timer so the first load runs outside the effect body.
    const kickoff = window.setTimeout(load, 0);
    const id = window.setInterval(load, REFRESH_MS);
    return () => {
      window.clearTimeout(kickoff);
      window.clearInterval(id);
    };
  }, [load]);

  const list = images ?? [];
  const current = active === null ? null : list[active];

  useEffect(() => {
    if (active === null) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActive(null);
      if (event.key === "ArrowRight") {
        setActive((index) =>
          index === null ? index : (index + 1) % Math.max(list.length, 1),
        );
      }
      if (event.key === "ArrowLeft") {
        setActive((index) =>
          index === null
            ? index
            : (index - 1 + Math.max(list.length, 1)) % Math.max(list.length, 1),
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, list.length]);

  if (images === null) {
    return (
      <div className={skeleton}>
        {Array.from({ length: 9 }).map((_, index) => (
          <div
            key={index}
            className="aspect-square animate-pulse rounded-2xl bg-sand/60"
          />
        ))}
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="rounded-3xl border border-gold/20 bg-white/60 p-10 text-center backdrop-blur-sm">
        <h2 className="font-serif text-2xl text-ink">Not connected yet</h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
          Once Google Drive credentials are added to <code>.env.local</code>,
          photos will appear here.
        </p>
      </div>
    );
  }

  if (list.length === 0) {
    return (
      <div className="rounded-3xl border border-gold/20 bg-white/60 p-10 text-center backdrop-blur-sm">
        <h2 className="font-serif text-2xl text-ink">No photos yet</h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
          {error ?? "Be the first to add one — it only takes a few seconds."}
        </p>
        <Link
          href="/upload"
          className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-medium text-cream transition-transform hover:scale-[1.02]"
        >
          Share a photo
        </Link>
      </div>
    );
  }

  const gridClass = square ? "grid grid-cols-3 gap-1.5 sm:gap-2" : columns;
  const tileClass = square
    ? "aspect-square overflow-hidden rounded-xl transition-transform hover:scale-[1.02]"
    : "mb-3 block w-full break-inside-avoid overflow-hidden rounded-2xl border border-gold/15 bg-white/60 transition-transform hover:scale-[1.01] sm:mb-4";
  const imageClass = square ? "h-full w-full object-cover" : "w-full object-cover";

  return (
    <>
      {showSummary && (
        <p className="mb-6 text-center text-sm text-muted">
          {list.length} photo{list.length === 1 ? "" : "s"} shared so far
        </p>
      )}

      <div className={gridClass}>
        {list.map((image, index) => (
          <button
            key={image.id}
            type="button"
            onClick={() => setActive(index)}
            className={tileClass}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/thumb/${image.id}`}
              alt={image.caption ?? `Photo from ${image.uploader ?? "a guest"}`}
              loading="lazy"
              style={
                !square && image.width && image.height
                  ? { aspectRatio: `${image.width} / ${image.height}` }
                  : undefined
              }
              className={imageClass}
            />
          </button>
        ))}
      </div>

      {current && (
        <Portal>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Photo viewer"
            className="fixed inset-0 z-50 flex flex-col bg-ink/95 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between px-5 py-4 text-cream">
              <span className="text-xs tracking-[0.2em] text-cream/60">
                {active !== null ? active + 1 : 0} / {list.length}
              </span>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="rounded-full border border-cream/25 px-4 py-1.5 text-xs transition-colors hover:bg-cream hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center gap-2 overflow-hidden px-3 pb-2 sm:px-6">
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setActive((index) =>
                    index === null
                      ? index
                      : (index - 1 + list.length) % list.length,
                  )
                }
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cream/25 text-cream transition-colors hover:bg-cream hover:text-ink"
              >
                ‹
              </button>

              <LightboxImage
                key={current.id}
                src={`/api/image/${current.id}`}
                alt={current.caption ?? "Wedding photo"}
              />

              <button
                type="button"
                aria-label="Next photo"
                onClick={() =>
                  setActive((index) =>
                    index === null ? index : (index + 1) % list.length,
                  )
                }
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cream/25 text-cream transition-colors hover:bg-cream hover:text-ink"
              >
                ›
              </button>
            </div>

            {(current.caption || current.uploader) && (
              <div className="px-6 pb-6 text-center text-cream">
                {current.caption && (
                  <p className="font-serif text-lg">{current.caption}</p>
                )}
                {current.uploader && (
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-cream/60">
                    {current.uploader}
                  </p>
                )}
              </div>
            )}
          </div>
        </Portal>
      )}
    </>
  );
}

