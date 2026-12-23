import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { paymentsOpen } from "@/lib/env";
import { requireUser } from "@/lib/auth/guards";
import { CheckoutError, quote } from "@/lib/payments/checkout";
import { getCourseAccess } from "@/lib/access";
import { CheckoutPanel } from "@/components/checkout/checkout-panel";
import { CourseCover } from "@/components/course/course-cover";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

type SP = Promise<{ course?: string; bundle?: string; plan?: string }>;

async function describe(kind: "COURSE" | "BUNDLE" | "PLAN", id: string) {
  if (kind === "COURSE") {
    const c = await db.course.findUnique({ where: { id }, select: { title: true, titleSanskrit: true, coverImage: true, slug: true, totalDurationSec: true, lessonCount: true } });
    if (!c) return null;
    return { title: c.title, cover: <CourseCover title={c.title} titleSanskrit={c.titleSanskrit} image={c.coverImage} seed={c.slug} className="aspect-video rounded-xl" />, points: [`${c.lessonCount} lessons · ${formatDuration(c.totalDurationSec)}`, "Lifetime access", "Certificate of completion"], back: `/courses/${c.slug}` };
  }
  if (kind === "BUNDLE") {
    const b = await db.bundle.findUnique({ where: { id }, include: { courses: { include: { course: { select: { title: true } } } } } });
    if (!b) return null;
    return { title: b.title, cover: <CourseCover title={b.title} seed={b.slug} className="aspect-video rounded-xl" />, points: b.courses.map((c) => c.course.title), back: "/pricing" };
  }
  const p = await db.plan.findUnique({ where: { id } });
  if (!p) return null;
  return { title: `${p.name} membership`, cover: <CourseCover title={`${p.name} membership`} titleSanskrit="सदस्यता" seed={p.slug} className="aspect-video rounded-xl" />, points: Array.isArray(p.features) ? (p.features as string[]) : [], back: "/pricing" };
}

export default async function CheckoutPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const kind = sp.course ? "COURSE" : sp.bundle ? "BUNDLE" : sp.plan ? "PLAN" : null;
  const id = sp.course ?? sp.bundle ?? sp.plan;
  if (!kind || !id) redirect("/pricing");
  const qs = new URLSearchParams({ [kind.toLowerCase()]: id }).toString();
  const user = await requireUser(`/checkout?${qs}`);

  if (kind === "COURSE") {
    const c = await db.course.findUnique({ where: { id } });
    if (c && (await getCourseAccess(user, c)).canWatch) redirect(`/courses/${c.slug}`);
  }

  const info = await describe(kind, id);
  if (!info) notFound();
  if (!paymentsOpen()) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="font-display text-4xl text-maroon-800">Enrolment opens soon</h1>
        <p className="mt-3 text-muted">Paid courses and memberships are not on sale yet. You have not been charged.</p>
        <Button asChild className="mt-6"><Link href={info.back}>Go back</Link></Button>
      </div>
    );
  }
  let initial;
  try {
    const q = await quote(user.id, { kind, id });
    initial = { subtotal: q.subtotal, discount: q.discount, tax: q.tax, total: q.total, currency: q.item.currency, couponError: null, couponApplied: false };
  } catch (e) {
    if (!(e instanceof CheckoutError)) throw e;
    return (
      <div className="container-page py-24 text-center">
        <h1 className="font-display text-4xl text-maroon-800">Not available</h1>
        <p className="mt-3 text-muted">{e.message}</p>
        <Button asChild className="mt-6"><Link href={info.back}>Go back</Link></Button>
      </div>
    );
  }

  return (
    <div className="container-page py-12">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-maroon-800">Complete your enrolment</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <Card>
          <CardContent className="grid gap-6 p-6 sm:grid-cols-[240px_1fr]">
            {info.cover}
            <div>
              <h2 className="font-display text-2xl text-maroon-800">{info.title}</h2>
              <ul className="mt-4 space-y-2 text-sm">
                {info.points.slice(0, 8).map((pt) => <li key={pt} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-saffron-600" />{pt}</li>)}
              </ul>
              <Link href={info.back} className="mt-5 inline-block text-sm text-saffron-700 hover:underline">← Back</Link>
            </div>
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardContent className="p-6">
            <CheckoutPanel item={{ kind, id }} initial={initial} needsVerification={!user.emailVerified} />
          </CardContent>
        </Card>
      </div>
      <p className="mt-8 flex items-center gap-2 text-sm text-muted"><ShieldCheck className="size-4 text-emerald-700" />Access is granted only after the payment is verified on our server.</p>
    </div>
  );
}
