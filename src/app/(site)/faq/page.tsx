import type { Metadata } from "next";
import { db } from "@/lib/db";
import { SectionHeading } from "@/components/brand/ornaments";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/tabs";

export const metadata: Metadata = { title: "Frequently asked questions" };

export default async function FaqPage() {
  const faqs = await db.faq.findMany({ where: { isPublished: true }, orderBy: [{ group: "asc" }, { sortOrder: "asc" }] });
  const groups = [...new Set(faqs.map((f) => f.group))];
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) };
  return (
    <div className="container-page py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SectionHeading eyebrow="Help" title="Frequently asked questions" />
      <div className="mx-auto max-w-3xl space-y-10">
        {groups.map((g) => (
          <section key={g}>
            <h2 className="mb-3 font-display text-2xl text-maroon-800">{g}</h2>
            <Accordion type="multiple" className="rounded-2xl border border-sand bg-parchment px-6">
              {faqs.filter((f) => f.group === g).map((f) => (
                <AccordionItem key={f.id} value={f.id}><AccordionTrigger>{f.question}</AccordionTrigger><AccordionContent className="leading-relaxed text-muted">{f.answer}</AccordionContent></AccordionItem>
              ))}
            </Accordion>
          </section>
        ))}
      </div>
    </div>
  );
}
