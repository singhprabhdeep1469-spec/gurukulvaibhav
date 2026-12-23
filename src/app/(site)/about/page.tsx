import type { Metadata } from "next";
import Link from "next/link";
import { getSetting } from "@/lib/settings";
import { getStreams } from "@/lib/streams";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/brand/ornaments";
import { TempleDawn } from "@/components/brand/temple";
import { StreamBundle } from "@/components/course/stream-leaf";

export const metadata: Metadata = { title: "About", description: "What Gurukul is for, and how its courses in chanting, scripture and Sanskrit are arranged." };
export const revalidate = 300;

export default async function AboutPage() {
  const [about, why, streams] = await Promise.all([getSetting("about.page"), getSetting("home.why"), getStreams()]);
  const [lead, ...rest] = about.body.split(/\n{2,}/).filter(Boolean);
  return (
    <>
      <section className="container-page grid grid-cols-1 gap-x-16 gap-y-10 pb-16 pt-12 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <p lang="sa" className="font-display text-3xl leading-normal text-saffron-700 md:text-4xl">गुरुकुलम्</p>
          <h1 className="mt-1 text-5xl text-maroon-800 md:text-6xl">{about.title}</h1>
          <p className="mt-6 text-xl leading-relaxed text-charcoal">{lead}</p>
          {rest.map((p, i) => <p key={i} className="mt-4 text-lg leading-relaxed text-muted">{p}</p>)}
        </div>
        <div className="dawn-sky relative h-80 overflow-hidden rounded-md md:h-[30rem]"><TempleDawn className="absolute bottom-0 left-1/2 h-full w-[70rem] -ml-[45.5rem]" /></div>
      </section>

      <section className="bg-maroon-800 py-16 text-ivory md:py-24">
        <figure className="container-page">
          <p lang="sa" className="sanskrit text-[1.6rem] leading-[1.95] text-gold-300 md:text-4xl md:leading-[1.9]">ॐ सह नाववतु । सह नौ भुनक्तु ।<br />सह वीर्यं करवावहै ।<br />तेजस्वि नावधीतमस्तु मा विद्विषावहै ॥</p>
          <p className="sanskrit mt-5 max-w-3xl text-lg italic leading-relaxed text-ivory/85 md:text-xl">oṁ saha nāvavatu | saha nau bhunaktu | saha vīryaṁ karavāvahai | tejasvi nāvadhītam astu mā vidviṣāvahai ||</p>
          <figcaption className="mt-6 max-w-2xl text-lg leading-relaxed text-ivory/85">The Shanti mantra that teacher and student recite together before they begin, from the Taittiriya Upanishad.</figcaption>
        </figure>
      </section>

      <section className="container-page py-16 md:py-24">
        <SectionHeading title="How we think about teaching" />
        <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
          {why.map((w) => (
            <div key={w.title} className="border-t border-gold-500 pt-4"><h3 className="text-2xl text-maroon-800">{w.title}</h3><p className="mt-2 text-lg leading-relaxed text-muted">{w.body}</p></div>
          ))}
        </div>
      </section>

      <section className="bg-cream py-16 md:py-24">
        <div className="container-page">
          <SectionHeading title="What you can study" />
          <StreamBundle streams={streams} />
          <div className="mt-14"><Button asChild size="lg" variant="maroon"><Link href="/courses">See all the courses</Link></Button></div>
        </div>
      </section>
    </>
  );
}
