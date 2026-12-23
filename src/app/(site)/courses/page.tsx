import type { Metadata } from "next";
import { Suspense } from "react";
import { BookOpen } from "lucide-react";
import { db } from "@/lib/db";
import { searchCourses } from "@/lib/search";
import { parseCatalogParams } from "@/lib/catalog-params";
import { CourseCard } from "@/components/course/course-card";
import { CatalogFilters } from "@/components/catalog/filters";
import { Pagination } from "@/components/catalog/pagination";
import { EmptyState } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Course catalogue", description: "Browse courses in Vedic chanting, Stotrams, Mantras, Bhagavad Gita and Sanskrit." };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseCatalogParams(await searchParams);
  const [result, categories] = await Promise.all([
    searchCourses(filters),
    db.category.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
  ]);
  return (
    <div className="container-page py-12">
      <header className="mb-10">
        <p className="eyebrow">Catalogue</p>
        <h1 className="mt-2 font-display text-5xl font-semibold text-maroon-800">All courses</h1>
        <p className="mt-2 text-muted">{result.total} {result.total === 1 ? "course" : "courses"}{filters.q ? <> matching “<span className="text-charcoal">{filters.q}</span>”</> : null}</p>
      </header>
      <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside><Suspense><CatalogFilters categories={categories.map((c) => ({ value: c.slug, label: c.name }))} /></Suspense></aside>
        <div>
          {result.items.length === 0 ? (
            <EmptyState icon={<BookOpen />} title="No courses found" body="Try a different search term or remove some filters." />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{result.items.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          )}
          <Pagination page={result.page} pages={result.pages} basePath="/courses" params={{ ...filters, page: undefined } as Record<string, string | undefined>} />
        </div>
      </div>
    </div>
  );
}
