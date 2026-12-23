import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { DynamicIcon } from "@/components/brand/icon";
import { SectionHeading } from "@/components/brand/ornaments";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const categories = await db.category.findMany({
    where: { isPublished: true, parentId: null },
    orderBy: { sortOrder: "asc" },
    include: { children: { where: { isPublished: true } }, courses: { where: { status: "PUBLISHED" }, select: { title: true, slug: true, totalDurationSec: true }, orderBy: { sortOrder: "asc" } } },
  });
  return (
    <div className="container-page py-14">
      <SectionHeading eyebrow="Categories" title="Explore every stream of learning" />
      <div className="grid gap-6 md:grid-cols-2">
        {categories.map((c) => (
          <div key={c.id} className="rounded-2xl border border-sand bg-parchment p-7">
            <div className="flex items-center gap-4">
              <span className="inline-flex size-14 items-center justify-center rounded-2xl text-ivory" style={{ background: c.accentColor ?? "#7a1f1f" }}><DynamicIcon name={c.icon} className="size-7" /></span>
              <div>
                {c.nameSanskrit ? <p className="sanskrit text-lg text-saffron-700">{c.nameSanskrit}</p> : null}
                <h2 className="font-display text-3xl text-maroon-800"><Link href={`/categories/${c.slug}`}>{c.name}</Link></h2>
              </div>
            </div>
            <p className="mt-4 text-sm text-muted">{c.description}</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {c.courses.slice(0, 8).map((co) => (
                <li key={co.slug}><Link href={`/courses/${co.slug}`} className="inline-block rounded-full border border-sand bg-ivory px-3 py-1 text-xs hover:border-gold-400">{co.title}</Link></li>
              ))}
            </ul>
            <Link href={`/categories/${c.slug}`} className="mt-5 inline-block text-sm font-semibold text-saffron-700">View all {c.courses.length} courses →</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
