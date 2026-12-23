import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { Mandala, OrnamentDivider } from "@/components/brand/ornaments";

export const metadata: Metadata = { title: "About us" };

export default async function AboutPage() {
  const [about, why, courses, teachers] = await Promise.all([getSetting("about.page"), getSetting("home.why"), db.course.count({ where: { status: "PUBLISHED" } }), db.instructor.count({ where: { isActive: true } })]);
  return (
    <>
      <section className="relative overflow-hidden bg-maroon-900 py-24 text-center text-ivory">
        <Mandala className="absolute left-1/2 top-1/2 size-[800px] -translate-x-1/2 -translate-y-1/2 text-gold-400/10" />
        <div className="container-page relative">
          <p className="sanskrit text-3xl text-gold-300">गुरुकुलम्</p>
          <h1 className="mt-2 font-display text-5xl font-semibold md:text-6xl">{about.title}</h1>
        </div>
      </section>
      <div className="container-page max-w-3xl py-16">
        <div className="prose-gurukul text-lg text-charcoal/90">{about.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
        <OrnamentDivider className="my-12" />
        <div className="grid grid-cols-2 gap-6 text-center">
          <div className="rounded-2xl bg-cream p-6"><p className="font-display text-5xl text-maroon-700">{courses}</p><p className="text-sm text-muted">Courses</p></div>
          <div className="rounded-2xl bg-cream p-6"><p className="font-display text-5xl text-maroon-700">{teachers}</p><p className="text-sm text-muted">Teachers</p></div>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {why.map((w) => (
            <div key={w.title} className="rounded-2xl border border-sand bg-parchment p-6"><h3 className="font-display text-xl text-maroon-800">{w.title}</h3><p className="mt-2 text-sm text-muted">{w.body}</p></div>
          ))}
        </div>
      </div>
    </>
  );
}
