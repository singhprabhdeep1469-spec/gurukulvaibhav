import Link from "next/link";
import { Clock, PlayCircle, Users } from "lucide-react";
import { Badge, Stars } from "@/components/ui/misc";
import { CourseCover } from "@/components/course/course-cover";
import type { CourseCardData } from "@/lib/search";
import { isUpcoming } from "@/lib/upcoming";
import { formatDuration, formatPrice, LEVEL_LABEL, pluralize } from "@/lib/utils";

export function AccessBadge({ accessType, price, currency }: { accessType: string; price: number; currency: string }) {
  if (accessType === "FREE") return <Badge variant="success">Free</Badge>;
  if (accessType === "SUBSCRIPTION") return <Badge variant="gold">Members</Badge>;
  return <Badge variant="default">{formatPrice(price, currency)}</Badge>;
}

export function CourseCard({ course }: { course: CourseCardData }) {
  const instructor = course.instructors[0]?.instructor;
  const upcoming = isUpcoming(course);
  return (
    <Link href={`/courses/${course.slug}`} className="group block rounded-md">
      <CourseCover title={course.title} titleSanskrit={course.titleSanskrit} image={course.coverImage} accent={course.category.accentColor} className="rounded-md transition-transform duration-300 group-hover:-translate-y-1" />
      <div className="pt-4">
        <h3 className="font-display text-2xl leading-snug text-maroon-800 underline-offset-4 group-hover:underline">{course.title}</h3>
        {course.subtitle ? <p className="mt-1.5 text-base leading-relaxed text-muted">{course.subtitle}</p> : null}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.95rem] text-charcoal">
          {upcoming ? <Badge>Coming soon</Badge> : <AccessBadge accessType={course.accessType} price={course.price} currency={course.currency} />}
          <span>{LEVEL_LABEL[course.level]}</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><PlayCircle className="size-4 text-saffron-700" />{pluralize(course.lessonCount, "lesson")}{upcoming ? " planned" : ""}</span>
          {!upcoming && course.totalDurationSec > 0 ? <span className="inline-flex items-center gap-1.5"><Clock className="size-4 text-saffron-700" />{formatDuration(course.totalDurationSec)}</span> : null}
          {!upcoming && course.enrollmentCount > 0 ? <span className="inline-flex items-center gap-1.5"><Users className="size-4 text-saffron-700" />{course.enrollmentCount}</span> : null}
          {course.ratingCount > 0 ? <span className="inline-flex items-center gap-1.5">{course.ratingAverage.toFixed(1)}<Stars value={course.ratingAverage} />({course.ratingCount})</span> : null}
        </div>
        {instructor ? <p className="mt-3 border-t border-sand pt-3 text-base text-charcoal">Taught by {instructor.name}</p> : null}
      </div>
    </Link>
  );
}
