import type { Metadata } from "next";
import { db } from "@/lib/db";
import { searchCourses, searchUpcoming } from "@/lib/search";
import { parseCatalogParams } from "@/lib/catalog-params";
import { getStreams } from "@/lib/streams";
import { pluralize } from "@/lib/utils";
import { CatalogFilters } from "@/components/catalog/filters";
import { CourseResults } from "@/components/catalog/course-results";
import { Pagination } from "@/components/catalog/pagination";

export const metadata: Metadata = { title: "Courses", description: "Courses in Vedic chanting, Stotrams, Mantras, the Bhagavad Gita and Sanskrit, open now and in preparation." };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseCatalogParams(await searchParams);
  const [result, matches, streams, openCount] = await Promise.all([searchCourses(filters), searchUpcoming(filters), getStreams(), db.course.count({ where: { status: "PUBLISHED" } })]);
  const upcoming = result.page > 1 ? [] : matches;
  const filtered = Boolean(filters.q || filters.category || filters.level || filters.price || filters.duration || filters.instructor);
  const count = result.total + matches.length;
  return (
    <div className="container-page pb-10 pt-12 md:pt-16">
      <header>
        <h1 className="text-5xl text-maroon-800 md:text-6xl">Courses</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted" role="status">
          {filtered
            ? `${pluralize(count, "course")} ${count === 1 ? "matches" : "match"}${filters.q ? ` “${filters.q}”` : " your choice"}.`
            : openCount > 0
              ? `${pluralize(openCount, "course")} open, and ${matches.length} more in preparation.`
              : `${pluralize(matches.length, "course")} in preparation. None is open yet. Open any of them to see what it will cover.`}
        </p>
      </header>
      <div className="mb-12 mt-7">
        <CatalogFilters basePath="/courses" filters={filters} streams={streams.map((c) => ({ value: c.slug, label: c.name }))} hasOpen={openCount > 0} />
      </div>
      <CourseResults open={result.items} upcoming={upcoming} group>
        <Pagination page={result.page} pages={result.pages} basePath="/courses" params={{ ...filters, page: undefined } as Record<string, string | undefined>} />
      </CourseResults>
    </div>
  );
}
