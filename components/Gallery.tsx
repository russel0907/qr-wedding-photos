"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryImage } from "@/lib/drive";
import { Portal } from "@/components/Portal";
import { timeAgo } from "@/lib/time-ago";

type Payload = {
  configured?: boolean;
  images?: GalleryImage[];
  error?: string;
};

const REFRESH_MS = 15_000;
const LIKED_KEY = "wedding-box-liked";

const DEFAULT_COLUMNS = "columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4";
const DEFAULT_SKELETON = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4";

type GalleryProps = {
  /** Tailwind classes describing the CSS-columns grid. */
  columns?: string;
  /** Tailwind classes for the loading placeholder grid. */
  skeleton?: string;
  /** Show the "N photos shared so far" line above the grid. */
  showSummary?: boolean;
};

/**
 * Full-size photo in the lightbox.
 *
 * Fills its box (h-full w-full object-contain) so it can never push the dialog
 * taller than the viewport, and stays invisible behind a spinner until the
 * bytes have fully arrived — no half-painted image, no progressive reveal.
 */
function LightboxImage({
  src,
  alt,
  onAdvance,
}: {
  src: string;
  alt: string;
  onAdvance: () => void;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div
      onClick={onAdvance}
      className="relative flex h-full min-h-0 min-w-0 flex-1 cursor-pointer items-center justify-center"
    >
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

function HeartIcon({
  filled,
  className = "h-3.5 w-3.5",
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.3S4.8 15.9 4.8 10.9A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.2 3.3c0 5-7.2 9.4-7.2 9.4Z" />
    </svg>
  );
}

function DownloadIcon({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4v10" />
      <path d="M8.5 11.5 12 15l3.5-3.5" />
      <path d="M5 19h14" />
    </svg>
  );
}

function ShareIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4v9" />
      <path d="M8.5 7.5 12 4l3.5 3.5" />
      <path d="M5 13v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" />
    </svg>
  );
}

export function Gallery({
  columns = DEFAULT_COLUMNS,
  skeleton = DEFAULT_SKELETON,
  showSummary = true,
}: GalleryProps) {
  const [images, setImages] = useState<GalleryImage[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [albumFilter, setAlbumFilter] = useState<string | null>(null);
  const [moreAlbums, setMoreAlbums] = useState(false);
  const albumRowRef = useRef<HTMLDivElement>(null);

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

  // Remember which photos this browser has liked, so the heart can toggle.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LIKED_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const id = window.setTimeout(
        () => setLiked(new Set(parsed.map(String))),
        0,
      );
      return () => window.clearTimeout(id);
    } catch {
      // corrupt storage — start fresh
    }
  }, []);

  // Refresh straight away when the uploader finishes, instead of waiting for
  // the next poll.
  useEffect(() => {
    function onAdded() {
      load();
    }
    window.addEventListener("wedding-photo-added", onAdded);
    return () => window.removeEventListener("wedding-photo-added", onAdded);
  }, [load]);

  const list = images ?? [];

  // Group photos into albums — `album` if the uploader named one, otherwise
  // the uploader's own name.
  const albumMap = new Map<
    string,
    { name: string; cover: GalleryImage; count: number }
  >();
  for (const image of list) {
    const key = image.album ?? image.uploader ?? "Guests";
    const found = albumMap.get(key);
    if (found) found.count += 1;
    else albumMap.set(key, { name: key, cover: image, count: 1 });
  }
  const albums = [...albumMap.values()];

  const shown = albumFilter
    ? list.filter(
        (image) => (image.album ?? image.uploader ?? "Guests") === albumFilter,
      )
    : list;

  const current = active === null ? null : shown[active];

  function toggleLike(image: GalleryImage) {
    const wasLiked = liked.has(image.id);
    const next = new Set(liked);
    if (wasLiked) next.delete(image.id);
    else next.add(image.id);

    setLiked(next);
    try {
      window.localStorage.setItem(LIKED_KEY, JSON.stringify([...next]));
    } catch {
      // storage unavailable — the like still counts for this session
    }

    // Optimistic: flip the number straight away, then reconcile with Drive.
    const delta = wasLiked ? -1 : 1;
    setImages((prev) =>
      prev
        ? prev.map((item) =>
            item.id === image.id
              ? { ...item, likes: Math.max(0, item.likes + delta) }
              : item,
          )
        : prev,
    );

    fetch("/api/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: image.id, liked: !wasLiked }),
    })
      .then((res) => res.json())
      .then((data: { likes?: number }) => {
        if (typeof data.likes !== "number") return;
        const confirmed = data.likes;
        setImages((prev) =>
          prev
            ? prev.map((item) =>
                item.id === image.id ? { ...item, likes: confirmed } : item,
              )
            : prev,
        );
      })
      .catch(() => {
        // keep the optimistic number; the next poll reconciles
      });
  }

  async function sharePhoto(image: GalleryImage) {
    const url = `${window.location.origin}/api/image/${image.id}`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "Wedding photo", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiedId(image.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // share sheet dismissed — nothing to do
    }
  }

  // Fade the right edge while there are more album circles to scroll to.
  useEffect(() => {
    const row = albumRowRef.current;
    if (!row) return;

    const update = () => {
      setMoreAlbums(row.scrollWidth - row.scrollLeft - row.clientWidth > 8);
    };

    const kickoff = window.setTimeout(update, 0);
    row.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      window.clearTimeout(kickoff);
      row.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [albums.length]);

  useEffect(() => {
    if (active === null) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActive(null);
        setAlbumFilter(null);
      }
      if (event.key === "ArrowRight") {
        setActive((index) =>
          index === null ? index : (index + 1) % Math.max(shown.length, 1),
        );
      }
      if (event.key === "ArrowLeft") {
        setActive((index) =>
          index === null
            ? index
            : (index - 1 + Math.max(shown.length, 1)) % Math.max(shown.length, 1),
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, shown.length]);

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
      </div>
    );
  }

  return (
    <>
      {showSummary && (
        <p className="mb-6 text-center text-sm text-muted">
          {list.length} photo{list.length === 1 ? "" : "s"} shared so far
        </p>
      )}

      {albums.length > 0 && (
        <div className="relative -mx-1 mb-5">
          <div
            ref={albumRowRef}
            data-reveal="5"
            className="flex snap-x gap-4 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
          {albums.map((album) => {
            const isActive = albumFilter === album.name;
            return (
              <button
                key={album.name}
                type="button"
                onClick={() => {
                  // Open the album straight into the preview, so you can tap
                  // through its photos.
                  setAlbumFilter(album.name);
                  setActive(0);
                }}
                aria-pressed={isActive}
                className="flex w-[76px] shrink-0 snap-start flex-col items-center gap-1.5"
              >
                <span
                  className={`block h-[68px] w-[68px] overflow-hidden rounded-full border-2 transition-transform active:scale-95 ${
                    isActive ? "border-burgundy" : "border-gold/30"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/thumb/${album.cover.id}`}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </span>
                <span
                  className={`w-full truncate text-center text-[11px] font-medium ${
                    isActive ? "text-burgundy" : "text-ink"
                  }`}
                >
                  {album.name}
                </span>
                <span className="-mt-1 text-[10px] text-muted">
                  {album.count}
                </span>
              </button>
            );
          })}
          </div>

          {moreAlbums && (
            <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-cream to-transparent" />
          )}
        </div>
      )}

      {albums.length > 0 && (
        <div
          data-reveal="6"
          className="mb-6 h-px bg-gradient-to-r from-transparent via-burgundy/40 to-transparent"
        />
      )}

      <div className={columns}>
        {list.map((image, index) => {
          const isLiked = liked.has(image.id);
          return (
            <div
              key={image.id}
              data-reveal="7"
              style={{
                // Cascade down the grid, capped so it doesn't drag on.
                animationDelay: `${2.2 + Math.min(index, 12) * 0.05}s`,
              }}
              className="relative mb-2 break-inside-avoid overflow-hidden rounded-2xl border border-gold/15 bg-white/60 sm:mb-3"
            >
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label="Open photo"
                className="block w-full transition-transform duration-300 hover:scale-[1.02]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/thumb/${image.id}`}
                  alt={image.caption ?? `Photo from ${image.uploader ?? "a guest"}`}
                  loading="lazy"
                  style={
                    image.width && image.height
                      ? { aspectRatio: `${image.width} / ${image.height}` }
                      : undefined
                  }
                  className="w-full object-cover"
                />
              </button>

              {/* Shadow gradient so the meta stays readable and the tile has depth. */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-2 pb-1.5 pt-12">
                <p className="text-[11px] leading-none text-white/75">
                  {timeAgo(image.createdAt)}
                </p>

                <div className="pointer-events-auto mt-1 flex items-center gap-2 text-white">
                  <button
                    type="button"
                    onClick={() => toggleLike(image)}
                    aria-pressed={isLiked}
                    aria-label={isLiked ? "Unlike photo" : "Like photo"}
                    className="-m-1 flex items-center gap-1 p-1 transition-transform active:scale-90"
                  >
                    <HeartIcon filled={isLiked} className="h-5 w-5" />
                    {image.likes > 0 && (
                      <span className="text-xs font-semibold leading-none">
                        {image.likes}
                      </span>
                    )}
                  </button>

                  <a
                    href={`/api/image/${image.id}`}
                    download={image.name}
                    aria-label="Download photo"
                    className="-m-1 p-1 transition-transform active:scale-90"
                  >
                    <DownloadIcon className="h-5 w-5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => sharePhoto(image)}
                    aria-label="Share photo"
                    className="-m-1 ml-auto p-1 transition-transform active:scale-90"
                  >
                    <ShareIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {copiedId && (
        <Portal>
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink/90 px-4 py-2 text-xs font-medium text-cream shadow-lg">
            Link copied
          </div>
        </Portal>
      )}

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
                {active !== null ? active + 1 : 0} / {shown.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActive(null);
                  setAlbumFilter(null);
                }}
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
                      : (index - 1 + shown.length) % shown.length,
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
                onAdvance={() =>
                  setActive((index) =>
                    index === null ? index : (index + 1) % shown.length,
                  )
                }
              />

              <button
                type="button"
                aria-label="Next photo"
                onClick={() =>
                  setActive((index) =>
                    index === null ? index : (index + 1) % shown.length,
                  )
                }
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cream/25 text-cream transition-colors hover:bg-cream hover:text-ink"
              >
                ›
              </button>
            </div>

            <div className="px-6 pb-6 text-center text-cream">
              {current.caption && (
                <p className="font-serif text-lg">{current.caption}</p>
              )}
              {current.uploader && (
                <p className="mt-1 text-xs uppercase tracking-[0.18em] text-cream/60">
                  {current.uploader}
                </p>
              )}

              <p className="mt-3 text-[11px] text-cream/45">
                {timeAgo(current.createdAt)}
              </p>

              <div className="mt-4 flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={() => toggleLike(current)}
                  aria-pressed={liked.has(current.id)}
                  aria-label={
                    liked.has(current.id) ? "Unlike photo" : "Like photo"
                  }
                  className="flex items-center gap-2 text-cream transition-transform active:scale-90"
                >
                  <HeartIcon
                    filled={liked.has(current.id)}
                    className="h-5 w-5"
                  />
                  {current.likes > 0 && (
                    <span className="text-sm font-semibold leading-none">
                      {current.likes}
                    </span>
                  )}
                </button>

                <a
                  href={`/api/image/${current.id}`}
                  download={current.name}
                  aria-label="Download photo"
                  className="text-cream transition-transform active:scale-90"
                >
                  <DownloadIcon className="h-5 w-5" />
                </a>

                <button
                  type="button"
                  onClick={() => sharePhoto(current)}
                  aria-label="Share photo"
                  className="text-cream transition-transform active:scale-90"
                >
                  <ShareIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}

