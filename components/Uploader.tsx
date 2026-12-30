"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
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

export function Uploader() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [name, setName] = useState("");
  const [caption, setCaption] = useState("");
  const [code, setCode] = useState("");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [codeRequired, setCodeRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [uploaded, setUploaded] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(NAME_STORAGE_KEY);
    const restored = window.setTimeout(() => {
      if (saved) setName(saved);
    }, 0);

    fetch("/api/status")
      .then((res) => res.json())
      .then((data: { configured?: boolean; codeRequired?: boolean }) => {
        setConfigured(Boolean(data.configured));
        setCodeRequired(Boolean(data.codeRequired));
      })
      .catch(() => setConfigured(false));

    return () => window.clearTimeout(restored);
  }, []);

  const addFiles = useCallback((fileList: FileList | File[] | null) => {
    if (!fileList) return;
    const incoming = Array.from(fileList).filter((file) =>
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

  if (configured === null) {
    return (
      <div className="space-y-8">
        <div className="h-36 animate-pulse rounded-3xl bg-sand/60" />
        <div className="h-48 animate-pulse rounded-3xl bg-sand/60" />
      </div>
    );
  }

  if (configured === false) {
    return (
      <div className="rounded-3xl border border-gold/20 bg-white/60 p-10 text-center backdrop-blur-sm">
        <h2 className="font-serif text-2xl text-ink">Not connected yet</h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
          Add your Google Drive credentials to <code>.env.local</code> and the
          photo box will start working.
        </p>
      </div>
    );
  }

  const overlay: Record<Status, string> = {
    ready: "bg-transparent",
    uploading: "bg-ink/60 text-cream",
    done: "bg-sage/80 text-cream",
    error: "bg-red-700/80 text-cream",
  };

  return (
    <div className="space-y-8">
      {/* Details for this upload */}
      <div className="rounded-3xl border border-gold/20 bg-white/60 p-6 backdrop-blur-sm sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              Your name
            </span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Aunty May"
              className="mt-2 w-full rounded-2xl border border-gold/25 bg-cream px-4 py-3 text-ink outline-none placeholder:text-muted/50 focus:border-gold"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              Message (optional)
            </span>
            <input
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Congratulations you two!"
              className="mt-2 w-full rounded-2xl border border-gold/25 bg-cream px-4 py-3 text-ink outline-none placeholder:text-muted/50 focus:border-gold"
            />
          </label>
        </div>

        {codeRequired && (
          <label className="mt-4 block">
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">
              Wedding code
            </span>
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="The word from your invitation"
              className="mt-2 w-full rounded-2xl border border-gold/25 bg-cream px-4 py-3 text-ink outline-none placeholder:text-muted/50 focus:border-gold"
            />
          </label>
        )}
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
        className={`rounded-3xl border-2 border-dashed p-10 text-center transition-colors ${
          dragging ? "border-gold bg-gold/10" : "border-gold/30 bg-white/40"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        {/* capture="environment" tells mobile browsers to open the rear camera. */}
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
        <p className="font-serif text-xl text-ink">Drop your photos here</p>
        <p className="mt-1 text-sm text-muted">or pick them from your device</p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="w-full rounded-full bg-gold px-7 py-3 text-sm font-medium text-cream transition-transform hover:scale-[1.02] sm:w-auto"
          >
            Open camera
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="w-full rounded-full border border-gold/40 px-7 py-3 text-sm font-medium text-ink transition-colors hover:bg-white/60 sm:w-auto"
          >
            Upload photos
          </button>
        </div>
      </div>


      {/* Queue */}
      {items.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {items.map((item) => (
            <li
              key={item.key}
              className="relative aspect-square overflow-hidden rounded-2xl border border-gold/15 bg-white/60"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.preview}
                alt={item.file.name}
                className="h-full w-full object-cover"
              />
              <span
                className={`absolute inset-0 flex items-center justify-center p-1 text-center text-[11px] font-medium ${overlay[item.status]}`}
              >
                {item.status === "uploading" && "Uploading…"}
                {item.status === "done" && "Added"}
                {item.status === "error" && (item.error ?? "Failed")}
              </span>
              {item.status !== "uploading" && (
                <button
                  type="button"
                  onClick={() => removeItem(item.key)}
                  aria-label="Remove photo"
                  className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-cream/90 text-muted transition-colors hover:bg-cream hover:text-ink"
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Action */}
      <div className="flex flex-col items-center gap-4">
        {busy && (
          <div className="w-full max-w-xs">
            <div className="h-1.5 overflow-hidden rounded-full bg-sand">
              <div
                className="h-full rounded-full bg-gold transition-all"
                style={{
                  width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%`,
                }}
              />
            </div>
            <p className="mt-2 text-center text-xs text-muted">
              Uploading {progress.done} of {progress.total}
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={!canUpload}
          onClick={startUpload}
          className="rounded-full bg-gold px-8 py-4 text-sm font-medium text-cream shadow-sm transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
        >
          {busy
            ? "Uploading…"
            : pending.length > 0
              ? `Upload ${pending.length} photo${pending.length === 1 ? "" : "s"}`
              : "Add photos first"}
        </button>

        {!name.trim() && pending.length > 0 && (
          <p className="text-xs text-muted">
            Add your name so we know who to thank.
          </p>
        )}
      </div>

      {uploaded > 0 && !busy && (
        <div className="rounded-3xl border border-sage/30 bg-sage/10 p-6 text-center">
          <p className="font-serif text-xl text-ink">
            Thank you! {uploaded} photo{uploaded === 1 ? "" : "s"} added.
          </p>
          <Link
            href="/gallery"
            className="mt-3 inline-block rounded-full border border-gold/40 px-6 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-gold hover:text-cream"
          >
            See the gallery
          </Link>
        </div>
      )}
    </div>
  );
}

