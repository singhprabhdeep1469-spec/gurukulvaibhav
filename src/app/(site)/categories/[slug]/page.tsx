import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { searchCourses } from "@/lib/search";
import { parseCatalogParams } from "@/lib/catalog-params";
import { CourseCard } from "@/components/course/course-card";
import { CatalogFilters } from "@/components/catalog/filters";
import { Pagination } from "@/components/catalog/pagination";
import { DynamicIcon } from "@/components/brand/icon";
import { Mandala } from "@/components/brand/ornaments";
import { EmptyState } from "@/components/ui/misc";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await db.category.findUnique({ where: { slug: (await params).slug } });
  return c ? { title: `${c.name} courses`, description: c.description ?? undefined, alternates: { canonical: `/categories/${c.slug}` } } : { title: "Not found" };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = await db.category.findUnique({ where: { slug } });
  if (!category || !category.isPublished) notFound();
  const filters = { ...parseCatalogParams(await searchParams), category: slug };
  const result = await searchCourses(filters);
  return (
    <>
      <section className="relative overflow-hidden text-ivory" style={{ background: category.accentColor ?? "#5c1616" }}>
        <Mandala className="absolute -right-32 -top-32 size-[520px] text-ivory/10" />
        <div className="container-page relative py-16">
          <DynamicIcon name={category.icon} className="size-9 text-gold-300" />
          {category.nameSanskrit ? <p className="sanskrit mt-4 text-3xl text-gold-300">{category.nameSanskrit}</p> : null}
          <h1 className="font-display text-5xl font-semibold">{category.name}</h1>
          {category.description ? <p className="mt-3 max-w-2xl text-ivory/80">{category.description}</p> : null}
        </div>
      </section>
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[240px_1fr]">
        <aside><Suspense><CatalogFilters categories={[]} hideCategory /></Suspense></aside>
        <div>
          <p className="mb-5 text-sm text-muted">{result.total} courses</p>
          {result.items.length ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{result.items.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          ) : (
            <EmptyState title="No courses match" body="Try removing some filters." />
          )}
          <Pagination page={result.page} pages={result.pages} basePath={`/categories/${slug}`} params={{ q: filters.q, level: filters.level, price: filters.price, duration: filters.duration, sort: filters.sort }} />
        </div>
      </div>
    </>
  );
}
