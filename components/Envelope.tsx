"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

const OPEN_MS = 2700;

/**
 * Set once the envelope has been opened. Module scope — the client bundle is
 * evaluated once per page load, so a hard refresh resets it and the envelope
 * plays again, while a client-side navigation back to the home page skips it
 * instead of flashing.
 */
let openedThisPageLoad = false;

type Phase = "closed" | "opening" | "open";

/**
 * Slow, symmetric curve — no abrupt start or stop, so the fade drifts in and
 * out like a film dissolve rather than snapping away.
 */
const EASE = "ease-[cubic-bezier(0.4,0,0.2,1)]";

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

  // The page starts drifting up as soon as the envelope begins to lift, and
  // finishes a beat after it's gone — so the reveal trails the dissolve
  // instead of snapping in when the overlay unmounts.
  const revealed = phase !== "closed";

  return (
    <>
      <div
        className={`flex flex-1 flex-col transition duration-[3200ms] ${EASE} delay-[300ms] motion-reduce:transition-none ${
          revealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        {children}
      </div>

      {phase !== "open" && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Paper backdrop, fades out with the envelope. */}
          <span
            className={`absolute inset-0 bg-[#f1ebe2] transition-opacity duration-[2600ms] ${EASE} motion-reduce:transition-none ${
              opening ? "opacity-0" : "opacity-100"
            }`}
          />

          <button
            type="button"
            onClick={open}
            aria-label="Open the photo box"
            className={`relative mx-auto block h-full w-full max-w-[620px] overflow-hidden shadow-[0_24px_70px_rgba(90,75,55,0.18)] will-change-transform transition duration-[2600ms] ${EASE} motion-reduce:transition-none ${
              opening ? "scale-[1.08] opacity-0" : "scale-100 opacity-100"
            }`}
          >
            <Image
              src="/envelope.jpg"
              alt=""
              fill
              unoptimized
              preload
              fetchPriority="high"
              className="object-cover"
            />

            <span
              className={`pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.34em] text-[#9b8a72] transition-opacity duration-500 ${
                opening ? "opacity-0" : "opacity-100"
              }`}
            >
              Tap to open
            </span>
          </button>
        </div>
      )}
    </>
  );
}
