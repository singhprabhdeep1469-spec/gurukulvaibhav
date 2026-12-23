import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { Avatar } from "@/components/ui/misc";
import { SectionHeading } from "@/components/brand/ornaments";

export const metadata: Metadata = { title: "Our teachers" };

export default async function InstructorsPage() {
  const instructors = await db.instructor.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { courses: true } } } });
  return (
    <div className="container-page py-14">
      <SectionHeading eyebrow="Teachers" title="Guided by experienced teachers" subtitle="Each teacher brings years of study and practice in their tradition." />
      {instructors.length === 0 ? <p className="text-center text-muted">Our teachers will be introduced here soon.</p> : null}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {instructors.map((t) => (
          <Link key={t.id} href={`/instructors/${t.slug}`} className="flex gap-5 rounded-2xl border border-sand bg-parchment p-6 transition hover:border-gold-400">
            <Avatar src={t.photoUrl} name={t.name} className="size-20 text-xl" />
            <div>
              <h2 className="font-display text-2xl text-maroon-800">{t.name}</h2>
              <p className="text-sm text-muted">{t.title}</p>
              <p className="mt-2 text-xs text-saffron-700">{t.specialties.join(" · ")}</p>
              <p className="mt-2 text-xs text-muted">{t._count.courses} courses</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
