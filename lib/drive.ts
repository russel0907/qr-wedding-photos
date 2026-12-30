/**
 * Minimal Google Drive client for the wedding photo box.
 *
 * Talks to the Drive REST API directly with `fetch`, using an OAuth 2.0
 * refresh token. No `googleapis` dependency required.
 *
 * Scope: https://www.googleapis.com/auth/drive.file
 *   - non-sensitive, so no Google verification is needed
 *   - the app creates its own folder and can see everything inside it
 *   - files added manually in the Drive UI are NOT visible to the app
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

const FOLDER_NAME = "Wedding Photo Box";
const FOLDER_MIME = "application/vnd.google-apps.folder";

/** How long the gallery listing is cached in memory. */
const LIST_CACHE_MS = 10_000;

export type GalleryImage = {
  id: string;
  name: string;
  uploader: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  createdAt: string;
  size: number;
  likes: number;
  album: string | null;
};

type DriveFile = {
  id: string;
  name: string;
  description?: string;
  createdTime?: string;
  size?: string;
  appProperties?: Record<string, string>;
};

export function isDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN,
  );
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

/* ------------------------------------------------------------------ *
 * Access token — cached in module scope, refreshed before it expires
 * ------------------------------------------------------------------ */

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requireEnv("GOOGLE_CLIENT_ID"),
      client_secret: requireEnv("GOOGLE_CLIENT_SECRET"),
      refresh_token: requireEnv("GOOGLE_REFRESH_TOKEN"),
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      `Google token refresh failed: ${
        data.error_description ?? data.error ?? res.status
      }`,
    );
  }

  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };

  return cachedToken.value;
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  return fetch(url, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

/* ------------------------------------------------------------------ *
 * Folder — created on first use, then reused
 * ------------------------------------------------------------------ */

let cachedFolderId: string | null = null;

export async function getFolderId(): Promise<string> {
  if (cachedFolderId) return cachedFolderId;

  const query = `name = '${FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`;
  const searchUrl = `${DRIVE_API}/files?q=${encodeURIComponent(
    query,
  )}&pageSize=1&fields=${encodeURIComponent("files(id)")}`;

  const searchRes = await driveFetch(searchUrl);
  if (!searchRes.ok) {
    throw new Error(`Drive folder lookup failed: ${searchRes.status}`);
  }

  const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
  const existing = searchData.files?.[0]?.id;
  if (existing) {
    cachedFolderId = existing;
    return existing;
  }

  const createRes = await driveFetch(
    `${DRIVE_API}/files?fields=${encodeURIComponent("id")}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME }),
    },
  );

  if (!createRes.ok) {
    throw new Error(`Drive folder creation failed: ${createRes.status}`);
  }

  const created = (await createRes.json()) as { id?: string };
  if (!created.id) throw new Error("Drive folder creation returned no id");

  cachedFolderId = created.id;
  return created.id;
}

/* ------------------------------------------------------------------ *
 * Upload
 * ------------------------------------------------------------------ */

export async function uploadImage(params: {
  bytes: Uint8Array;
  filename: string;
  mimeType: string;
  uploader: string;
  caption: string;
  album: string;
  width: number;
  height: number;
}): Promise<GalleryImage> {
  const folderId = await getFolderId();
  const boundary = `weddingbox${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 10)}`;

  const metadata = {
    name: params.filename,
    parents: [folderId],
    description: params.caption,
    appProperties: {
      uploader: params.uploader.slice(0, 100),
      ...(params.album ? { album: params.album.slice(0, 100) } : {}),
      w: String(Math.round(params.width)),
      h: String(Math.round(params.height)),
    },
  };

  const encoder = new TextEncoder();
  const head = encoder.encode(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${params.mimeType}\r\n\r\n`,
  );
  const tail = encoder.encode(`\r\n--${boundary}--\r\n`);

  const body = new Blob([head, params.bytes as BlobPart, tail], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const fields = "id,name,description,createdTime,size,appProperties";
  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=${encodeURIComponent(
      fields,
    )}`,
    { method: "POST", body },
  );

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Drive upload failed: ${res.status} ${detail.slice(0, 200)}`);
  }

  const file = (await res.json()) as DriveFile;
  return toGalleryImage(file);
}

function toGalleryImage(file: DriveFile): GalleryImage {
  const props = file.appProperties ?? {};
  return {
    id: file.id,
    name: file.name,
    uploader: props.uploader ?? null,
    caption: file.description || null,
    width: Number(props.w) || null,
    height: Number(props.h) || null,
    createdAt: file.createdTime ?? new Date().toISOString(),
    size: Number(file.size) || 0,
    likes: Number(props.likes) || 0,
    // Older photos predate albums — fall back to the uploader's name so they
    // still group sensibly.
    album: props.album ?? props.uploader ?? null,
  };
}

/**
 * Increment or decrement a photo's like count, stored in the file's
 * `appProperties` so every guest sees the same number.
 */
export async function setLike(id: string, liked: boolean): Promise<number> {
  const metaUrl = `${DRIVE_API}/files/${encodeURIComponent(
    id,
  )}?fields=${encodeURIComponent("appProperties")}`;

  const metaRes = await driveFetch(metaUrl);
  if (!metaRes.ok) throw new Error(`Drive lookup failed: ${metaRes.status}`);

  const meta = (await metaRes.json()) as {
    appProperties?: Record<string, string>;
  };
  const props = meta.appProperties ?? {};
  const current = Number(props.likes) || 0;
  const next = Math.max(0, liked ? current + 1 : current - 1);

  // appProperties is replaced wholesale, so send the whole map back.
  const patchRes = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(id)}?fields=${encodeURIComponent("id")}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appProperties: { ...props, likes: String(next) } }),
    },
  );
  if (!patchRes.ok) throw new Error(`Drive like failed: ${patchRes.status}`);

  invalidateListCache();
  return next;
}


/* ------------------------------------------------------------------ *
 * List — cached in memory for a few seconds to keep API traffic low
 * ------------------------------------------------------------------ */

let listCache: { images: GalleryImage[]; at: number } | null = null;

export function invalidateListCache(): void {
  listCache = null;
}

export async function listImages(): Promise<GalleryImage[]> {
  if (listCache && Date.now() - listCache.at < LIST_CACHE_MS) {
    return listCache.images;
  }

  const folderId = await getFolderId();
  const images: GalleryImage[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
      fields: `nextPageToken,files(${[
        "id",
        "name",
        "description",
        "createdTime",
        "size",
        "appProperties",
      ].join(",")})`,
      pageSize: "200",
      orderBy: "createdTime desc",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await driveFetch(`${DRIVE_API}/files?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`Drive list failed: ${res.status}`);
    }

    const data = (await res.json()) as {
      files?: DriveFile[];
      nextPageToken?: string;
    };

    images.push(...(data.files ?? []).map(toGalleryImage));
    pageToken = data.nextPageToken;
  } while (pageToken);

  listCache = { images, at: Date.now() };
  return images;
}

/* ------------------------------------------------------------------ *
 * Reading image bytes
 * ------------------------------------------------------------------ */

/** Drive file ids are URL-safe base64-ish. Reject anything else. */
export function isValidFileId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{10,}$/.test(id);
}

/** Stream the full image down from Drive. */
export async function fetchImageBytes(id: string): Promise<Response> {
  return driveFetch(`${DRIVE_API}/files/${encodeURIComponent(id)}?alt=media`);
}

/**
 * Fetch Drive's own thumbnail for an image, scaled to roughly `size` px on
 * the long edge. Returns null when Drive has no thumbnail for the file.
 */
export async function fetchThumbnail(
  id: string,
  size: number,
): Promise<Response | null> {
  const metaRes = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(id)}?fields=${encodeURIComponent(
      "thumbnailLink",
    )}`,
  );
  if (!metaRes.ok) return null;

  const meta = (await metaRes.json()) as { thumbnailLink?: string };
  const link = meta.thumbnailLink;
  if (!link) return null;

  const sized = link.replace(/=s\d+$/, `=s${size}`);
  const thumbRes = await fetch(sized, { cache: "no-store" });
  return thumbRes.ok ? thumbRes : null;
}

