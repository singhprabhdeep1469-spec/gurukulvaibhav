"use client";
import Link from "next/link";
import { Award, Bookmark, BookOpen, CreditCard, LayoutDashboard, LogOut, NotebookPen, Settings, Shield } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/tabs";
import { signOutAction } from "@/server/actions/auth";

export function UserMenu({ name, email, image, isStaff }: { name: string; email: string; image?: string | null; isStaff: boolean }) {
  const items = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/my-learning", label: "My learning", icon: BookOpen },
    { href: "/bookmarks", label: "Bookmarks & saved", icon: Bookmark },
    { href: "/notes", label: "My notes", icon: NotebookPen },
    { href: "/certificates/mine", label: "Certificates", icon: Award },
    { href: "/account/billing", label: "Subscription & billing", icon: CreditCard },
    { href: "/account", label: "Account settings", icon: Settings },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full ring-offset-2 ring-offset-ivory focus-visible:ring-2 focus-visible:ring-saffron-500 cursor-pointer" aria-label="Account menu">
        <Avatar src={image} name={name} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <div className="px-2.5 py-2">
          <p className="truncate text-sm font-semibold text-charcoal">{name}</p>
          <p className="truncate text-xs text-muted">{email}</p>
        </div>
        <DropdownMenuSeparator />
        {items.map((i) => (
          <DropdownMenuItem key={i.href} asChild>
            <Link href={i.href}><i.icon />{i.label}</Link>
          </DropdownMenuItem>
        ))}
        {isStaff ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link href="/admin"><Shield />Admin dashboard</Link></DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <form action={signOutAction}>
          <button type="submit" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-charcoal hover:bg-cream">
            <LogOut className="size-4 text-muted" /> Sign out
          </button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
