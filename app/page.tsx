import { Envelope } from "@/components/Envelope";
import { Gallery } from "@/components/Gallery";
import { Hero } from "@/components/Hero";

export default function Home() {
  return (
    <Envelope>
      <main className="flex flex-1 flex-col bg-cream">
        <Hero />

        <section className="mx-auto w-full max-w-4xl px-4 py-4">
          <Gallery
            columns="columns-2 gap-2 sm:gap-3"
            skeleton="grid grid-cols-2 gap-2 sm:gap-3"
            showSummary={false}
          />
        </section>
      </main>
    </Envelope>
  );
}
