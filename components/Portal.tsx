"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Renders its children into <body> instead of in place.
 *
 * The landing page wraps its content in a div carrying `translate-y-0`, and any
 * `translate` value creates a containing block for `position: fixed`
 * descendants. Without this, fixed overlays size themselves to that wrapper —
 * the whole page — instead of the viewport.
 */
export function Portal({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}
