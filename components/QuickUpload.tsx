"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Portal } from "@/components/Portal";
import { photoSettings } from "@/lib/config";
import { resizeImage } from "@/lib/resize";

type Status = "ready" | "uploading" | "done" | "error";

type QueueItem = {
  key: string;
  file: File;
  preview: string;
  status: Status;
  error?: string;
};

const CONCURRENCY = 2;
const NAME_STORAGE_KEY = "wedding-box-uploader-name";

function extensionFor(type: string): string {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

async function runPool<T>(
  entries: T[],
  worker: (entry: T) => Promise<void>,
  limit: number,
): Promise<void> {
  const queue = [...entries];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      await worker(next);
    }
  });
  await Promise.all(runners);
}

export function QuickUpload() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState("");
  const [caption, setCaption] = useState("");
  const [album, setAlbum] = useState("");
  const [code, setCode] = useState("");
  const [codeRequired, setCodeRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [uploaded, setUploaded] = useState(0);

  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(NAME_STORAGE_KEY);
    const restored = window.setTimeout(() => {
      if (saved) setName(saved);
    }, 0);

    fetch("/api/status")
      .then((res) => res.json())
      .then((data: { codeRequired?: boolean }) => {
        setCodeRequired(Boolean(data.codeRequired));
      })
      .catch(() => setCodeRequired(false));

    return () => window.clearTimeout(restored);
  }, []);

  const addFiles = useCallback((list: FileList | File[] | null) => {
    if (!list) return;
    const incoming = Array.from(list).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (!incoming.length) return;

    setItems((prev) => [
      ...prev,
      ...incoming.map((file) => ({
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file),
        status: "ready" as const,
      })),
    ]);
    setUploaded(0);
    setSheetOpen(true);
  }, []);

  function removeItem(key: string) {
    setItems((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((item) => item.key !== key);
    });
  }

  const pending = items.filter(
    (item) => item.status === "ready" || item.status === "error",
  );
  const canUpload = pending.length > 0 && name.trim().length > 0 && !busy;

  async function startUpload() {
    if (!canUpload) return;

    window.localStorage.setItem(NAME_STORAGE_KEY, name.trim());

    setBusy(true);
    setUploaded(0);
    setProgress({ done: 0, total: pending.length });

    await runPool(
      pending,
      async (item) => {
        setItems((prev) =>
          prev.map((row) =>
            row.key === item.key
              ? { ...row, status: "uploading", error: undefined }
              : row,
          ),
        );

        try {
          const resized = await resizeImage(
            item.file,
            photoSettings.maxDimension,
            photoSettings.jpegQuality,
          );

          const form = new FormData();
          const base = item.file.name.replace(/\.[^.]+$/, "") || "photo";
          form.append(
            "photo",
            resized.blob,
            `${base}.${extensionFor(resized.blob.type)}`,
          );
          form.append("uploader", name.trim());
          form.append("caption", caption.trim());
          form.append("album", album.trim());
          form.append("width", String(resized.width));
          form.append("height", String(resized.height));

          const res = await fetch("/api/upload", {
            method: "POST",
            headers: code.trim() ? { "x-upload-code": code.trim() } : undefined,
            body: form,
          });

          const data = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) throw new Error(data.error ?? "Upload failed");

          setItems((prev) =>
            prev.map((row) =>
              row.key === item.key ? { ...row, status: "done" } : row,
            ),
          );
          setUploaded((count) => count + 1);
          window.dispatchEvent(new Event("wedding-photo-added"));
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Upload failed";
          setItems((prev) =>
            prev.map((row) =>
              row.key === item.key
                ? { ...row, status: "error", error: message }
                : row,
            ),
          );
        } finally {
          setProgress((current) => ({ ...current, done: current.done + 1 }));
        }
      },
      CONCURRENCY,
    );

    setBusy(false);
  }

  const overlay: Record<Status, string> = {
    ready: "bg-transparent",
    uploading: "bg-ink/60 text-cream",
    done: "bg-sage/80 text-cream",
    error: "bg-red-700/80 text-cream",
  };

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          addFiles(event.target.files);
          event.target.value = "";
        }}
      />
      {/* capture="environment" opens the rear camera on mobile. */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          addFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <div data-reveal="3" className="mt-6 flex flex-row gap-3">
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          className="flex-1 whitespace-nowrap rounded-xl bg-burgundy px-4 py-3.5 text-sm font-semibold text-cream shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          Open camera
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex-1 whitespace-nowrap rounded-xl border border-white/40 bg-white/10 px-4 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 active:scale-[0.98]"
        >
          Upload photos
        </button>
      </div>

      {sheetOpen && (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl bg-cream p-6 text-left shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h2 className="font-serif text-2xl text-ink">Add your photos</h2>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close"
                  className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-full text-xl text-muted transition-colors hover:bg-sand hover:text-ink"
                >
                  ×
                </button>
              </div>

              <label className="mt-5 block">
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                  Your name
                </span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Aunty May"
                  className="mt-2 w-full rounded-2xl border border-gold/25 bg-white px-4 py-3 text-ink outline-none placeholder:text-muted/50 focus:border-gold"
                />
              </label>

              <label className="mt-3 block">
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                  Album name (optional)
                </span>
                <input
                  value={album}
                  onChange={(event) => setAlbum(event.target.value)}
                  placeholder={name.trim() || "Aunty May"}
                  className="mt-2 w-full rounded-2xl border border-gold/25 bg-white px-4 py-3 text-ink outline-none placeholder:text-muted/50 focus:border-gold"
                />
                <span className="mt-1.5 block text-[11px] text-muted">
                  Groups these photos together. Leave blank to use your name.
                </span>
              </label>

              <label className="mt-3 block">
                <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                  Message (optional)
                </span>
                <input
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="Congratulations you two!"
                  className="mt-2 w-full rounded-2xl border border-gold/25 bg-white px-4 py-3 text-ink outline-none placeholder:text-muted/50 focus:border-gold"
                />
              </label>

              {codeRequired && (
                <label className="mt-3 block">
                  <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
                    Wedding code
                  </span>
                  <input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="The word from your invitation"
                    className="mt-2 w-full rounded-2xl border border-gold/25 bg-white px-4 py-3 text-ink outline-none placeholder:text-muted/50 focus:border-gold"
                  />
                </label>
              )}


              <ul className="mt-5 grid max-h-44 grid-cols-4 gap-2 overflow-y-auto">
                {items.map((item) => (
                  <li
                    key={item.key}
                    className="relative aspect-square overflow-hidden rounded-xl border border-gold/15 bg-white"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.preview}
                      alt={item.file.name}
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={`absolute inset-0 grid place-items-center p-1 text-center text-[10px] font-medium ${overlay[item.status]}`}
                    >
                      {item.status === "uploading" && "…"}
                      {item.status === "done" && "Added"}
                      {item.status === "error" && (item.error ?? "Failed")}
                    </span>
                    {item.status !== "uploading" && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        aria-label="Remove photo"
                        className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-cream/90 text-xs text-muted transition-colors hover:text-ink"
                      >
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              {busy && (
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-sand">
                  <div
                    className="h-full rounded-full bg-gold transition-all"
                    style={{
                      width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%`,
                    }}
                  />
                </div>
              )}

              <button
                type="button"
                disabled={!canUpload}
                onClick={startUpload}
                className="mt-5 w-full rounded-full bg-burgundy px-6 py-3.5 text-sm font-semibold text-cream shadow-sm transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
              >
                {busy
                  ? `Uploading ${progress.done}/${progress.total}`
                  : `Upload ${pending.length} photo${pending.length === 1 ? "" : "s"}`}
              </button>

              {!name.trim() && pending.length > 0 && (
                <p className="mt-3 text-center text-xs text-muted">
                  Add your name so we know who to thank.
                </p>
              )}

              {uploaded > 0 && !busy && (
                <p className="mt-3 text-center text-sm text-sage">
                  Thank you! {uploaded} photo{uploaded === 1 ? "" : "s"} added.
                </p>
              )}
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}

