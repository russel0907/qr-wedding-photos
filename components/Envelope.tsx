"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

const OPEN_MS = 2100;

/**
 * Set once the envelope has been opened. Module scope — the client bundle is
 * evaluated once per page load, so a hard refresh resets it and the envelope
 * plays again, while a client-side navigation back to the home page skips it
 * instead of flashing.
 */
let openedThisPageLoad = false;

type Phase = "closed" | "opening" | "open";

/**
 * Slow, symmetric curve — no abrupt start or stop, so the motion drifts rather
 * than snapping.
 */
const EASE = "ease-[cubic-bezier(0.4,0,0.2,1)]";

/** Shared by everything that dissolves when the envelope opens. */
const DISSOLVE = `transition duration-[2000ms] ${EASE} motion-reduce:transition-none`;

/** One leaf of the envelope. Each is half the width and clips its own image. */
const PANEL =
  `absolute inset-y-0 w-1/2 overflow-hidden will-change-transform ` +
  `backface-hidden transition-transform duration-[2000ms] ${EASE} motion-reduce:transition-none`;

export function Envelope({ children }: { children: ReactNode }) {
  // On the very first render this is false, matching the prerendered HTML.
  // On a later client-side remount it's true, so no envelope flash.
  const [phase, setPhase] = useState<Phase>(() =>
    openedThisPageLoad ? "open" : "closed",
  );

  // Deliberately derived so it stays true across closed -> opening. Keying the
  // effect on `phase` would unlock and relock scroll on click, forcing two
  // full-page layout passes at exactly the wrong moment.
  const locked = phase !== "open";

  useEffect(() => {
    if (!locked) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);

  const open = useCallback(() => {
    openedThisPageLoad = true;
    setPhase("opening");
    window.setTimeout(() => setPhase("open"), OPEN_MS);
  }, []);

  const opening = phase === "opening";

  // The page starts drifting in as soon as the envelope begins to lift, and
  // finishes well after the doors have opened.
  const revealed = phase !== "closed";

  return (
    <>
      <div
        className={`flex flex-1 flex-col transition duration-[5200ms] ${EASE} delay-[500ms] motion-reduce:transition-none ${
          revealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        {children}
      </div>

      {phase !== "open" && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Paper backdrop, then a vignette for depth — both fade away. */}
          <span
            className={`absolute inset-0 bg-[#f1ebe2] ${DISSOLVE} ${
              opening ? "opacity-0" : "opacity-100"
            }`}
          />
          <span
            className={`absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(120,100,70,0.22)_100%)] ${DISSOLVE} ${
              opening ? "opacity-0" : "opacity-100"
            }`}
          />

          {/* The envelope itself — two leaves hinged on their outer edges. */}
          <div className="relative mx-auto h-full w-full max-w-[620px] shadow-[0_24px_70px_rgba(90,75,55,0.24)] [perspective:1200px]">
            <div className="relative h-full w-full [transform-style:preserve-3d]">
              <span
                className={`${PANEL} left-0 origin-left ${
                  opening ? "[transform:rotateY(-110deg)]" : "[transform:rotateY(0deg)]"
                }`}
              >
                <span className="absolute inset-y-0 left-0 w-[200%] backface-hidden">
                  <Image
                    src="/envelope.jpg"
                    alt=""
                    fill
                    unoptimized
                    preload
                    fetchPriority="high"
                    className="object-cover"
                  />
                </span>
              </span>

              <span
                className={`${PANEL} right-0 origin-right ${
                  opening ? "[transform:rotateY(110deg)]" : "[transform:rotateY(0deg)]"
                }`}
              >
                <span className="absolute inset-y-0 right-0 w-[200%] backface-hidden">
                  <Image
                    src="/envelope.jpg"
                    alt=""
                    fill
                    unoptimized
                    loading="eager"
                    className="object-cover"
                  />
                </span>
              </span>
            </div>

            <span
              className={`pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#d8cbb6]/70 bg-[#fbf8f2]/80 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.3em] text-[#8a7b64] backdrop-blur-sm transition-opacity duration-500 ${
                opening ? "opacity-0" : "opacity-100"
              }`}
            >
              Tap to open
            </span>
          </div>

          {/* Whole surface is the tap target. */}
          <button
            type="button"
            onClick={open}
            aria-label="Open the photo box"
            className="absolute inset-0 h-full w-full cursor-pointer focus-visible:ring-4 focus-visible:ring-gold focus-visible:ring-inset"
          />
        </div>
      )}
    </>
  );
}
