import Link from "next/link";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { Logo } from "@/components/brand/logo";
import { TempleSkyline } from "@/components/brand/ornaments";

export async function SiteFooter() {
  const [general, categories] = await Promise.all([
    getSetting("site.general"),
    db.category.findMany({ where: { isPublished: true, parentId: null }, orderBy: { sortOrder: "asc" }, take: 6, select: { name: true, slug: true } }),
  ]);
  const cols = [
    { title: "Learn", links: categories.map((c) => ({ href: `/categories/${c.slug}`, label: c.name })) },
    {
      title: "Gurukul",
      links: [
        { href: "/about", label: "About us" },
        { href: "/instructors", label: "Our teachers" },
        { href: "/pricing", label: "Membership" },
        { href: "/library", label: "Scripture library" },
        { href: "/faq", label: "FAQ" },
        { href: "/contact", label: "Contact" },
      ],
    },
    {
      title: "Legal",
      links: [
        { href: "/privacy", label: "Privacy policy" },
        { href: "/terms", label: "Terms & conditions" },
        { href: "/verify", label: "Verify a certificate" },
      ],
    },
  ];
  return (
    <footer className="relative mt-24 bg-maroon-900 text-ivory/80">
      <TempleSkyline className="absolute -top-[54px] h-[56px] text-maroon-900" />
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo light />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ivory/70">{general.tagline}. Preserving the oral tradition of Vedic chanting, Stotrams, Mantras, the Bhagavad Gita and Sanskrit for a new generation of learners.</p>
          <p className="sanskrit mt-6 text-lg text-gold-300">सा विद्या या विमुक्तये</p>
          <p className="text-xs italic text-ivory/50">“That is knowledge which liberates.”</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">{c.title}</p>
            <ul className="space-y-2.5 text-sm">
              {c.links.map((l) => (
                <li key={l.href}><Link className="hover:text-ivory" href={l.href}>{l.label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-ivory/10">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-ivory/50 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {general.siteName}. All rights reserved.</p>
          <p>{[general.contactEmail, general.address].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
    </footer>
  );
}
