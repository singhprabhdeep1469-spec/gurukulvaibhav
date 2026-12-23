"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function MobileNav({ nav, signedIn }: { nav: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu"><Menu /></Button>
      </DialogTrigger>
      <DialogContent title="Menu" side="left">
        <nav className="flex flex-col gap-1" onClick={() => setOpen(false)}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2.5 text-base text-charcoal hover:bg-cream">{n.label}</Link>
          ))}
          <Link href="/search" className="rounded-lg px-3 py-2.5 text-base text-charcoal hover:bg-cream">Search</Link>
          <div className="my-3 h-px bg-sand" />
          {signedIn ? (
            <>
              <Link href="/dashboard" className="rounded-lg px-3 py-2.5 text-base text-charcoal hover:bg-cream">Dashboard</Link>
              <Link href="/my-learning" className="rounded-lg px-3 py-2.5 text-base text-charcoal hover:bg-cream">My learning</Link>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2.5 text-base text-charcoal hover:bg-cream">Sign in</Link>
              <Link href="/register" className="rounded-lg px-3 py-2.5 text-base font-medium text-saffron-700 hover:bg-cream">Create free account</Link>
            </>
          )}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
