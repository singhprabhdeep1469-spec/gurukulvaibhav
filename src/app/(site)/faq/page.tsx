import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { Disclosure } from "@/components/ui/disclosure";

export const metadata: Metadata = { title: "Questions", description: "Answers to common questions about studying at Gurukul." };
export const revalidate = 300;

export default async function FaqPage() {
  const faqs = await db.faq.findMany({ where: { isPublished: true }, orderBy: [{ group: "asc" }, { sortOrder: "asc" }] });
  const groups = [...new Set(faqs.map((f) => f.group))];
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) };
  return (
    <div className="container-page pb-16 pt-12 md:pt-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="text-5xl text-maroon-800 md:text-6xl">Questions</h1>
      <p className="mt-3 text-lg text-muted">Yours isn’t here? <Link href="/contact" className="font-medium text-saffron-700 underline underline-offset-4">Write to us</Link>.</p>
      {groups.map((g) => (
        <section key={g} className="mt-12 grid grid-cols-1 gap-x-16 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
          <h2 className="text-3xl text-saffron-700">{g}</h2>
          <div className="border-t border-sand">
            {faqs.filter((f) => f.group === g).map((f, i) => <Disclosure key={f.id} summary={f.question} open={i === 0}><p className="max-w-prose text-lg leading-relaxed text-muted">{f.answer}</p></Disclosure>)}
          </div>
        </section>
      ))}
    </div>
  );
}
