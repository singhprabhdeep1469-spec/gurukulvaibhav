import Link from "next/link";
import { Clock, PlayCircle, Users } from "lucide-react";
import { Badge, Stars } from "@/components/ui/misc";
import { CourseCover } from "@/components/course/course-cover";
import type { CourseCardData } from "@/lib/search";
import { formatDuration, formatPrice, LEVEL_LABEL } from "@/lib/utils";

export function AccessBadge({ accessType, price, currency }: { accessType: string; price: number; currency: string }) {
  if (accessType === "FREE") return <Badge variant="success">Free</Badge>;
  if (accessType === "SUBSCRIPTION") return <Badge variant="gold">Members</Badge>;
  return <Badge variant="default">{formatPrice(price, currency)}</Badge>;
}

export function CourseCard({ course }: { course: CourseCardData }) {
  const instructor = course.instructors[0]?.instructor;
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-sand bg-parchment transition-all hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-[0_18px_40px_-24px_rgba(122,31,31,0.45)]"
    >
      <div className="relative overflow-hidden">
        <CourseCover title={course.title} titleSanskrit={course.titleSanskrit} image={course.coverImage} seed={course.slug} className="transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <AccessBadge accessType={course.accessType} price={course.price} currency={course.currency} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-saffron-700">{course.category.name}</p>
        <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug text-maroon-800 group-hover:text-maroon-600">{course.title}</h3>
        {course.subtitle ? <p className="mt-1.5 line-clamp-2 text-sm text-muted">{course.subtitle}</p> : null}
        <div className="mt-auto pt-4">
          {course.ratingCount > 0 ? (
            <div className="mb-3 flex items-center gap-1.5 text-xs text-muted">
              <span className="font-semibold text-charcoal">{course.ratingAverage.toFixed(1)}</span>
              <Stars value={course.ratingAverage} />
              <span>({course.ratingCount})</span>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{formatDuration(course.totalDurationSec)}</span>
            <span className="inline-flex items-center gap-1"><PlayCircle className="size-3.5" />{course.lessonCount} lessons</span>
            <span>{LEVEL_LABEL[course.level]}</span>
            {course.enrollmentCount > 0 ? <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{course.enrollmentCount}</span> : null}
          </div>
          {instructor ? (
            <div className="mt-4 flex items-center gap-2 border-t border-sand pt-3 text-sm text-charcoal">
              <span className="inline-flex size-7 items-center justify-center rounded-full bg-cream font-display text-sm text-maroon-700">{instructor.name[0]}</span>
              {instructor.name}
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
