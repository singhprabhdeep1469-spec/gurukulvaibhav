import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Check, CheckCircle2, Download, Lock, MessageSquare, PlayCircle } from "lucide-react";
import { paymentsOpen } from "@/lib/env";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { getCourseAccess } from "@/lib/access";
import { getCourseBySlug } from "@/lib/course-queries";
import { can } from "@/lib/auth/permissions";
import { absoluteUrl, cn, formatDuration, formatPrice, LEVEL_LABEL, pluralize } from "@/lib/utils";
import { CourseCover } from "@/components/course/course-cover";
import { StartLearningButton, WishlistButton } from "@/components/course/course-actions";
import { ReviewForm } from "@/components/course/review-form";
import { Disclosure } from "@/components/ui/disclosure";
import { Avatar, Badge, Progress, Stars } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { CourseCard } from "@/components/course/course-card";
import { COURSE_NOTES } from "@/content/course-notes";
import { DEFAULT_ACCENT, inkOn } from "@/lib/colour";
import { courseCardInclude } from "@/lib/search";
import { fitTitle } from "@/lib/title-size";
import { isUpcoming, VISIBLE } from "@/lib/upcoming";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getCourseBySlug((await params).slug);
  if (!course || (course.status !== "PUBLISHED" && !isUpcoming(course))) return { title: "Course not found" };
  return {
    title: course.seoTitle ?? course.title,
    description: course.seoDescription ?? course.subtitle ?? course.description.slice(0, 160),
    alternates: { canonical: `/courses/${course.slug}` },
    openGraph: { title: course.title, description: course.subtitle ?? undefined, images: course.coverImage ? [course.coverImage] : undefined },
  };
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  const session = await auth();
  const user = session?.user ? { id: session.user.id, role: session.user.role } : null;
  if (!course || (course.status !== "PUBLISHED" && !isUpcoming(course) && !can(user?.role, "content:manage"))) notFound();
  const upcoming = isUpcoming(course);

  const allLessons = course.modules.flatMap((m) => m.lessons);
  const [access, wishlisted, reviews, myReview, progress, threads, related] = await Promise.all([
    getCourseAccess(user, course),
    user ? db.wishlistItem.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }) : null,
    db.review.findMany({ where: { courseId: course.id, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true, image: true } } } }),
    user ? db.review.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }) : null,
    user ? db.lessonProgress.findMany({ where: { userId: user.id, courseId: course.id }, select: { lessonId: true, completed: true } }) : [],
    db.discussionThread.count({ where: { courseId: course.id, status: "PUBLISHED" } }),
    db.course.findMany({ where: { AND: [VISIBLE, { categoryId: course.categoryId, NOT: { id: course.id } }] }, orderBy: [{ status: "desc" }, { sortOrder: "asc" }], include: courseCardInclude }),
  ]);
  const completed = new Set(progress.filter((p) => p.completed).map((p) => p.lessonId));
  const resumeId = access.enrollment?.lastLessonId ?? allLessons.find((l) => !completed.has(l.id))?.id ?? allLessons[0]?.id;
  const firstPreview = allLessons.find((l) => l.isPreview);
  const learnHref = resumeId ? `/learn/${course.slug}/${resumeId}` : `/courses/${course.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.subtitle ?? course.description.slice(0, 300),
    url: absoluteUrl(`/courses/${course.slug}`),
    ...(upcoming ? {} : { inLanguage: course.language }),
    provider: { "@type": "Organization", name: "Gurukul", sameAs: absoluteUrl("/") },
    ...(course.ratingCount > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: course.ratingAverage, ratingCount: course.ratingCount } } : {}),
    // Price and workload are stated only once the course is open.
    ...(upcoming
      ? {}
      : {
          offers: { "@type": "Offer", category: course.accessType === "FREE" ? "Free" : "Paid", price: (course.price / 100).toFixed(2), priceCurrency: course.currency },
          hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: `PT${Math.round(course.totalDurationSec / 3600)}H` },
        }),
  };

  const bg = course.category.accentColor ?? DEFAULT_ACCENT;
  const dark = inkOn(bg) === "dark";
  // The background note stands in until someone writes a description of their own.
  const note = COURSE_NOTES[course.slug];
  const ownText = course.description.trim() !== (course.subtitle ?? "").trim();
  const paragraphs = ownText ? course.description.split(/\n{2,}/) : (note?.about ?? []);
  // The next courses in the same stream, wrapping round, so that every page leads somewhere different.
  const after = related.filter((r) => r.sortOrder > course.sortOrder);
  const more = [...after, ...related.filter((r) => r.sortOrder <= course.sortOrder)].slice(0, 3);
  const facts = [
    { k: "Level", v: LEVEL_LABEL[course.level] },
    { k: upcoming ? "Planned" : "Lessons", v: upcoming ? pluralize(allLessons.length, "lesson") : String(course.lessonCount) },
    ...(!upcoming && course.totalDurationSec > 0 ? [{ k: "Length", v: formatDuration(course.totalDurationSec) }] : []),
    // The language of teaching is a default until a course opens, so it is not stated before then.
    ...(upcoming ? [] : [{ k: "Taught in", v: course.language }]),
    ...(!upcoming && course.enrollmentCount > 0 ? [{ k: "Students", v: String(course.enrollmentCount) }] : []),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section style={{ background: bg }} className={dark ? "text-maroon-900" : "text-ivory"}>
        <div className="container-page py-10 md:py-16">
          <nav className="flex flex-wrap gap-x-2 text-base" aria-label="Breadcrumb">
            <Link href="/courses" className="underline underline-offset-4">Courses</Link><span aria-hidden="true">/</span><Link href={`/categories/${course.category.slug}`} className="underline underline-offset-4">{course.category.name}</Link>
          </nav>
          {course.titleSanskrit ? <p lang="sa" className="mt-7 [container-type:inline-size]"><span className="whitespace-nowrap font-display text-2xl leading-[1.45]" style={{ fontSize: fitTitle(course.titleSanskrit, 4.5) }}>{course.titleSanskrit}</span></p> : null}
          <h1 className={cn("text-3xl leading-tight md:text-[2.75rem]", course.titleSanskrit ? "mt-1" : "mt-7")}>{course.title}</h1>
          {course.subtitle ? <p className="mt-4 max-w-2xl text-lg leading-relaxed md:text-xl md:leading-relaxed">{course.subtitle}</p> : null}
          {course.ratingCount > 0 ? <p className="mt-4 flex items-center gap-2 text-base"><b>{course.ratingAverage.toFixed(1)}</b><Stars value={course.ratingAverage} />({course.ratingCount})</p> : null}
        </div>
      </section>

      <div className="container-page grid grid-cols-1 gap-x-16 gap-y-12 pb-16 pt-10 md:pt-14 lg:grid-cols-[minmax(0,1fr)_350px]">
          {/* Purchase / access card */}
          <aside className="lg:order-2">
            <div className="overflow-hidden rounded-md border border-gold-500 bg-parchment text-charcoal lg:sticky lg:top-24">
              {course.coverImage ? <CourseCover title={course.title} image={course.coverImage} /> : null}
              <div className="space-y-4 p-6">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                  {facts.map((f) => <div key={f.k}><dt className="text-base text-muted">{f.k}</dt><dd className="text-lg font-semibold">{f.v}</dd></div>)}
                </dl>
                {upcoming ? (
                  <div className="border-t border-sand pt-5">
                    <p className="font-display text-2xl text-maroon-800">Not open yet</p>
                    <p className="mt-1.5 text-base leading-relaxed text-muted">This course is in preparation. The opening date and price will be shown here once they are settled.</p>
                    <Button asChild size="lg" variant="maroon" className="mt-5 w-full"><Link href={`/contact?course=${course.slug}`}>Tell me when it opens</Link></Button>
                  </div>
                ) : access.canWatch ? (
                  <>
                    {access.enrollment ? (
                      <div>
                        <div className="mb-1.5 flex justify-between text-xs text-muted"><span>Your progress</span><span>{access.enrollment.progressPercent}%</span></div>
                        <Progress value={access.enrollment.progressPercent} />
                      </div>
                    ) : (
                      <p className="text-sm text-muted">{access.reason === "subscription" ? "Included in your membership." : access.reason === "staff" ? "Staff access." : "This course is free."}</p>
                    )}
                    <StartLearningButton courseId={course.id} href={learnHref} label={access.enrollment && access.enrollment.progressPercent > 0 ? "Continue learning" : "Start learning"} needsEnroll={!access.enrollment && access.reason !== "staff"} />
                  </>
                ) : (
                  <>
                    {course.accessType === "PAID" ? (
                      <>
                        <p className="flex items-baseline gap-2">
                          <span className="font-display text-4xl text-maroon-800">{formatPrice(course.price, course.currency)}</span>
                          {course.compareAtPrice ? <span className="text-sm text-muted line-through">{formatPrice(course.compareAtPrice, course.currency)}</span> : null}
                        </p>
                        {paymentsOpen() ? <Button asChild size="lg" className="w-full"><Link href={`/checkout?course=${course.id}`}>Buy this course</Link></Button> : <Button size="lg" className="w-full" disabled>Enrolment opens soon</Button>}
                        {course.includedInSubscription ? <p className="text-center text-xs text-muted">or <Link href="/pricing" className="text-saffron-700 underline">get it with membership</Link></p> : null}
                      </>
                    ) : course.accessType === "SUBSCRIPTION" ? (
                      <>
                        <Badge variant="gold">Members-only course</Badge>
                        <p className="text-sm text-muted">Included in all-access membership, together with the entire library.</p>
                        <Button asChild size="lg" className="w-full"><Link href="/pricing">Become a member</Link></Button>
                      </>
                    ) : (
                      <Button asChild size="lg" className="w-full"><Link href={`/login?callbackUrl=/courses/${course.slug}`}>Sign in to start — it&apos;s free</Link></Button>
                    )}
                    {firstPreview ? <Button asChild variant="outline" className="w-full"><Link href={`/learn/${course.slug}/${firstPreview.id}`}><PlayCircle />Watch a free preview</Link></Button> : null}
                  </>
                )}
                {upcoming ? null : <><div className="flex items-center gap-2">
                  <WishlistButton courseId={course.id} initial={Boolean(wishlisted)} signedIn={Boolean(user)} />
                  <span className="text-xs text-muted">Save to wishlist</span>
                </div>
                <ul className="space-y-2 border-t border-sand pt-4 text-sm text-muted">
                  <li className="flex gap-2"><PlayCircle className="size-4 text-gold-600" />{formatDuration(course.totalDurationSec)} of video lessons</li>
                  <li className="flex gap-2"><Download className="size-4 text-gold-600" />{course._count.resources} downloadable resources</li>
                  {course.certificateEnabled ? <li className="flex gap-2"><Award className="size-4 text-gold-600" />Certificate of completion</li> : null}
                  <li className="flex gap-2"><MessageSquare className="size-4 text-gold-600" />Course discussions</li>
                </ul></>}
              </div>
            </div>
          </aside>
        <div className="min-w-0 space-y-14">
          {paragraphs.length || note?.source ? (
            <section>
              <h2 className="text-3xl text-maroon-800 md:text-4xl">About this course</h2>
              <div className="mt-4 max-w-prose space-y-4 text-lg leading-relaxed text-charcoal">{paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
              {note?.source ? <p className="mt-5 max-w-prose border-l border-gold-500 pl-4 text-lg text-muted"><span className="font-semibold text-charcoal">Source of the text:</span> {note.source}</p> : null}
            </section>
          ) : null}

          {course.objectives.length ? (
            <section>
              <h2 className="text-3xl text-maroon-800 md:text-4xl">What you will learn</h2>
              <ul className="mt-5 grid gap-x-10 border-t border-sand sm:grid-cols-2">
                {course.objectives.map((o) => <li key={o} className="flex gap-3 border-b border-sand py-3.5 text-lg leading-snug"><Check className="mt-1 size-5 shrink-0 text-saffron-700" /><span className="min-w-0 flex-1">{o}</span></li>)}
              </ul>
            </section>
          ) : null}

          {allLessons.length ? <section>
            <h2 className="text-3xl text-maroon-800 md:text-4xl">{upcoming ? "Planned lessons" : "Lessons"}</h2>
            <p className="mt-2 text-lg text-muted">{pluralize(course.modules.length, "part")}, {pluralize(allLessons.length, "lesson")}{!upcoming && course.totalDurationSec > 0 ? `, ${formatDuration(course.totalDurationSec)}` : ""}.{upcoming ? " The outline may still change before the course opens." : ""}</p>
            <div className="mt-5 border-t border-sand">
              {course.modules.map((m, mi) => {
                const seconds = m.lessons.reduce((t, l) => t + l.durationSec, 0);
                return (
                  <Disclosure key={m.id} open={mi === 0} summary={<span className="flex flex-wrap items-baseline justify-between gap-x-4"><span>{m.title}</span><span className="text-base font-normal text-muted">{pluralize(m.lessons.length, "lesson")}{seconds > 0 ? `, ${formatDuration(seconds)}` : ""}</span></span>}>
                    <ol>
                      {m.lessons.map((l) => {
                        const open = !upcoming && (access.canWatch || l.isPreview);
                        return (
                          <li key={l.id} className="flex items-start gap-3 py-2 text-lg leading-snug text-charcoal">
                            {upcoming ? <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-gold-500" /> : completed.has(l.id) ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" /> : open ? <PlayCircle className="mt-0.5 size-5 shrink-0 text-saffron-700" /> : <Lock className="mt-0.5 size-5 shrink-0 text-muted" />}
                            {open ? <Link href={`/learn/${course.slug}/${l.id}`} className="flex-1 hover:text-maroon-700 hover:underline">{l.title}</Link> : <span className="flex-1">{l.title}</span>}
                            {!upcoming && l.isPreview && !access.canWatch ? <Badge variant="outline">Preview</Badge> : null}
                            {l.durationSec > 0 ? <span className="text-base tabular-nums text-muted">{formatDuration(l.durationSec)}</span> : null}
                          </li>
                        );
                      })}
                    </ol>
                  </Disclosure>
                );
              })}
            </div>
          </section> : null}

          {course.prerequisites.length ? (
            <section>
              <h2 className="text-3xl text-maroon-800 md:text-4xl">Before you start</h2>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-lg marker:text-saffron-700">{course.prerequisites.map((p) => <li key={p}>{p}</li>)}</ul>
            </section>
          ) : null}

          {course.instructors.map(({ instructor: t }) => (
            <section key={t.id} className="flex flex-col gap-5 rounded-2xl border border-sand bg-parchment p-7 sm:flex-row">
              <Avatar src={t.photoUrl} name={t.name} className="size-20 text-xl" />
              <div>
                <p className="eyebrow">Your teacher</p>
                <h3 className="mt-1 font-display text-2xl text-maroon-800"><Link href={`/instructors/${t.slug}`}>{t.name}</Link></h3>
                <p className="text-sm text-muted">{t.title}{t.lineage ? ` · ${t.lineage}` : ""}</p>
                {t.bio ? <p className="mt-3 text-sm leading-relaxed">{t.bio}</p> : null}
              </div>
            </section>
          ))}

          {upcoming ? null : <><section id="reviews">
            <h2 className="font-display text-3xl text-maroon-800">Student reviews</h2>
            {access.enrollment ? <div className="mt-5"><ReviewForm courseId={course.id} existing={myReview} /></div> : null}
            {reviews.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No reviews yet.</p>
            ) : (
              <ul className="mt-6 space-y-5">
                {reviews.map((r) => (
                  <li key={r.id} className="flex gap-4 border-b border-sand pb-5">
                    <Avatar src={r.user.image} name={r.user.name} />
                    <div>
                      <p className="text-sm font-semibold">{r.user.name ?? "Student"}</p>
                      <div className="flex items-center gap-2"><Stars value={r.rating} /><span className="text-xs text-muted">{r.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}</span></div>
                      {r.title ? <p className="mt-2 font-medium">{r.title}</p> : null}
                      {r.content ? <p className="mt-1 whitespace-pre-line text-sm text-charcoal/85">{r.content}</p> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-sand bg-cream/60 p-6">
            <h2 className="font-display text-2xl text-maroon-800">Discussions</h2>
            <p className="mt-1 text-sm text-muted">{threads} {threads === 1 ? "question" : "questions"} from students in this course.</p>
            <Button asChild variant="outline" className="mt-4"><Link href={`/courses/${course.slug}/discussions`}>Open discussions</Link></Button>
          </section></>}
        </div>
      </div>

      {more.length ? (
        <section className="bg-cream py-14 md:py-20">
          <div className="container-page">
            <h2 className="mb-8 text-3xl text-maroon-800 md:text-4xl">More in {course.category.name}</h2>
            <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{more.map((c) => <CourseCard key={c.id} course={c} />)}</div>
          </div>
        </section>
      ) : null}
    </>
  );
}
