import { requirePermissionPage } from "@/lib/auth/guards";
import { getSetting } from "@/lib/settings";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ICON_NAMES } from "@/components/brand/icon";
import { saveAbout, saveGeneralSettings, saveHero, saveStats, saveWhy } from "@/server/actions/admin/site";

export const metadata = { title: "Homepage & settings" };

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-sand bg-parchment p-5">
      <h2 className="font-display text-2xl text-maroon-800">{title}</h2>
      {description ? <p className="mb-4 text-sm text-muted">{description}</p> : <div className="mb-4" />}
      {children}
    </section>
  );
}

export default async function SiteAdmin() {
  await requirePermissionPage("site:manage");
  const [general, hero, stats, why, about] = await Promise.all([getSetting("site.general"), getSetting("home.hero"), getSetting("home.stats"), getSetting("home.why"), getSetting("about.page")]);
  const statRows = [...stats, ...Array(Math.max(0, 6 - stats.length)).fill({ label: "", value: "" })].slice(0, 6);
  const whyRows = [...why, ...Array(Math.max(0, 6 - why.length)).fill({ icon: "", title: "", body: "" })].slice(0, 6);
  return (
    <div className="max-w-5xl space-y-6">
      <AdminHeader title="Homepage & settings" description="Changes appear on the website within a few minutes. Featured courses, teachers, testimonials, FAQs and plans are managed in their own sections." />
      <Section title="Hero" description="The first thing visitors see.">
        <AdminForm action={saveHero} className="grid gap-3 md:grid-cols-2">
          <Field label="Eyebrow" htmlFor="eyebrow" className="md:col-span-2"><Input id="eyebrow" name="eyebrow" defaultValue={hero.eyebrow} /></Field>
          <Field label="Headline" htmlFor="headline" className="md:col-span-2"><Input id="headline" name="headline" defaultValue={hero.headline} required /></Field>
          <Field label="Sub-headline" htmlFor="subheadline" className="md:col-span-2"><Textarea id="subheadline" name="subheadline" defaultValue={hero.subheadline} rows={2} /></Field>
          <Field label="Primary button" htmlFor="pl"><Input id="pl" name="primaryLabel" defaultValue={hero.primaryCta.label} /></Field>
          <Field label="Primary link" htmlFor="ph"><Input id="ph" name="primaryHref" defaultValue={hero.primaryCta.href} /></Field>
          <Field label="Secondary button" htmlFor="sl"><Input id="sl" name="secondaryLabel" defaultValue={hero.secondaryCta.label} /></Field>
          <Field label="Secondary link" htmlFor="sh"><Input id="sh" name="secondaryHref" defaultValue={hero.secondaryCta.href} /></Field>
        </AdminForm>
      </Section>
      <Section title="Statistics band" description="Leave a row empty to remove it. Total content hours are also calculated automatically from your courses.">
        <AdminForm action={saveStats} className="grid gap-2">
          {statRows.map((s, i) => <div key={i} className="grid grid-cols-[120px_1fr] gap-2"><Input name="value" defaultValue={s.value} placeholder="300+" aria-label={`Stat ${i + 1} value`} /><Input name="label" defaultValue={s.label} placeholder="Hours of guided video" aria-label={`Stat ${i + 1} label`} /></div>)}
        </AdminForm>
      </Section>
      <Section title="Why learn with us">
        <AdminForm action={saveWhy} className="grid gap-3">
          {whyRows.map((w, i) => (
            <div key={i} className="grid gap-2 rounded-xl bg-white/50 p-3 md:grid-cols-[160px_1fr]">
              <Select name="icon" defaultValue={w.icon} aria-label={`Item ${i + 1} icon`}><option value="">Icon…</option>{ICON_NAMES.map((n) => <option key={n}>{n}</option>)}</Select>
              <Input name="title" defaultValue={w.title} placeholder="Title" aria-label={`Item ${i + 1} title`} />
              <Textarea name="body" defaultValue={w.body} rows={2} placeholder="Short description" className="md:col-span-2" aria-label={`Item ${i + 1} text`} />
            </div>
          ))}
        </AdminForm>
      </Section>
      <Section title="About page">
        <AdminForm action={saveAbout}>
          <Field label="Title" htmlFor="at"><Input id="at" name="title" defaultValue={about.title} /></Field>
          <Field label="Text" htmlFor="ab" hint="Blank lines separate paragraphs."><Textarea id="ab" name="body" defaultValue={about.body} rows={10} /></Field>
        </AdminForm>
      </Section>
      <Section title="Contact details & social links" description="Shown in the footer and on the contact page.">
        <AdminForm action={saveGeneralSettings} className="grid gap-3 md:grid-cols-2">
          <Field label="Site name" htmlFor="sn"><Input id="sn" name="siteName" defaultValue={general.siteName} /></Field>
          <Field label="Tagline" htmlFor="tg"><Input id="tg" name="tagline" defaultValue={general.tagline} /></Field>
          <Field label="Contact email" htmlFor="ce"><Input id="ce" name="contactEmail" type="email" defaultValue={general.contactEmail} /></Field>
          <Field label="Phone" htmlFor="cp"><Input id="cp" name="contactPhone" defaultValue={general.contactPhone} /></Field>
          <Field label="Address" htmlFor="ad" className="md:col-span-2"><Input id="ad" name="address" defaultValue={general.address} /></Field>
          <Field label="YouTube URL" htmlFor="yt"><Input id="yt" name="youtube" defaultValue={general.socials.youtube} /></Field>
          <Field label="Instagram URL" htmlFor="ig"><Input id="ig" name="instagram" defaultValue={general.socials.instagram} /></Field>
          <Field label="Facebook URL" htmlFor="fb"><Input id="fb" name="facebook" defaultValue={general.socials.facebook} /></Field>
        </AdminForm>
      </Section>
    </div>
  );
}
