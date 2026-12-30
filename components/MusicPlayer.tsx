"use client";

import { useEffect, useRef, useState } from "react";
import { Portal } from "@/components/Portal";
import { playlist } from "@/lib/config";

const ICON = "h-4 w-4";

/** Playback level, 0–1. */
const VOLUME = 0.4;

function PrevIcon() {
  return (
    <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true">
      <path d="M5 5h2v14H5z" />
      <path d="M20 5v14L9.5 12 20 5Z" />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true">
      <path d="M17 5h2v14h-2z" />
      <path d="M4 5v14l10.5-7L4 5Z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7L8 5Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true">
      <rect x="7" y="5" width="3.5" height="14" rx="1" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
    </svg>
  );
}

export function MusicPlayer() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const track = playlist[current];
  const total = playlist.length;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = VOLUME;

    if (!playing) {
      audio.pause();
      return;
    }

    audio.play().then(
      () => setFailed(false),
      () => {
        // Most likely the MP3 isn't there yet.
        setFailed(true);
        setPlaying(false);
      },
    );
  }, [playing, current]);

  function go(step: number) {
    setCurrent((index) => (index + step + total) % total);
  }

  function playTrack(index: number) {
    setCurrent(index);
    setPlaying(true);
  }

  return (
    <Portal>
      <audio
        ref={audioRef}
        src={track?.src}
        onEnded={() => go(1)}
        onError={() => {
          setFailed(true);
          setPlaying(false);
        }}
      />

      <div className="fixed right-4 top-4 z-40 flex flex-col items-end gap-2">
        {/* Mini player: scrolling title on top, controls underneath. */}
        <div className="rounded-2xl bg-burgundy/95 px-2 py-2 text-cream shadow-lg backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? "Hide playlist" : "Show playlist"}
            aria-expanded={open}
            className="block w-[136px] overflow-hidden"
          >
            <span className="flex w-max whitespace-nowrap text-[11px] font-medium motion-safe:animate-[music-marquee_10s_linear_infinite]">
              <span className="pr-6">{track?.title ?? "Playlist"}</span>
              <span className="pr-6">{track?.title ?? "Playlist"}</span>
            </span>
          </button>

          <div className="mt-1.5 flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous song"
              className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-cream/15 active:scale-90"
            >
              <PrevIcon />
            </button>

            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
              aria-label={playing ? "Pause" : "Play"}
              className="grid h-9 w-9 place-items-center rounded-full bg-cream text-burgundy transition-transform hover:scale-105 active:scale-95"
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>

            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next song"
              className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-cream/15 active:scale-90"
            >
              <NextIcon />
            </button>
          </div>
        </div>

        {open && (
          <div className="w-56 overflow-hidden rounded-2xl border border-gold/20 bg-cream/95 p-2 shadow-xl backdrop-blur-sm">
            <p className="px-2 pb-1 pt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-muted">
              Playlist
            </p>

            <ul className="space-y-0.5">
              {playlist.map((item, index) => {
                const isCurrent = index === current;
                return (
                  <li key={item.src}>
                    <button
                      type="button"
                      onClick={() => playTrack(index)}
                      className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-xs transition-colors ${
                        isCurrent
                          ? "bg-burgundy/10 text-burgundy"
                          : "text-ink hover:bg-sand/70"
                      }`}
                    >
                      <span className="w-3 shrink-0 text-[10px] text-muted">
                        {index + 1}
                      </span>
                      <span className="flex-1 truncate font-medium">
                        {item.title}
                      </span>
                      {isCurrent && playing && (
                        <span aria-hidden="true" className="text-[10px]">
                          ♪
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            {failed && (
              <p className="px-2 pb-1 pt-2 text-[10px] leading-relaxed text-muted">
                No audio yet — drop your MP3s into{" "}
                <code className="text-ink">public/music/</code>.
              </p>
            )}
          </div>
        )}
      </div>
    </Portal>
  );
}
