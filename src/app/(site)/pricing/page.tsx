import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/utils";
import { paymentsOpen } from "@/lib/env";
import { PricingCards } from "@/components/course/pricing-cards";
import { SectionHeading } from "@/components/brand/ornaments";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/tabs";

export const metadata: Metadata = { title: "Membership & pricing", description: "All-access membership for Vedic chanting, Stotrams, Mantras, Gita and Sanskrit courses." };

export default async function PricingPage() {
  const [plans, bundles, faqs] = await Promise.all([
    db.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.bundle.findMany({ where: { isActive: true }, include: { courses: { include: { course: { select: { title: true, slug: true } } } } } }),
    db.faq.findMany({ where: { isPublished: true, group: { in: ["Membership", "Payments"] } }, orderBy: { sortOrder: "asc" } }),
  ]);
  const open = paymentsOpen();
  return (
    <div className="container-page py-14">
      <SectionHeading eyebrow="Membership" title="Choose how you learn" subtitle="Free courses for everyone, individual courses to own, and all-access membership for the whole library." />
      <PricingCards plans={plans} paymentsOpen={open} />
      {bundles.length ? (
        <section className="mt-20">
          <h2 className="text-center font-display text-4xl text-maroon-800">Course bundles</h2>
          <div className="mx-auto mt-8 grid max-w-4xl gap-6 md:grid-cols-2">
            {bundles.map((b) => (
              <div key={b.id} className="rounded-2xl border border-sand bg-parchment p-7">
                <h3 className="font-display text-2xl text-maroon-800">{b.title}</h3>
                <p className="mt-1 text-sm text-muted">{b.description}</p>
                <ul className="mt-4 list-disc pl-5 text-sm">{b.courses.map((c) => <li key={c.courseId}><Link className="hover:text-maroon-700" href={`/courses/${c.course.slug}`}>{c.course.title}</Link></li>)}</ul>
                <p className="mt-5 flex items-baseline gap-2"><span className="font-display text-3xl">{formatPrice(b.price, b.currency)}</span>{b.compareAtPrice ? <span className="text-sm text-muted line-through">{formatPrice(b.compareAtPrice, b.currency)}</span> : null}</p>
                {open ? <Button asChild className="mt-4"><Link href={`/checkout?bundle=${b.id}`}>Buy bundle</Link></Button> : <Button className="mt-4" disabled>Opens soon</Button>}
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {faqs.length ? (
        <Accordion type="single" collapsible className="mx-auto mt-20 max-w-3xl rounded-2xl border border-sand bg-parchment px-6">
          {faqs.map((f) => (
            <AccordionItem key={f.id} value={f.id}><AccordionTrigger>{f.question}</AccordionTrigger><AccordionContent className="text-muted">{f.answer}</AccordionContent></AccordionItem>
          ))}
        </Accordion>
      ) : null}
    </div>
  );
}
