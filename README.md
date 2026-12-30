# Wedding Box

A wedding photo-sharing site. Guests upload their pictures from their phones
and every photo lands in one shared gallery — backed by a Google Drive folder
the couple owns.

## Stack

- **Next.js 16** (App Router, `cacheComponents` enabled)
- **React 19**
- **Tailwind CSS v4** (CSS-first `@theme`)
- **TypeScript**
- **Google Drive** as the only storage — no database, no `googleapis` package

## Quick start

```bash
npm run dev
```

Open http://localhost:3000. Without Drive credentials the site still runs — the
upload and gallery pages just say "Not connected yet".

## Connecting Google Drive (one-time, ~5 minutes)

1. Go to https://console.cloud.google.com and create a project.
2. **APIs & Services → Library** → enable **Google Drive API**.
3. **OAuth consent screen** → External → fill in app name and your email.
4. Add the scope `https://www.googleapis.com/auth/drive.file`.
5. **Publish the app** (Publishing status → *In production*).
   This matters: while the app is in "Testing", Google expires the refresh
   token every 7 days.
6. **Credentials → Create OAuth client ID** → Web application, with the
   authorised redirect URI `http://localhost:4321/oauth2callback`.
7. Copy `.env.local.example` to `.env.local` and paste in the client id and
   secret, then:

```bash
node --env-file=.env.local scripts/google-auth.mjs
```

Approve access in the browser, then paste the printed token into `.env.local`:

```
GOOGLE_REFRESH_TOKEN=...
```

Restart `npm run dev`. The app creates a **Wedding Photo Box** folder in Drive
on the first upload.

### Why `drive.file` and not a service account?

Service accounts have no Drive storage quota, so uploads fail with
`storageQuotaExceeded`. The `drive.file` scope is non-sensitive (no Google
verification needed) and lets the app create and manage its own folder.

**Trade-off:** photos dragged into the folder manually in the Drive UI will not
show in the gallery — only photos uploaded through the site do.

## Project structure

```
app/
├─ layout.tsx            Fonts + metadata
├─ page.tsx              Landing page: names, date, upload CTA
├─ globals.css           Tailwind theme tokens
├─ gallery/page.tsx      Shared gallery
└─ api/
   ├─ status/route.ts    GET  — is Drive connected / is a code needed
   ├─ images/route.ts    GET  — list all photos
   ├─ upload/route.ts    POST — store one photo in Drive
   ├─ thumb/[id]/route.ts  GET — cached grid thumbnail
   └─ image/[id]/route.ts  GET — cached full image
components/
├─ Envelope.tsx          Wax-sealed envelope gate on the landing page
├─ QuickUpload.tsx       Camera / upload buttons + sheet
├─ Portal.tsx            Renders overlays into <body>
└─ Gallery.tsx           Masonry grid + lightbox
public/
└─ envelope.png          Envelope artwork shown before the site opens
lib/
├─ config.ts             Wedding details + photo settings
├─ drive.ts              Drive REST client (fetch + OAuth refresh token)
└─ resize.ts             Browser-side image downscaling
scripts/
└─ google-auth.mjs       One-time refresh token helper
```

## Editing the wedding details

Everything shown on the site comes from `lib/config.ts`:

```ts
export const wedding = {
  first: "Amara",
  second: "Zayn",
  dateShort: "12 · 06 · 2027",
  venue: "The Old Barn, Somerset",
} as const;
```

Photo handling lives in the same file:

```ts
export const photoSettings = {
  maxDimension: 2048,      // longest edge after resizing
  jpegQuality: 0.85,
  maxFileBytes: 4 * 1024 * 1024,
} as const;
```

## How a photo travels

1. Guest taps Open camera or Upload photos on the home page.
2. The browser shrinks each one to `maxDimension` on a canvas, which also
   converts iPhone HEIC into plain JPEG.
3. `POST /api/upload` pushes it into the Drive folder. Uploader name and
   dimensions go into `appProperties`, the message into `description`.
4. `GET /api/images` lists the folder — cached for 10 s in memory.
5. Thumbnails and full images are proxied through `/api/thumb/[id]` and
   `/api/image/[id]` with `Cache-Control: immutable`, so Vercel's edge serves
   them after the first request instead of hammering the Drive API.

Deleting a photo is just deleting it in the Drive UI — the gallery picks that
up on its next refresh.

## Optional upload code

Set `WEDDING_UPLOAD_CODE` in `.env.local` and guests must type that word before
uploading. Leave it blank to keep the photo box open.

## Deploying

```bash
vercel --prod
```

Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` (and
optionally `WEDDING_UPLOAD_CODE`) in the Vercel project's environment variables.

## Privacy

`app/layout.tsx` sets `robots: { index: false, follow: false }` so the site
stays out of search engines.
