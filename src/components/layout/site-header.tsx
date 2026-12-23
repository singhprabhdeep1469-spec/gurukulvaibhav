import Link from "next/link";
import { Search } from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { emailReady, isGoogleAuthEnabled } from "@/lib/env";
import { can } from "@/lib/auth/permissions";
import { getNav } from "@/lib/streams";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/layout/user-menu";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NotificationBell } from "@/components/layout/notification-bell";

export async function SiteHeader() {
  const [session, nav] = await Promise.all([auth(), getNav()]);
  const user = session?.user;
  const [unread, notifications] = user
    ? await Promise.all([
        db.notification.count({ where: { userId: user.id, readAt: null } }),
        db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 6 }),
      ])
    : [0, []];
  // New accounts need Google or email. Until one is connected, the button goes where a visitor can go.
  const signUpOpen = emailReady() || isGoogleAuthEnabled();
  return (
    <header className="sticky top-0 z-40 border-b border-sand bg-ivory">
      <div className="container-page flex h-[4.5rem] items-center gap-3 lg:gap-6">
        <Logo />
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Main">
          {nav.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-[1.05rem] font-medium text-charcoal transition-colors hover:bg-cream hover:text-maroon-800">{l.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button asChild variant="ghost" size="icon" className="size-11 [&_svg]:size-5"><Link href="/search" aria-label="Search"><Search /></Link></Button>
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
              <Button asChild variant="ghost" className="hidden text-base lg:inline-flex"><Link href="/login">Sign in</Link></Button>
              <Button asChild variant="maroon" className="hidden text-base lg:inline-flex"><Link href={signUpOpen ? "/register" : "/courses"}>{signUpOpen ? "Start learning" : "See the courses"}</Link></Button>
            </>
          )}
          <MobileNav nav={nav} signedIn={Boolean(user)} signUpOpen={signUpOpen} />
        </div>
      </div>
    </header>
  );
}
