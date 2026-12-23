import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { UploadField } from "@/components/admin/upload-field";
import { Badge, Table } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { saveBundle, saveCoupon, savePlan } from "@/server/actions/admin/commerce";
import { cn, formatPrice } from "@/lib/utils";

export const metadata = { title: "Plans, coupons & bundles" };

const rupees = (p?: number | null) => (p ? String(p / 100) : "");
const dateInput = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function PricingAdmin({ searchParams }: { searchParams: Promise<{ tab?: string; edit?: string }> }) {
  await requirePermissionPage("commerce:manage");
  const { tab = "plans", edit } = await searchParams;
  const [plans, coupons, bundles, courses] = await Promise.all([
    db.plan.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { subscriptions: true } } } }),
    db.coupon.findMany({ orderBy: { createdAt: "desc" } }),
    db.bundle.findMany({ orderBy: { createdAt: "desc" }, include: { courses: { include: { course: { select: { id: true, title: true, price: true } } }, orderBy: { sortOrder: "asc" } } } }),
    db.course.findMany({ where: { status: "PUBLISHED" }, orderBy: { title: "asc" }, select: { id: true, title: true, price: true } }),
  ]);
  const tabs = [["plans", "Membership plans"], ["coupons", "Coupons"], ["bundles", "Bundles"]];
  const plan = tab === "plans" && edit ? plans.find((p) => p.id === edit) : null;
  const coupon = tab === "coupons" && edit ? coupons.find((c) => c.id === edit) : null;
  const bundle = tab === "bundles" && edit ? bundles.find((b) => b.id === edit) : null;
  const formKey = edit ?? "new";
  const cancel = <Link href={`?tab=${tab}`} className="text-sm text-muted hover:underline">{edit ? "Cancel / new" : ""}</Link>;

  return (
    <div className="space-y-6">
      <AdminHeader title="Plans, coupons & bundles" description="Prices are in rupees; they are stored in paise and always re-checked on the server at checkout." />
      <nav className="flex gap-1 border-b border-sand">{tabs.map(([id, l]) => <Link key={id} href={`?tab=${id}`} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", tab === id ? "border-saffron-600 font-medium text-maroon-800" : "border-transparent text-muted")}>{l}</Link>)}</nav>

      {tab === "plans" ? (
        <div className="grid gap-8 xl:grid-cols-[1fr_420px]">
          <Table>
            <thead><tr><th>Plan</th><th>Price</th><th>Trial</th><th>Members</th><th>Status</th></tr></thead>
            <tbody>{plans.map((p) => <tr key={p.id}><td><Link className="font-medium text-maroon-800 hover:underline" href={`?tab=plans&edit=${p.id}`}>{p.name}</Link>{p.isHighlighted ? <Badge variant="gold" className="ml-2">highlighted</Badge> : null}</td><td>{formatPrice(p.price)} / {p.intervalCount > 1 ? `${p.intervalCount} ` : ""}{p.interval.toLowerCase()}</td><td>{p.trialDays ? `${p.trialDays} days` : "—"}</td><td>{p._count.subscriptions}</td><td>{p.isActive ? <Badge variant="success">on sale</Badge> : <Badge variant="muted">hidden</Badge>}</td></tr>)}</tbody>
          </Table>
          <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5">
            <h2 className="mb-3 font-display text-xl text-maroon-800">{plan ? `Edit ${plan.name}` : "New plan"}</h2>
            <AdminForm key={formKey} action={savePlan.bind(null, plan?.id ?? null)} footer={cancel}>
              <Field label="Name" htmlFor="pn"><Input id="pn" name="name" defaultValue={plan?.name} required /></Field>
              <Field label="Slug" htmlFor="ps"><Input id="ps" name="slug" defaultValue={plan?.slug} /></Field>
              <Field label="Description" htmlFor="pd"><Textarea id="pd" name="description" defaultValue={plan?.description ?? ""} rows={2} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Billing period" htmlFor="pi"><Select id="pi" name="interval" defaultValue={plan?.interval ?? "MONTH"}><option value="MONTH">Month</option><option value="YEAR">Year</option></Select></Field>
                <Field label="Every N periods" htmlFor="pic"><Input id="pic" name="intervalCount" type="number" min={1} defaultValue={plan?.intervalCount ?? 1} /></Field>
                <Field label="Price (₹)" htmlFor="pp"><Input id="pp" name="price" type="number" step="0.01" min={1} defaultValue={rupees(plan?.price)} required /></Field>
                <Field label="Compare-at (₹)" htmlFor="pc"><Input id="pc" name="compareAtPrice" type="number" step="0.01" defaultValue={rupees(plan?.compareAtPrice)} /></Field>
                <Field label="Free trial (days)" htmlFor="pt"><Input id="pt" name="trialDays" type="number" min={0} max={90} defaultValue={plan?.trialDays ?? 0} /></Field>
                <Field label="Sort order" htmlFor="po"><Input id="po" name="sortOrder" type="number" defaultValue={plan?.sortOrder ?? 0} /></Field>
              </div>
              <Field label="Features" htmlFor="pf" hint="One per line — shown on the pricing page."><Textarea id="pf" name="features" defaultValue={plan?.features.join("\n")} rows={5} /></Field>
              <label className="flex items-center gap-2 text-sm"><Checkbox name="isActive" defaultChecked={plan?.isActive ?? true} />On sale</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox name="isHighlighted" defaultChecked={plan?.isHighlighted} />Highlight as best value</label>
            </AdminForm>
          </aside>
        </div>
      ) : null}

      {tab === "coupons" ? (
        <div className="grid gap-8 xl:grid-cols-[1fr_420px]">
          <Table>
            <thead><tr><th>Code</th><th>Discount</th><th>Applies to</th><th>Used</th><th>Valid</th><th>Status</th></tr></thead>
            <tbody>{coupons.map((c) => <tr key={c.id}><td><Link className="font-mono font-medium text-maroon-800 hover:underline" href={`?tab=coupons&edit=${c.id}`}>{c.code}</Link><div className="text-xs text-muted">{c.description}</div></td><td>{c.discountType === "PERCENT" ? `${c.value}%` : formatPrice(c.value)}</td><td className="text-xs">{c.scope.toLowerCase()}</td><td>{c.redeemedCount}{c.maxRedemptions ? ` / ${c.maxRedemptions}` : ""}</td><td className="text-xs">{c.validFrom ? c.validFrom.toLocaleDateString("en-IN") : "—"} → {c.validUntil ? c.validUntil.toLocaleDateString("en-IN") : "∞"}</td><td>{c.isActive ? <Badge variant="success">active</Badge> : <Badge variant="muted">off</Badge>}</td></tr>)}</tbody>
          </Table>
          <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5">
            <h2 className="mb-3 font-display text-xl text-maroon-800">{coupon ? `Edit ${coupon.code}` : "New coupon"}</h2>
            <AdminForm key={formKey} action={saveCoupon.bind(null, coupon?.id ?? null)} footer={cancel}>
              <Field label="Code" htmlFor="cc"><Input id="cc" name="code" defaultValue={coupon?.code} required className="uppercase" /></Field>
              <Field label="Internal note" htmlFor="cd"><Input id="cd" name="description" defaultValue={coupon?.description ?? ""} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type" htmlFor="ct"><Select id="ct" name="discountType" defaultValue={coupon?.discountType ?? "PERCENT"}><option value="PERCENT">Percent</option><option value="FIXED">Fixed ₹</option></Select></Field>
                <Field label="Value" htmlFor="cv" hint="% or rupees"><Input id="cv" name="value" type="number" step="0.01" min={0.01} defaultValue={coupon ? (coupon.discountType === "FIXED" ? coupon.value / 100 : coupon.value) : ""} required /></Field>
                <Field label="Applies to" htmlFor="cs"><Select id="cs" name="scope" defaultValue={coupon?.scope ?? "ALL"}><option value="ALL">Everything</option><option value="COURSES">Courses</option><option value="PLANS">Memberships</option><option value="BUNDLES">Bundles</option></Select></Field>
                <Field label="Min order (₹)" htmlFor="cm"><Input id="cm" name="minOrderAmount" type="number" min={0} defaultValue={rupees(coupon?.minOrderAmount)} /></Field>
                <Field label="Total uses" htmlFor="cx" hint="Blank = unlimited"><Input id="cx" name="maxRedemptions" type="number" min={1} defaultValue={coupon?.maxRedemptions ?? ""} /></Field>
                <Field label="Uses per student" htmlFor="cu"><Input id="cu" name="perUserLimit" type="number" min={1} defaultValue={coupon?.perUserLimit ?? 1} /></Field>
                <Field label="Starts" htmlFor="cf"><Input id="cf" name="validFrom" type="date" defaultValue={dateInput(coupon?.validFrom)} /></Field>
                <Field label="Ends" htmlFor="ce"><Input id="ce" name="validUntil" type="date" defaultValue={dateInput(coupon?.validUntil)} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><Checkbox name="isActive" defaultChecked={coupon?.isActive ?? true} />Active</label>
            </AdminForm>
          </aside>
        </div>
      ) : null}

      {tab === "bundles" ? (
        <div className="grid gap-8 xl:grid-cols-[1fr_460px]">
          <Table>
            <thead><tr><th>Bundle</th><th>Courses</th><th>Price</th><th>Separately</th><th>Status</th></tr></thead>
            <tbody>{bundles.map((b) => <tr key={b.id}><td><Link className="font-medium text-maroon-800 hover:underline" href={`?tab=bundles&edit=${b.id}`}>{b.title}</Link></td><td className="text-xs">{b.courses.map((c) => c.course.title).join(", ")}</td><td>{formatPrice(b.price)}</td><td className="text-xs text-muted">{formatPrice(b.courses.reduce((s, c) => s + c.course.price, 0))}</td><td>{b.isActive ? <Badge variant="success">on sale</Badge> : <Badge variant="muted">hidden</Badge>}</td></tr>)}</tbody>
          </Table>
          <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5">
            <h2 className="mb-3 font-display text-xl text-maroon-800">{bundle ? `Edit ${bundle.title}` : "New bundle"}</h2>
            <AdminForm key={formKey} action={saveBundle.bind(null, bundle?.id ?? null)} footer={cancel}>
              <Field label="Title" htmlFor="bt"><Input id="bt" name="title" defaultValue={bundle?.title} required /></Field>
              <Field label="Slug" htmlFor="bs"><Input id="bs" name="slug" defaultValue={bundle?.slug} /></Field>
              <Field label="Description" htmlFor="bd"><Textarea id="bd" name="description" defaultValue={bundle?.description ?? ""} rows={3} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Price (₹)" htmlFor="bp"><Input id="bp" name="price" type="number" step="0.01" min={1} defaultValue={rupees(bundle?.price)} required /></Field>
                <Field label="Compare-at (₹)" htmlFor="bc"><Input id="bc" name="compareAtPrice" type="number" step="0.01" defaultValue={rupees(bundle?.compareAtPrice)} /></Field>
              </div>
              <Field label="Courses in bundle">
                <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-sand bg-white/60 p-2">{courses.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><Checkbox name="courseIds" value={c.id} defaultChecked={bundle?.courses.some((x) => x.course.id === c.id)} />{c.title} <span className="text-xs text-muted">{c.price ? formatPrice(c.price) : ""}</span></label>)}</div>
              </Field>
              <Field label="Cover image"><UploadField kind="cover" name="coverImage" defaultValue={bundle?.coverImage} accept="image/*" image /></Field>
              <label className="flex items-center gap-2 text-sm"><Checkbox name="isActive" defaultChecked={bundle?.isActive ?? true} />On sale</label>
            </AdminForm>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
