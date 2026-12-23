import Link from "next/link";
import { Search } from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/auth/permissions";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/layout/user-menu";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NotificationBell } from "@/components/layout/notification-bell";

export const NAV = [
  { href: "/courses", label: "Courses" },
  { href: "/categories", label: "Categories" },
  { href: "/library", label: "Scripture Library" },
  { href: "/instructors", label: "Teachers" },
  { href: "/pricing", label: "Membership" },
];

export async function SiteHeader() {
  const session = await auth();
  const user = session?.user;
  const [unread, notifications] = user
    ? await Promise.all([
        db.notification.count({ where: { userId: user.id, readAt: null } }),
        db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 6 }),
      ])
    : [0, []];
  return (
    <header className="sticky top-0 z-40 border-b border-sand/80 bg-ivory/85 backdrop-blur-md">
      <div className="container-page flex h-[4.25rem] items-center gap-6">
        <MobileNav nav={NAV} signedIn={Boolean(user)} />
        <Logo />
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-sm font-medium text-charcoal/85 transition-colors hover:bg-cream hover:text-maroon-800">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" aria-label="Search">
            <Link href="/search"><Search /></Link>
          </Button>
          {user ? (
            <>
              <NotificationBell
                unread={unread}
                items={notifications.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, read: Boolean(n.readAt), createdAt: n.createdAt.toISOString() }))}
              />
              <UserMenu name={user.name ?? user.email ?? ""} email={user.email ?? ""} image={user.image} isStaff={can(user.role, "admin:access")} />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link href="/login">Sign in</Link></Button>
              <Button asChild><Link href="/register">Start learning</Link></Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
