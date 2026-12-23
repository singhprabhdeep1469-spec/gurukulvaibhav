import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { UPCOMING } from "@/lib/upcoming";
import { ContactForm } from "@/components/forms/contact-form";

export const metadata: Metadata = { title: "Contact", description: "Write to Gurukul about a course, or a text you would like to study." };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ course?: string | string[] }> }) {
  const { course: slug } = await searchParams;
  const [g, course] = await Promise.all([
    getSetting("site.general"),
    typeof slug === "string" ? db.course.findFirst({ where: { slug: slug.slice(0, 80), ...UPCOMING }, select: { title: true } }) : null,
  ]);
  return (
    <div className="container-page grid grid-cols-1 gap-10 pb-16 pt-12 md:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-20">
      <div>
        <h1 className="text-5xl text-maroon-800 md:text-6xl">Write to us</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">
          {course ? `Leave your name and email, and we will know to write to you when ${course.title} opens.` : "Ask about a course, or tell us which text you would like to study."}
        </p>
        <ul className="mt-8 space-y-4 text-lg">
          {g.contactEmail ? <li className="flex items-center gap-3"><Mail className="size-5 text-saffron-700" /><a href={`mailto:${g.contactEmail}`} className="underline underline-offset-4">{g.contactEmail}</a></li> : null}
          {g.contactPhone ? <li className="flex items-center gap-3"><Phone className="size-5 text-saffron-700" />{g.contactPhone}</li> : null}
          {g.address ? <li className="flex items-center gap-3"><MapPin className="size-5 text-saffron-700" />{g.address}</li> : null}
        </ul>
      </div>
      <ContactForm
        key={course?.title ?? "general"}
        subject={course ? `Tell me when ${course.title} opens` : undefined}
        message={course ? `Please let me know when ${course.title} opens.` : undefined}
      />
    </div>
  );
}
