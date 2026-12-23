import Link from "next/link";
import { ArrowRight, Quote, Search } from "lucide-react";
import { db } from "@/lib/db";
import { paymentsOpen } from "@/lib/env";
import { getSetting } from "@/lib/settings";
import { courseCardInclude } from "@/lib/search";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/tabs";
import { CourseCard } from "@/components/course/course-card";
import { PricingCards } from "@/components/course/pricing-cards";
import { Mandala, SectionHeading, TempleSkyline } from "@/components/brand/ornaments";
import { DynamicIcon } from "@/components/brand/icon";
import { Avatar } from "@/components/ui/misc";

export const revalidate = 300;

export default async function HomePage() {
  const [hero, stats, why, featured, categories, paths, teachers, testimonials, plans, faqs, totals, courseCount] = await Promise.all([
    getSetting("home.hero"),
    getSetting("home.stats"),
    getSetting("home.why"),
    db.course.findMany({ where: { status: "PUBLISHED", isFeatured: true }, include: courseCardInclude, orderBy: [{ sortOrder: "asc" }], take: 6 }),
    db.category.findMany({ where: { isPublished: true, parentId: null }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { courses: { where: { status: "PUBLISHED" } } } } } }),
    db.learningPath.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, take: 4, include: { courses: { orderBy: { sortOrder: "asc" }, include: { course: { select: { title: true, slug: true, totalDurationSec: true } } } } } }),
    db.instructor.findMany({ where: { isActive: true, isFeatured: true }, orderBy: { sortOrder: "asc" }, take: 4, include: { _count: { select: { courses: true } } } }),
    db.testimonial.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, take: 3 }),
    db.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.faq.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, take: 6 }),
    db.lesson.aggregate({ where: { status: "PUBLISHED", course: { status: "PUBLISHED" } }, _sum: { durationSec: true }, _count: true }),
    db.course.count({ where: { status: "PUBLISHED" } }),
  ]);
  const liveHours = Math.floor((totals._sum.durationSec ?? 0) / 3600);
  // Only real figures: counted from published content, plus any the admin adds.
  const figures = [
    ...(liveHours > 0 ? [{ label: "Hours of guided lessons", value: `${liveHours}+` }] : []),
    ...(courseCount > 0 ? [{ label: courseCount === 1 ? "Structured course" : "Structured courses", value: String(courseCount) }, { label: totals._count === 1 ? "Lesson" : "Lessons", value: String(totals._count) }] : []),
    ...stats,
  ];

  return (
    <>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden paper-texture">
        <Mandala className="absolute -right-48 -top-40 size-[760px] text-gold-400/25" />
        <Mandala className="absolute -bottom-72 -left-60 size-[560px] text-saffron-300/20" />
        <div className="container-page relative grid items-center gap-14 pb-36 pt-16 md:pt-24 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-up">
            <p className="eyebrow">{hero.eyebrow}</p>
            <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.02] text-maroon-800 sm:text-6xl lg:text-7xl">{hero.headline}</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{hero.subheadline}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href={hero.primaryCta.href}>{hero.primaryCta.label}<ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link href={hero.secondaryCta.href}>{hero.secondaryCta.label}</Link></Button>
            </div>
            <form action="/search" className="mt-8 flex max-w-lg items-center gap-2 rounded-full border border-sand bg-parchment/90 py-1.5 pl-4 pr-1.5 shadow-sm">
              <Search className="size-4 text-muted" />
              <input name="q" aria-label="Search" placeholder="Search “Rudram”, “Gita 2.47”, “गायत्री”…" className="h-9 flex-1 bg-transparent text-sm outline-none placeholder:text-muted/70" />
              <Button type="submit" size="sm">Search</Button>
            </form>
          </div>
          <div className="relative mx-auto w-full max-w-md animate-fade-up [animation-delay:150ms]">
            <div className="absolute -inset-4 rotate-2 rounded-[2rem] bg-gradient-to-br from-gold-300/40 to-saffron-200/30" />
            <div className="relative overflow-hidden rounded-[1.75rem] border border-gold-400/60 bg-maroon-800 p-8 text-ivory shadow-2xl">
              <Mandala className="absolute -right-24 -top-24 size-72 text-gold-400/20" />
              <p className="text-xs uppercase tracking-[0.25em] text-gold-300">Shanti Mantra</p>
              <p className="sanskrit mt-5 text-[1.65rem] leading-[1.85] text-gold-300">ॐ सह नाववतु । सह नौ भुनक्तु ।<br />सह वीर्यं करवावहै ।<br />तेजस्वि नावधीतमस्तु मा विद्विषावहै ॥</p>
              <p className="mt-4 text-sm italic leading-relaxed text-ivory/70">oṁ saha nāvavatu | saha nau bhunaktu | saha vīryaṁ karavāvahai | tejasvi nāvadhītam astu mā vidviṣāvahai ||</p>
              <div className="mt-6 border-t border-ivory/15 pt-4 text-xs text-ivory/60">Every lesson pairs video with Devanagari, transliteration, meanings and pronunciation notes.</div>
            </div>
          </div>
        </div>
        <TempleSkyline className="absolute inset-x-0 bottom-0 h-24 text-cream" />
      </section>

      {/* ── Stats ── */}
      {figures.length > 0 ? <section className="bg-cream">
        <div className="container-page flex flex-wrap justify-center gap-x-16 gap-y-6 py-10">
          {figures.map((s) => (
            <div key={s.label} className="text-center">
              <p className="font-display text-4xl font-semibold text-maroon-700 md:text-5xl">{s.value}</p>
              <p className="mt-1 text-sm text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </section> : null}

      {/* ── Featured courses ── */}
      <section className="container-page py-24">
        <SectionHeading eyebrow="Featured courses" title="Begin where the tradition begins" subtitle="Carefully structured courses taught by experienced teachers — from your first Shanti mantra to the complete Sri Rudram." />
        {courseCount === 0 ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-sand bg-parchment p-10 text-center">
            <p className="font-display text-2xl text-maroon-800">Our first courses are being prepared</p>
            <p className="mt-2 text-sm text-muted">They will appear here as soon as they open.</p>
            <Button asChild variant="outline" className="mt-6"><Link href="/contact">Write to us</Link></Button>
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((c) => <CourseCard key={c.id} course={c} />)}
            </div>
            <div className="mt-10 text-center"><Button asChild variant="outline" size="lg"><Link href="/courses">Browse the full catalogue <ArrowRight /></Link></Button></div>
          </>
        )}
      </section>

      {/* ── Categories ── */}
      <section className="bg-parchment py-24">
        <div className="container-page">
          <SectionHeading eyebrow="Explore" title="Streams of learning" subtitle="Choose a path that speaks to you. Every category is organised from first steps to advanced study." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`} className="group relative overflow-hidden rounded-2xl border border-sand bg-ivory p-6 transition hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-lg">
                <div className="mb-5 inline-flex size-12 items-center justify-center rounded-xl text-ivory" style={{ background: c.accentColor ?? "#7a1f1f" }}><DynamicIcon name={c.icon} className="size-6" /></div>
                {c.nameSanskrit ? <p className="sanskrit text-lg text-saffron-700">{c.nameSanskrit}</p> : null}
                <h3 className="font-display text-xl font-semibold text-maroon-800">{c.name}</h3>
                <p className="mt-2 line-clamp-3 text-sm text-muted">{c.description}</p>
                <p className="mt-4 text-xs font-semibold text-saffron-700">{c._count.courses > 0 ? `${c._count.courses} ${c._count.courses === 1 ? "course" : "courses"} →` : "Coming soon"}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Learning paths ── */}
      {paths.length > 0 ? <section className="container-page py-24">
        <SectionHeading eyebrow="Learning paths" title="Guided journeys, one step at a time" subtitle="Not sure where to begin? Follow a path designed by our teachers." />
        <div className="grid gap-6 md:grid-cols-2">
          {paths.map((p, i) => (
            <div key={p.id} className="relative overflow-hidden rounded-2xl border border-sand bg-parchment p-7">
              <span className="absolute right-6 top-4 font-display text-7xl text-gold-300/50">{String(i + 1).padStart(2, "0")}</span>
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-saffron-100 text-saffron-700"><DynamicIcon name={p.icon} className="size-5" /></span>
                <h3 className="font-display text-2xl text-maroon-800">{p.title}</h3>
              </div>
              <p className="mt-3 text-sm text-muted">{p.description}</p>
              <ol className="mt-5 space-y-2">
                {p.courses.map((pc, j) => (
                  <li key={pc.courseId}>
                    <Link href={`/courses/${pc.course.slug}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-cream">
                      <span className="inline-flex size-6 items-center justify-center rounded-full border border-gold-400 text-xs text-gold-600">{j + 1}</span>
                      <span className="flex-1 text-charcoal">{pc.course.title}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section> : null}

      {/* ── Why ── */}
      <section className="relative overflow-hidden bg-maroon-900 py-24 text-ivory">
        <Mandala className="absolute left-1/2 top-1/2 size-[900px] -translate-x-1/2 -translate-y-1/2 text-gold-400/10" />
        <div className="container-page relative">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <p className="eyebrow !text-gold-300">Why learn with us</p>
            <h2 className="mt-3 font-display text-4xl font-semibold text-ivory md:text-5xl">The Gurukul way, for the modern learner</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {why.map((w) => (
              <div key={w.title} className="rounded-2xl border border-ivory/10 bg-ivory/5 p-6 backdrop-blur-sm">
                <DynamicIcon name={w.icon} className="size-7 text-gold-300" />
                <h3 className="mt-4 font-display text-xl text-ivory">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ivory/70">{w.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Teachers ── */}
      {teachers.length > 0 ? <section className="container-page py-24">
        <SectionHeading eyebrow="Our teachers" title="Learn from dedicated teachers" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {teachers.map((t) => (
            <Link key={t.id} href={`/instructors/${t.slug}`} className="group rounded-2xl border border-sand bg-parchment p-6 text-center transition hover:border-gold-400">
              <Avatar src={t.photoUrl} name={t.name} className="mx-auto size-24 text-2xl ring-4 ring-gold-300/40" />
              <h3 className="mt-4 font-display text-xl text-maroon-800">{t.name}</h3>
              <p className="text-sm text-muted">{t.title}</p>
              <p className="mt-3 text-xs text-saffron-700">{t.specialties.slice(0, 3).join(" · ")}</p>
            </Link>
          ))}
        </div>
      </section> : null}

      {/* ── Testimonials ── */}
      {testimonials.length > 0 ? (
        <section className="bg-cream py-24">
          <div className="container-page">
            <SectionHeading eyebrow="Student voices" title="What learners say" />
            <div className="grid gap-6 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="rounded-2xl border border-sand bg-parchment p-7">
                  <Quote className="size-7 text-gold-400" />
                  <blockquote className="mt-4 font-display text-xl leading-relaxed text-charcoal">“{t.quote}”</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <Avatar src={t.avatarUrl} name={t.name} />
                    <span><span className="block text-sm font-semibold">{t.name}</span><span className="text-xs text-muted">{t.location}</span></span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Membership ── */}
      {plans.length > 0 ? <section className="container-page py-24">
        <SectionHeading eyebrow="Membership" title="One membership, the whole library" subtitle="Learn as much as you like with all-access membership, or purchase individual courses." />
        <PricingCards plans={plans} paymentsOpen={paymentsOpen()} />
      </section> : null}

      {/* ── FAQ ── */}
      <section className="container-page pb-8 pt-24">
        <SectionHeading eyebrow="Questions" title="Frequently asked questions" />
        <Accordion type="single" collapsible className="mx-auto max-w-3xl rounded-2xl border border-sand bg-parchment px-6">
          {faqs.map((f) => (
            <AccordionItem key={f.id} value={f.id}>
              <AccordionTrigger>{f.question}</AccordionTrigger>
              <AccordionContent className="leading-relaxed text-muted">{f.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <p className="mt-6 text-center text-sm text-muted">More answers on the <Link href="/faq" className="text-saffron-700 underline">FAQ page</Link>.</p>
      </section>
    </>
  );
}
