import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { searchCourses, searchUpcoming } from "@/lib/search";
import { parseCatalogParams } from "@/lib/catalog-params";
import { DEFAULT_ACCENT, inkOn } from "@/lib/colour";
import { getStreams } from "@/lib/streams";
import { cn } from "@/lib/utils";
import { CatalogFilters } from "@/components/catalog/filters";
import { CourseResults } from "@/components/catalog/course-results";
import { Pagination } from "@/components/catalog/pagination";
import { streamCount } from "@/components/course/stream-leaf";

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
  const [result, matches, streams] = await Promise.all([searchCourses(filters), searchUpcoming(filters), getStreams()]);
  const stream = streams.find((s) => s.id === category.id);
  const bg = category.accentColor ?? DEFAULT_ACCENT;
  const dark = inkOn(bg) === "dark";
  const total = (stream?.open ?? 0) + (stream?.upcoming ?? 0);
  return (
    <>
      <section style={{ background: bg }} className={dark ? "text-maroon-900" : "text-ivory"}>
        <div className="container-page py-12 md:py-20">
          <p className="text-base"><Link href="/courses" className="underline underline-offset-4">All courses</Link></p>
          {category.nameSanskrit ? <p lang="sa" className="mt-5 font-display text-[2.7rem] leading-[1.45] md:text-7xl md:leading-[1.4]">{category.nameSanskrit}</p> : null}
          <h1 className={cn("text-3xl md:text-4xl", !category.nameSanskrit && "mt-5")}>{category.name}</h1>
          {category.description ? <p className="mt-4 max-w-2xl text-lg leading-relaxed md:text-xl">{category.description}</p> : null}
          {stream ? <p className="mt-5 text-lg font-semibold">{streamCount(stream)}</p> : null}
        </div>
      </section>
      <div className="container-page pb-10 pt-10">
        {total > 6 ? <div className="mb-12"><CatalogFilters basePath={`/categories/${slug}`} filters={filters} hasOpen={Boolean(stream?.open)} /></div> : null}
        <CourseResults open={result.items} upcoming={result.page > 1 ? [] : matches}>
          <Pagination page={result.page} pages={result.pages} basePath={`/categories/${slug}`} params={{ q: filters.q, level: filters.level, price: filters.price, duration: filters.duration, sort: filters.sort }} />
        </CourseResults>
      </div>
    </>
  );
}
