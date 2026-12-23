import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, BookOpen, CreditCard, FileClock, FolderTree, GraduationCap, Home, Inbox, LayoutDashboard, Megaphone, MessageSquareQuote, Package, ScrollText, Settings2, Upload, Users, Video, Receipt, HelpCircle, Route } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/guards";
import { can, type Permission } from "@/lib/auth/permissions";
import { AdminNav, type NavGroup } from "@/components/admin/admin-nav";
import { Logo } from "@/components/brand/logo";
import { UserMenu } from "@/components/layout/user-menu";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Gurukul Admin" }, robots: { index: false } };

type Item = NavGroup["items"][number] & { perm: Permission };

const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: <LayoutDashboard />, perm: "admin:access" }, { href: "/admin/analytics", label: "Analytics", icon: <BarChart3 />, perm: "analytics:view" }] },
  {
    label: "Content",
    items: [
      { href: "/admin/courses", label: "Courses", icon: <BookOpen />, perm: "content:manage" },
      { href: "/admin/categories", label: "Categories", icon: <FolderTree />, perm: "content:manage" },
      { href: "/admin/videos", label: "Video library", icon: <Video />, perm: "content:manage" },
      { href: "/admin/import", label: "Bulk import", icon: <Upload />, perm: "content:manage" },
      { href: "/admin/scripture", label: "Scripture texts", icon: <ScrollText />, perm: "content:manage" },
      { href: "/admin/instructors", label: "Instructors", icon: <GraduationCap />, perm: "instructors:manage" },
      { href: "/admin/learning-paths", label: "Learning paths", icon: <Route />, perm: "content:manage" },
    ],
  },
  {
    label: "People & revenue",
    items: [
      { href: "/admin/students", label: "Students", icon: <Users />, perm: "students:manage" },
      { href: "/admin/orders", label: "Orders & payments", icon: <Receipt />, perm: "commerce:manage" },
      { href: "/admin/subscriptions", label: "Subscriptions", icon: <CreditCard />, perm: "commerce:manage" },
      { href: "/admin/pricing", label: "Plans, coupons, bundles", icon: <Package />, perm: "commerce:manage" },
    ],
  },
  {
    label: "Website",
    items: [
      { href: "/admin/site", label: "Homepage & settings", icon: <Home />, perm: "site:manage" },
      { href: "/admin/announcements", label: "Announcements", icon: <Megaphone />, perm: "site:manage" },
      { href: "/admin/testimonials", label: "Testimonials", icon: <MessageSquareQuote />, perm: "site:manage" },
      { href: "/admin/faqs", label: "FAQs", icon: <HelpCircle />, perm: "site:manage" },
      { href: "/admin/messages", label: "Contact messages", icon: <Inbox />, perm: "site:manage" },
    ],
  },
  { label: "System", items: [{ href: "/admin/audit", label: "Audit log", icon: <FileClock />, perm: "audit:view" }, { href: "/admin/moderation", label: "Moderation", icon: <Settings2 />, perm: "content:manage" }] },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermissionPage("admin:access");
  const groups = GROUPS.map((g) => ({ label: g.label, items: g.items.filter((i) => can(user.role, i.perm)).map(({ perm: _perm, ...rest }) => rest) })).filter((g) => g.items.length);
  return (
    <div className="flex min-h-dvh bg-ivory">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto bg-maroon-900 p-4 lg:flex">
        <div className="mb-6 rounded-lg bg-ivory/95 px-3 py-2"><Logo /></div>
        <AdminNav groups={groups} />
        <Link href="/" className="mt-auto pt-6 text-xs text-ivory/60 hover:text-ivory">← Back to website</Link>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-sand bg-ivory/90 px-4 backdrop-blur sm:px-8">
          <details className="relative lg:hidden">
            <summary className="cursor-pointer list-none rounded-lg border border-sand px-3 py-1.5 text-sm">Menu</summary>
            <div className="absolute left-0 top-11 z-40 max-h-[80vh] w-64 overflow-y-auto rounded-xl bg-maroon-900 p-4 shadow-xl"><AdminNav groups={groups} /></div>
          </details>
          <p className="hidden text-sm text-muted lg:block">Signed in as <b className="text-charcoal">{user.name ?? user.email}</b> · {user.role.replace("_", " ").toLowerCase()}</p>
          <UserMenu name={user.name ?? user.email} email={user.email} image={user.image} isStaff />
        </header>
        <main id="main" className="px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
