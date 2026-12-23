"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Heart, Loader2, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enrollFreeCourse, toggleWishlist } from "@/server/actions/student";
import { cn } from "@/lib/utils";

export function WishlistButton({ courseId, initial, signedIn }: { courseId: string; initial: boolean; signedIn: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant="outline"
      size="icon"
      aria-pressed={on}
      aria-label={on ? "Remove from wishlist" : "Add to wishlist"}
      disabled={pending}
      onClick={() => {
        if (!signedIn) return router.push("/login");
        start(async () => {
          const res = await toggleWishlist(courseId);
          if (res.ok && res.data) {
            setOn(res.data.wishlisted);
            toast.success(res.data.wishlisted ? "Added to wishlist" : "Removed from wishlist");
          } else if (!res.ok) toast.error(res.error);
        });
      }}
    >
      <Heart className={cn(on && "fill-saffron-600 text-saffron-600")} />
    </Button>
  );
}

export function StartLearningButton({ courseId, href, label, needsEnroll }: { courseId: string; href: string; label: string; needsEnroll: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!needsEnroll) {
    return (
      <Button asChild size="lg" className="w-full"><Link href={href}><PlayCircle />{label}</Link></Button>
    );
  }
  return (
    <Button
      size="lg"
      className="w-full"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await enrollFreeCourse(courseId);
          if (res.ok) router.push(href);
          else toast.error(res.error);
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <PlayCircle />}
      {label}
    </Button>
  );
}
