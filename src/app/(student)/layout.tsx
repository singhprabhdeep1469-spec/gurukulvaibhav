import Link from "next/link";
import { Award, Bookmark, BookOpen, CreditCard, LayoutDashboard, NotebookPen, Settings } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { requireUser } from "@/lib/auth/guards";
import { StudentNavLink } from "@/components/layout/student-nav-link";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard /> },
  { href: "/my-learning", label: "My learning", icon: <BookOpen /> },
  { href: "/bookmarks", label: "Bookmarks & saved", icon: <Bookmark /> },
  { href: "/notes", label: "My notes", icon: <NotebookPen /> },
  { href: "/certificates/mine", label: "Certificates", icon: <Award /> },
  { href: "/account/billing", label: "Subscription & billing", icon: <CreditCard /> },
  { href: "/account", label: "Account settings", icon: <Settings /> },
];

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <div className="container-page grid flex-1 gap-8 py-8 lg:grid-cols-[230px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:pb-0" aria-label="Student">
            {NAV.map((n) => <StudentNavLink key={n.href} {...n} />)}
          </nav>
          <Link href="/courses" className="mt-6 hidden rounded-2xl border border-sand bg-parchment p-4 text-sm lg:block">
            <span className="font-display text-lg text-maroon-800">Explore more</span>
            <span className="block text-xs text-muted">Browse the full catalogue →</span>
          </Link>
        </aside>
        <main id="main" className="min-w-0">{children}</main>
      </div>
      <SiteFooter />
    </div>
  );
}
