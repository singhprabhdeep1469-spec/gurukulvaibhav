"use client";
import * as React from "react";
import { Tabs as T, Accordion as A, DropdownMenu as DM } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Tabs = T.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn("inline-flex items-center gap-1 rounded-full border border-sand bg-cream/60 p-1", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:text-charcoal data-[state=active]:bg-parchment data-[state=active]:text-maroon-800 data-[state=active]:shadow-sm cursor-pointer", className)}
      {...props}
    />
  );
}
export const TabsContent = T.Content;

export const Accordion = A.Root;
export function AccordionItem({ className, ...props }: React.ComponentProps<typeof A.Item>) {
  return <A.Item className={cn("border-b border-sand last:border-b-0", className)} {...props} />;
}
export function AccordionTrigger({ className, children, ...props }: React.ComponentProps<typeof A.Trigger>) {
  return (
    <A.Header className="flex">
      <A.Trigger className={cn("group flex flex-1 items-center justify-between gap-4 py-4 text-left font-medium text-charcoal hover:text-maroon-700 cursor-pointer", className)} {...props}>
        {children}
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-data-[state=open]:rotate-180" />
      </A.Trigger>
    </A.Header>
  );
}
export function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof A.Content>) {
  return (
    <A.Content className="overflow-hidden text-sm" {...props}>
      <div className={cn("pb-4", className)}>{children}</div>
    </A.Content>
  );
}

export const DropdownMenu = DM.Root;
export const DropdownMenuTrigger = DM.Trigger;
export function DropdownMenuContent({ className, ...props }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content sideOffset={8} align="end" className={cn("z-50 min-w-52 rounded-xl border border-sand bg-parchment p-1.5 shadow-xl", className)} {...props} />
    </DM.Portal>
  );
}
export function DropdownMenuItem({ className, ...props }: React.ComponentProps<typeof DM.Item>) {
  return <DM.Item className={cn("flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-charcoal outline-none data-[highlighted]:bg-cream [&_svg]:size-4 [&_svg]:text-muted", className)} {...props} />;
}
export function DropdownMenuSeparator() {
  return <DM.Separator className="my-1 h-px bg-sand" />;
}
export const DropdownMenuLabel = DM.Label;
