"use client";

import { useEffect, useRef, useState } from "react";
import { Portal } from "@/components/Portal";
import { playlist } from "@/lib/config";

function NoteIcon({ playing }: { playing: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-5 w-5 ${playing ? "animate-pulse" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 18V6l10-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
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

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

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

  function playTrack(index: number) {
    setCurrent(index);
    setPlaying(true);
  }

  return (
    <Portal>
      <audio
        ref={audioRef}
        src={track?.src}
        onEnded={() => setCurrent((i) => (i + 1) % playlist.length)}
        onError={() => {
          setFailed(true);
          setPlaying(false);
        }}
      />

      <div className="fixed right-4 top-4 z-40 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close playlist" : "Open playlist"}
          aria-expanded={open}
          className="grid h-11 w-11 place-items-center rounded-full bg-burgundy text-cream shadow-lg transition-transform hover:scale-105 active:scale-95"
        >
          <NoteIcon playing={playing} />
        </button>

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

            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
              disabled={failed}
              className="mt-1 w-full rounded-xl bg-burgundy px-3 py-2 text-[11px] font-semibold text-cream transition-transform active:scale-[0.98] disabled:opacity-40"
            >
              {playing ? "Pause" : "Play"}
            </button>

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
