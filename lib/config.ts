/**
 * Single place to edit the wedding details shown across the site.
 */
export const wedding = {
  first: "Russel",
  second: "Ivy",
  dateShort: "12.12.2026",
} as const;

export const coupleLabel = `${wedding.first} & ${wedding.second}`;

export const monogram = `${wedding.first.charAt(0)} & ${wedding.second.charAt(0)}`;

/**
 * Floating playlist. Drop MP3 files into `public/music/` and list them here —
 * the filenames must match the `src` values.
 */
export const playlist = [
  { title: "Terbuang Dalam Waktu", src: "/music/terbuang-dalam-waktu.mp3" },
  { title: "Bersenja Gurau", src: "/music/bersenja-gurau.mp3" },
  { title: "Saat Bahagia", src: "/music/saat-bahagia.mp3" },
  { title: "Sisa Rasa", src: "/music/sisa-rasa.mp3" },
];

/**
 * How guest photos are processed in the browser before upload.
 * Raise `maxDimension` if you want larger files for printing.
 */
export const photoSettings = {
  /** Longest edge, in px, that a photo is shrunk down to. */
  maxDimension: 2048,
  /** JPEG quality 0-1. */
  jpegQuality: 0.85,
  /** Server-side ceiling. Keep under Vercel's 4.5 MB request body limit. */
  maxFileBytes: 4 * 1024 * 1024,
} as const;
