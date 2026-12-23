import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Mandala } from "@/components/brand/ornaments";

export default function NotFound() {
  return (
    <main className="relative flex min-h-[80vh] flex-col items-center justify-center overflow-hidden px-6 text-center">
      <Mandala className="pointer-events-none absolute size-[520px] text-gold-400/20" />
      <p className="sanskrit text-3xl text-saffron-700">मार्गः न लब्धः</p>
      <h1 className="mt-3 font-display text-5xl font-semibold text-maroon-800">Page not found</h1>
      <p className="mt-3 max-w-md text-muted">The page you were looking for has moved or never existed. Let us guide you back to the path.</p>
      <div className="mt-8 flex gap-3">
        <Button asChild><Link href="/">Home</Link></Button>
        <Button asChild variant="outline"><Link href="/courses">Browse courses</Link></Button>
      </div>
    </main>
  );
}
