import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { getSetting } from "@/lib/settings";
import { ContactForm } from "@/components/forms/contact-form";

export const metadata: Metadata = { title: "Contact us" };

export default async function ContactPage() {
  const g = await getSetting("site.general");
  return (
    <div className="container-page grid gap-12 py-16 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="eyebrow">Contact</p>
        <h1 className="mt-2 font-display text-5xl font-semibold text-maroon-800">We would love to hear from you</h1>
        <p className="mt-4 text-muted">Questions about a course, your membership or teaching with us? Write to us and we will reply within two working days.</p>
        <ul className="mt-8 space-y-4 text-sm">
          {g.contactEmail ? <li className="flex items-center gap-3"><Mail className="size-5 text-gold-600" />{g.contactEmail}</li> : null}
          {g.contactPhone ? <li className="flex items-center gap-3"><Phone className="size-5 text-gold-600" />{g.contactPhone}</li> : null}
          {g.address ? <li className="flex items-center gap-3"><MapPin className="size-5 text-gold-600" />{g.address}</li> : null}
        </ul>
      </div>
      <ContactForm />
    </div>
  );
}
