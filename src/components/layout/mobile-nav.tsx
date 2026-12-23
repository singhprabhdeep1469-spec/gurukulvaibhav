"use client";
import Link from "next/link";
import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LampMark } from "@/components/brand/logo";

/** Phone menu. A native popover, so it opens before any script has loaded. */
export function MobileNav({ nav, signedIn, signUpOpen }: { nav: { href: string; label: string }[]; signedIn: boolean; signUpOpen: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const link = "flex min-h-13 items-center border-b border-sand font-display text-2xl text-maroon-800";
  const small = "flex min-h-11 items-center text-lg text-charcoal";
  return (
    <>
      <Button type="button" variant="ghost" size="icon" className="size-11 lg:hidden [&_svg]:size-6" aria-label="Open menu" popoverTarget="site-menu"><Menu /></Button>
      <div id="site-menu" ref={ref} popover="auto" className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-[86vw] max-w-sm overflow-y-auto border-0 bg-ivory p-5 text-charcoal shadow-2xl backdrop:bg-ink/60">
        <div className="mb-4 flex items-center justify-between">
          <LampMark />
          <Button type="button" variant="ghost" size="icon" className="size-11 [&_svg]:size-6" aria-label="Close menu" popoverTarget="site-menu" popoverTargetAction="hide"><X /></Button>
        </div>
        <nav aria-label="Menu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) ref.current?.hidePopover(); }}>
          {nav.map((n) => <Link key={n.href} href={n.href} className={link}>{n.label}</Link>)}
          <div className="mt-6">
            <Link href="/search" className={small}>Search</Link>
            {signedIn ? (
              <>
                <Link href="/dashboard" className={small}>Dashboard</Link>
                <Link href="/my-learning" className={small}>My learning</Link>
              </>
            ) : (
              <>
                <Link href="/login" className={small}>Sign in</Link>
                {signUpOpen ? <Link href="/register" className={small}>Create a free account</Link> : null}
              </>
            )}
          </div>
        </nav>
      </div>
    </>
  );
}
