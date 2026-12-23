import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BarChart3, CheckCircle2, Clock, Download, Globe, Lock, MessageSquare, PlayCircle, Users } from "lucide-react";
import { paymentsOpen } from "@/lib/env";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { getCourseAccess } from "@/lib/access";
import { getCourseBySlug } from "@/lib/course-queries";
import { can } from "@/lib/auth/permissions";
import { absoluteUrl, formatDuration, formatPrice, LEVEL_LABEL } from "@/lib/utils";
import { CourseCover } from "@/components/course/course-cover";
import { StartLearningButton, WishlistButton } from "@/components/course/course-actions";
import { ReviewForm } from "@/components/course/review-form";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/tabs";
import { Avatar, Badge, Progress, Stars } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Mandala } from "@/components/brand/ornaments";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getCourseBySlug((await params).slug);
  if (!course || course.status !== "PUBLISHED") return { title: "Course not found" };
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
  if (!course || (course.status !== "PUBLISHED" && !can(user?.role, "content:manage"))) notFound();

  const allLessons = course.modules.flatMap((m) => m.lessons);
  const [access, wishlisted, reviews, myReview, progress, threads] = await Promise.all([
    getCourseAccess(user, course),
    user ? db.wishlistItem.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }) : null,
    db.review.findMany({ where: { courseId: course.id, status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true, image: true } } } }),
    user ? db.review.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }) : null,
    user ? db.lessonProgress.findMany({ where: { userId: user.id, courseId: course.id }, select: { lessonId: true, completed: true } }) : [],
    db.discussionThread.count({ where: { courseId: course.id, status: "PUBLISHED" } }),
  ]);
  const completed = new Set(progress.filter((p) => p.completed).map((p) => p.lessonId));
  const resumeId = access.enrollment?.lastLessonId ?? allLessons.find((l) => !completed.has(l.id))?.id ?? allLessons[0]?.id;
  const firstPreview = allLessons.find((l) => l.isPreview);
  const learnHref = resumeId ? `/learn/${course.slug}/${resumeId}` : `/courses/${course.slug}`;
  const instructor = course.instructors[0]?.instructor;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.subtitle ?? course.description.slice(0, 300),
    url: absoluteUrl(`/courses/${course.slug}`),
    inLanguage: course.language,
    provider: { "@type": "Organization", name: "Gurukul", sameAs: absoluteUrl("/") },
    ...(course.ratingCount > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: course.ratingAverage, ratingCount: course.ratingCount } } : {}),
    offers: { "@type": "Offer", category: course.accessType === "FREE" ? "Free" : "Paid", price: (course.price / 100).toFixed(2), priceCurrency: course.currency },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: `PT${Math.round(course.totalDurationSec / 3600)}H` },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative overflow-hidden bg-maroon-900 text-ivory">
        <Mandala className="absolute -right-40 -top-40 size-[700px] text-gold-400/10" />
        <div className="container-page relative grid gap-10 py-14 lg:grid-cols-[1fr_380px]">
          <div>
            <nav className="text-sm text-ivory/60" aria-label="Breadcrumb">
              <Link href="/courses" className="hover:text-ivory">Courses</Link> / <Link href={`/categories/${course.category.slug}`} className="hover:text-ivory">{course.category.name}</Link>
            </nav>
            {course.titleSanskrit ? <p className="sanskrit mt-6 text-3xl text-gold-300">{course.titleSanskrit}</p> : null}
            <h1 className="mt-1 font-display text-4xl font-semibold leading-tight md:text-6xl">{course.title}</h1>
            {course.subtitle ? <p className="mt-4 max-w-2xl text-lg text-ivory/75">{course.subtitle}</p> : null}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ivory/75">
              {course.ratingCount > 0 ? <span className="flex items-center gap-1.5"><b className="text-gold-300">{course.ratingAverage.toFixed(1)}</b><Stars value={course.ratingAverage} />({course.ratingCount})</span> : null}
              <span className="flex items-center gap-1.5"><Users className="size-4" />{course.enrollmentCount} students</span>
              <span className="flex items-center gap-1.5"><Clock className="size-4" />{formatDuration(course.totalDurationSec)}</span>
              <span className="flex items-center gap-1.5"><PlayCircle className="size-4" />{course.lessonCount} lessons</span>
              <span className="flex items-center gap-1.5"><BarChart3 className="size-4" />{LEVEL_LABEL[course.level]}</span>
              <span className="flex items-center gap-1.5"><Globe className="size-4" />{course.language}</span>
            </div>
            {instructor ? (
              <Link href={`/instructors/${instructor.slug}`} className="mt-6 inline-flex items-center gap-3 rounded-full bg-ivory/10 py-1.5 pl-1.5 pr-4 text-sm hover:bg-ivory/15">
                <Avatar src={instructor.photoUrl} name={instructor.name} className="bg-gold-500 text-maroon-900" />
                <span>Taught by <b>{instructor.name}</b></span>
              </Link>
            ) : null}
          </div>

          {/* Purchase / access card */}
          <aside className="lg:row-span-2">
            <div className="overflow-hidden rounded-2xl border border-gold-400/40 bg-parchment text-charcoal shadow-2xl lg:sticky lg:top-24">
              <CourseCover title={course.title} titleSanskrit={course.titleSanskrit} image={course.coverImage} seed={course.slug} />
              <div className="space-y-4 p-6">
                {access.canWatch ? (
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
                <div className="flex items-center gap-2">
                  <WishlistButton courseId={course.id} initial={Boolean(wishlisted)} signedIn={Boolean(user)} />
                  <span className="text-xs text-muted">Save to wishlist</span>
                </div>
                <ul className="space-y-2 border-t border-sand pt-4 text-sm text-muted">
                  <li className="flex gap-2"><PlayCircle className="size-4 text-gold-600" />{formatDuration(course.totalDurationSec)} of video lessons</li>
                  <li className="flex gap-2"><Download className="size-4 text-gold-600" />{course._count.resources} downloadable resources</li>
                  {course.certificateEnabled ? <li className="flex gap-2"><Award className="size-4 text-gold-600" />Certificate of completion</li> : null}
                  <li className="flex gap-2"><MessageSquare className="size-4 text-gold-600" />Course discussions</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <div className="container-page grid gap-12 py-14 lg:grid-cols-[1fr_380px]">
        <div className="space-y-14">
          {course.objectives.length ? (
            <section className="rounded-2xl border border-sand bg-parchment p-7">
              <h2 className="font-display text-3xl text-maroon-800">What you will learn</h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {course.objectives.map((o) => <li key={o} className="flex gap-2.5 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />{o}</li>)}
              </ul>
            </section>
          ) : null}

          <section>
            <div className="flex items-end justify-between">
              <h2 className="font-display text-3xl text-maroon-800">Curriculum</h2>
              <p className="text-sm text-muted">{course.modules.length} modules · {allLessons.length} lessons · {formatDuration(course.totalDurationSec)}</p>
            </div>
            <Accordion type="multiple" defaultValue={course.modules.slice(0, 2).map((m) => m.id)} className="mt-5 rounded-2xl border border-sand bg-parchment px-5">
              {course.modules.map((m, mi) => (
                <AccordionItem key={m.id} value={m.id}>
                  <AccordionTrigger>
                    <span className="flex flex-1 items-center justify-between gap-4 pr-2">
                      <span><span className="mr-2 text-gold-600">{String(mi + 1).padStart(2, "0")}</span>{m.title}</span>
                      <span className="text-xs font-normal text-muted">{m.lessons.length} lessons · {formatDuration(m.lessons.reduce((s, l) => s + l.durationSec, 0))}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    <ul className="divide-y divide-sand/70">
                      {m.lessons.map((l) => {
                        const open = access.canWatch || l.isPreview;
                        return (
                          <li key={l.id} className="flex items-center gap-3 py-2.5">
                            {completed.has(l.id) ? <CheckCircle2 className="size-4 text-emerald-700" /> : open ? <PlayCircle className="size-4 text-saffron-600" /> : <Lock className="size-4 text-muted/60" />}
                            {open ? <Link href={`/learn/${course.slug}/${l.id}`} className="flex-1 hover:text-maroon-700">{l.title}</Link> : <span className="flex-1 text-charcoal/80">{l.title}</span>}
                            {l.isPreview && !access.canWatch ? <Badge variant="outline">Preview</Badge> : null}
                            <span className="text-xs tabular-nums text-muted">{formatDuration(l.durationSec)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>

          {course.prerequisites.length ? (
            <section>
              <h2 className="font-display text-3xl text-maroon-800">Prerequisites</h2>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-charcoal/90">{course.prerequisites.map((p) => <li key={p}>{p}</li>)}</ul>
            </section>
          ) : null}

          <section>
            <h2 className="font-display text-3xl text-maroon-800">About this course</h2>
            <div className="prose-gurukul mt-4 text-charcoal/90">{course.description.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
          </section>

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

          <section id="reviews">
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
          </section>
        </div>
      </div>
    </>
  );
}
