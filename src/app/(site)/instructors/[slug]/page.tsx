import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { courseCardInclude } from "@/lib/search";
import { CourseCard } from "@/components/course/course-card";
import { Avatar, Badge } from "@/components/ui/misc";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await db.instructor.findUnique({ where: { slug: (await params).slug } });
  return t ? { title: t.name, description: t.bio?.slice(0, 160) } : { title: "Not found" };
}

export default async function InstructorPage({ params }: Props) {
  const t = await db.instructor.findUnique({ where: { slug: (await params).slug } });
  if (!t || !t.isActive) notFound();
  const courses = await db.course.findMany({ where: { status: "PUBLISHED", instructors: { some: { instructorId: t.id } } }, include: courseCardInclude, orderBy: { sortOrder: "asc" } });
  const students = courses.reduce((s, c) => s + c.enrollmentCount, 0);
  return (
    <div className="container-page py-14">
      <div className="grid gap-10 md:grid-cols-[260px_1fr]">
        <div className="text-center md:text-left">
          <Avatar src={t.photoUrl} name={t.name} className="mx-auto size-40 text-4xl ring-4 ring-gold-300/50 md:mx-0" />
          <div className="mt-6 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-cream p-3"><p className="font-display text-3xl text-maroon-700">{courses.length}</p><p className="text-xs text-muted">Courses</p></div>
            <div className="rounded-xl bg-cream p-3"><p className="font-display text-3xl text-maroon-700">{students}</p><p className="text-xs text-muted">Students</p></div>
          </div>
        </div>
        <div>
          <p className="eyebrow">Teacher</p>
          <h1 className="mt-2 font-display text-5xl font-semibold text-maroon-800">{t.name}</h1>
          <p className="mt-1 text-lg text-muted">{t.title}{t.lineage ? ` · ${t.lineage}` : ""}</p>
          <div className="mt-4 flex flex-wrap gap-2">{t.specialties.map((s) => <Badge key={s}>{s}</Badge>)}{t.languages.map((l) => <Badge key={l} variant="outline">{l}</Badge>)}</div>
          {t.bio ? <div className="prose-gurukul mt-6 max-w-2xl">{t.bio.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div> : null}
        </div>
      </div>
      <h2 className="mt-16 font-display text-3xl text-maroon-800">Courses by {t.name}</h2>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
    </div>
  );
}
