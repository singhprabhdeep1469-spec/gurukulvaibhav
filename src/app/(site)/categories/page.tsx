import type { Metadata } from "next";
import { getStreams } from "@/lib/streams";
import { SectionHeading } from "@/components/brand/ornaments";
import { StreamBundle } from "@/components/course/stream-leaf";

export const metadata: Metadata = { title: "Streams of study", description: "Vedic chanting, Stotrams, the Bhagavad Gita, Mantras and Sanskrit: the streams of study at Gurukul." };

export default async function CategoriesPage() {
  const streams = await getStreams();
  return (
    <div className="container-page pb-16 pt-12 md:pt-16">
      <h1 className="sr-only">Streams of study</h1>
      <SectionHeading title="Streams of study" subtitle="Begin with the one that calls you." />
      <StreamBundle streams={streams} />
    </div>
  );
}
