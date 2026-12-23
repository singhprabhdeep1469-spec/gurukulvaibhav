import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { paymentsOpen } from "@/lib/env";
import { getSetting } from "@/lib/settings";
import { courseCardInclude } from "@/lib/search";
import { getStreams } from "@/lib/streams";
import { UPCOMING } from "@/lib/upcoming";
import { pluralize } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { CourseCard } from "@/components/course/course-card";
import { PricingCards } from "@/components/course/pricing-cards";
import { StreamBundle } from "@/components/course/stream-leaf";
import { VerseLesson } from "@/components/course/verse-lesson";
import { SectionHeading } from "@/components/brand/ornaments";
import { TempleDawn } from "@/components/brand/temple";
import { Avatar } from "@/components/ui/misc";

export const revalidate = 300;

const STEPS = [
  { title: "Listen", body: "Hear the verse chanted slowly, and repeat it line by line." },
  { title: "Read", body: "Follow it in Devanagari, with transliteration beside it." },
  { title: "Understand", body: "Take it word by word, until the meaning is your own." },
  { title: "Recite", body: "Chant it whole at its natural pace, and make it part of your day." },
];

export default async function HomePage() {
  const [hero, stats, why, featured, announced, streams, paths, teachers, testimonials, plans, faqs, totals, courseCount, upcomingCount] = await Promise.all([
    getSetting("home.hero"),
    getSetting("home.stats"),
    getSetting("home.why"),
    db.course.findMany({ where: { status: "PUBLISHED", isFeatured: true }, include: courseCardInclude, orderBy: [{ sortOrder: "asc" }], take: 6 }),
    db.course.findMany({ where: { ...UPCOMING, isFeatured: true }, include: courseCardInclude, orderBy: [{ sortOrder: "asc" }] }),
    getStreams(),
    db.learningPath.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, take: 4, include: { courses: { orderBy: { sortOrder: "asc" }, include: { course: { select: { title: true, slug: true } } } } } }),
    db.instructor.findMany({ where: { isActive: true, isFeatured: true }, orderBy: { sortOrder: "asc" }, take: 4 }),
    db.testimonial.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, take: 3 }),
    db.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.faq.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, take: 6 }),
    db.lesson.aggregate({ where: { status: "PUBLISHED", course: { status: "PUBLISHED" } }, _sum: { durationSec: true }, _count: true }),
    db.course.count({ where: { status: "PUBLISHED" } }),
    db.course.count({ where: UPCOMING }),
  ]);
  const liveHours = Math.floor((totals._sum.durationSec ?? 0) / 3600);
  // Only real figures: counted from published content, plus any the admin adds.
  const figures = [
    ...(liveHours > 0 ? [{ label: "Hours of guided lessons", value: `${liveHours}+` }] : []),
    ...(courseCount > 0 ? [{ label: courseCount === 1 ? "Course open" : "Courses open", value: String(courseCount) }, { label: totals._count === 1 ? "Lesson" : "Lessons", value: String(totals._count) }] : []),
    ...stats,
  ];
  // One course from each stream first, so the row shows the breadth of the catalogue.
  const seen = new Set<string>();
  const spread = [...announced.filter((c) => !seen.has(c.categoryId) && seen.add(c.categoryId)), ...announced].filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
  const shown = [...featured, ...spread].slice(0, 6);
  // Membership is only worth a button once a plan is on sale.
  const second = plans.length === 0 && hero.secondaryCta.href === "/pricing" ? { label: "How a verse is taught", href: "#method" } : hero.secondaryCta;

  return (
    <>
      <section className="dawn-sky relative overflow-hidden text-ivory">
        <TempleDawn className="dawn-art" />
        <div className="container-page relative pb-[22.5rem] pt-10 md:min-h-[46rem] md:pb-24 md:pt-16">
          <div className="max-w-[34rem]">
            {hero.eyebrow ? <p className="mb-3 text-base text-gold-300">{hero.eyebrow}</p> : null}
            <h1 className="text-[2.7rem] leading-[1.08] sm:text-6xl lg:text-[4.1rem]">{hero.headline}</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ivory/90 md:text-xl md:leading-relaxed">{hero.subheadline}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="gold"><Link href={hero.primaryCta.href}>{hero.primaryCta.label}</Link></Button>
              <Button asChild size="lg" variant="outline" className="border-ivory/50 bg-maroon-900/40 text-ivory hover:border-ivory hover:bg-maroon-900/70"><Link href={second.href}>{second.label}</Link></Button>
            </div>
          </div>
        </div>
      </section>

      {figures.length > 0 ? (
        <section className="container-page flex flex-wrap gap-x-16 gap-y-6 border-b border-sand py-10">
          {figures.map((s) => (
            <p key={s.label}><span className="block font-display text-5xl text-maroon-700">{s.value}</span><span className="text-base text-muted">{s.label}</span></p>
          ))}
        </section>
      ) : null}

      <section className="container-page pb-20 pt-16 md:pb-28 md:pt-24">
        <SectionHeading title="Streams of study" subtitle="Begin with the one that calls you." />
        <StreamBundle streams={streams} />
      </section>

      <section id="method" className="bg-parchment py-16 md:py-24">
        <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-20">
          <div>
            <SectionHeading title="How a verse is taught" className="mb-8" />
            <VerseLesson />
          </div>
          <ol className="divide-y divide-sand self-end border-y border-sand">
            {STEPS.map((s) => (
              <li key={s.title} className="py-5">
                <h3 className="text-2xl text-maroon-800">{s.title}</h3>
                <p className="mt-1 text-lg leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {shown.length > 0 ? (
        <section className="container-page py-16 md:py-24">
          <SectionHeading
            title={courseCount > 0 ? "Courses to begin with" : "Courses in preparation"}
            subtitle={courseCount > 0 ? undefined : `${pluralize(upcomingCount, "course")} are being prepared. None is open yet, and each page shows what the course will cover.`}
          />
          <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{shown.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          <div className="mt-12"><Button asChild size="lg" variant="maroon"><Link href="/courses">See all {courseCount + upcomingCount} courses<ArrowRight /></Link></Button></div>
        </section>
      ) : null}

      {paths.length > 0 ? (
        <section className="bg-cream py-16 md:py-24">
          <div className="container-page">
            <SectionHeading title="Paths through the courses" subtitle="Not sure where to begin? Follow one of these, a course at a time." />
            <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
              {paths.map((p) => (
                <div key={p.id} className="border-t-2 border-maroon-700 pt-5">
                  <h3 className="text-2xl text-maroon-800">{p.title}</h3>
                  <p className="mt-1.5 text-base text-muted">{p.description}</p>
                  <ol className="mt-4 list-decimal space-y-1 pl-5 text-lg marker:text-saffron-700">
                    {p.courses.map((pc) => <li key={pc.courseId}><Link href={`/courses/${pc.course.slug}`} className="hover:text-maroon-700 hover:underline">{pc.course.title}</Link></li>)}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="bg-maroon-800 py-16 text-ivory md:py-24">
        <div className="container-page">
          <h2 className="max-w-2xl text-[2rem] leading-tight md:text-5xl">The Gurukul way, for the modern learner</h2>
          <div className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {why.map((w) => (
              <div key={w.title} className="border-t border-gold-400/60 pt-5">
                <h3 className="text-2xl leading-snug text-gold-300">{w.title}</h3>
                <p className="mt-2 text-lg leading-relaxed text-ivory/85">{w.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {teachers.length > 0 ? (
        <section className="container-page py-16 md:py-24">
          <SectionHeading title="Your teachers" />
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {teachers.map((t) => (
              <Link key={t.id} href={`/instructors/${t.slug}`} className="group">
                <Avatar src={t.photoUrl} name={t.name} className="size-28 text-3xl" />
                <h3 className="mt-4 text-2xl text-maroon-800 group-hover:underline">{t.name}</h3>
                <p className="text-base text-muted">{t.title}</p>
                <p className="mt-1 text-base text-saffron-700">{t.specialties.slice(0, 3).join(", ")}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {testimonials.length > 0 ? (
        <section className="bg-cream py-16 md:py-24">
          <div className="container-page">
            <SectionHeading title="What learners say" />
            <div className="grid gap-10 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id}>
                  <blockquote className="font-display text-2xl leading-relaxed text-charcoal">“{t.quote}”</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <Avatar src={t.avatarUrl} name={t.name} />
                    <span><span className="block font-semibold">{t.name}</span><span className="text-muted">{t.location}</span></span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {plans.length > 0 ? (
        <section className="container-page py-16 md:py-24">
          <SectionHeading title="One membership, the whole library" subtitle="Learn as much as you like with all-access membership, or buy a single course." />
          <PricingCards plans={plans} paymentsOpen={paymentsOpen()} />
        </section>
      ) : null}

      {faqs.length > 0 ? (
        <section className="container-page grid grid-cols-1 gap-8 py-16 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:gap-20">
          <div>
            <SectionHeading title="Questions people ask" className="mb-4" />
            <p className="text-lg text-muted">Yours isn’t here? <Link href="/contact" className="font-medium text-saffron-700 underline underline-offset-4">Write to us</Link>.</p>
          </div>
          <div className="border-t border-sand">
            {faqs.map((f, i) => <Disclosure key={f.id} summary={f.question} open={i === 0}><p className="max-w-prose text-lg leading-relaxed text-muted">{f.answer}</p></Disclosure>)}
          </div>
        </section>
      ) : null}
    </>
  );
}
