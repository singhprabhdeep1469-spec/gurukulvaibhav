import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Mandala, TempleSkyline } from "@/components/brand/ornaments";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-maroon-900 p-12 text-ivory lg:flex lg:flex-col">
        <Mandala className="absolute -right-40 top-10 size-[640px] text-gold-400/15" />
        <Logo light />
        <div className="relative mt-auto mb-28 max-w-md">
          <p className="sanskrit text-3xl leading-relaxed text-gold-300">श्रद्धावाँल्लभते ज्ञानम्</p>
          <p className="mt-2 text-sm italic text-ivory/60">śraddhāvāṁl labhate jñānam — Bhagavad Gita 4.39</p>
          <p className="mt-8 font-display text-3xl leading-snug">Continue your journey into the timeless wisdom of the Vedas, Stotrams, Mantras and the Gita.</p>
        </div>
        <TempleSkyline className="absolute inset-x-0 bottom-0 h-24 text-maroon-800" />
      </div>
      <div className="flex flex-col px-6 py-10 paper-texture sm:px-12">
        <div className="lg:hidden"><Logo /></div>
        <div className="mx-auto my-auto w-full max-w-md py-10">{children}</div>
        <p className="text-center text-xs text-muted"><Link href="/" className="hover:text-charcoal">← Back to home</Link></p>
      </div>
    </div>
  );
}
