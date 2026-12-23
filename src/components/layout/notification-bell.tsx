"use client";
import Link from "next/link";
import { useTransition } from "react";
import { Bell } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/tabs";
import { markNotificationsRead } from "@/server/actions/student";

type Item = { id: string; title: string; body: string | null; link: string | null; read: boolean; createdAt: string };

export function NotificationBell({ unread, items }: { unread: number; items: Item[] }) {
  const [pending, start] = useTransition();
  return (
    <DropdownMenu onOpenChange={(open) => open && unread > 0 && start(() => markNotificationsRead())}>
      <DropdownMenuTrigger className="relative inline-flex size-10 items-center justify-center rounded-full text-charcoal hover:bg-cream cursor-pointer" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}>
        <Bell className="size-[1.15rem]" />
        {unread > 0 && !pending ? <span className="absolute right-2 top-2 size-2 rounded-full bg-saffron-600 ring-2 ring-ivory" /> : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80">
        <p className="px-2.5 py-2 text-sm font-semibold">Notifications</p>
        {items.length === 0 ? (
          <p className="px-2.5 pb-3 text-sm text-muted">You are all caught up.</p>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.link ?? "/dashboard"} className="block rounded-lg px-2.5 py-2 hover:bg-cream">
                  <p className={`text-sm ${n.read ? "text-charcoal" : "font-semibold text-maroon-800"}`}>{n.title}</p>
                  {n.body ? <p className="line-clamp-2 text-xs text-muted">{n.body}</p> : null}
                  <p className="mt-0.5 text-[11px] text-muted/80">{new Date(n.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
