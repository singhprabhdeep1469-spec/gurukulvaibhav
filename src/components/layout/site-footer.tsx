import Link from "next/link";
import { getSetting } from "@/lib/settings";
import { getNav, getStreams } from "@/lib/streams";
import { Logo } from "@/components/brand/logo";
import { TempleSkyline } from "@/components/brand/temple";

export async function SiteFooter() {
  const [general, streams, nav] = await Promise.all([getSetting("site.general"), getStreams(), getNav()]);
  const cols = [
    { title: "Streams", links: streams.slice(0, 6).map((c) => ({ href: `/categories/${c.slug}`, label: c.name })) },
    { title: "Gurukul", links: nav },
    { title: "Legal", links: [{ href: "/privacy", label: "Privacy policy" }, { href: "/terms", label: "Terms and conditions" }, { href: "/verify", label: "Verify a certificate" }] },
  ];
  return (
    <footer className="mt-10 text-ivory">
      <TempleSkyline className="h-20 text-maroon-900 md:h-28" />
      <div className="bg-maroon-900">
        <div className="container-page grid grid-cols-2 gap-x-8 gap-y-10 pb-14 pt-10 md:grid-cols-[1.6fr_repeat(3,1fr)]">
          <div className="col-span-2 md:col-span-1">
            <Logo light />
            <p className="mt-4 max-w-xs text-base leading-relaxed text-ivory/80">{general.tagline}.</p>
            <p lang="sa" className="mt-7 font-display text-2xl text-gold-300">सा विद्या या विमुक्तये</p>
            <p className="mt-1 text-base text-ivory/75">“That is knowledge which liberates.”</p>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <p className="mb-2 font-display text-xl text-gold-300">{c.title}</p>
              <ul className="text-base">
                {c.links.map((l) => <li key={l.href}><Link className="inline-flex min-h-9 items-center text-ivory/85 underline-offset-4 hover:text-ivory hover:underline" href={l.href}>{l.label}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="container-page flex flex-col gap-1 border-t border-ivory/15 py-6 text-[0.95rem] text-ivory/70 md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} {general.siteName}</p>
          {general.contactEmail || general.address ? <p>{[general.contactEmail, general.address].filter(Boolean).join(", ")}</p> : null}
        </div>
      </div>
    </footer>
  );
}
