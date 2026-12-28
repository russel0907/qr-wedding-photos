import type { Metadata } from "next";
import Link from "next/link";
import { coupleLabel } from "@/lib/config";

export const metadata: Metadata = {
  title: `Privacy — ${coupleLabel}`,
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16">
      <h1 className="font-serif text-3xl text-ink sm:text-4xl">Privacy</h1>
      <p className="mt-2 text-sm text-muted">
        How {coupleLabel}&apos;s wedding photo box handles your photos.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-muted">
        <section>
          <h2 className="font-serif text-xl text-ink">What we collect</h2>
          <p className="mt-2">
            The photos you choose to upload, the name you type so we know who to
            thank, and the optional message you add. Nothing else — there are no
            accounts, no passwords, and no analytics or tracking cookies.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl text-ink">Where it goes</h2>
          <p className="mt-2">
            Every photo is stored in a Google Drive folder owned by the couple.
            Images are resized in your browser before upload so the original
            file on your device is never sent.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl text-ink">Who can see it</h2>
          <p className="mt-2">
            The gallery is public to anyone who has the link. Please only upload
            photos you&apos;re happy for other guests to see.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl text-ink">Removing a photo</h2>
          <p className="mt-2">
            Ask the couple and they can delete it from the Drive folder — it
            disappears from the gallery within a few seconds.
          </p>
        </section>
      </div>

      <Link
        href="/"
        className="mt-12 inline-block rounded-full border border-gold/40 px-6 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-gold hover:text-cream"
      >
        Back to the photo box
      </Link>
    </main>
  );
}
