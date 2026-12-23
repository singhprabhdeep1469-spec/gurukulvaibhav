import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/** Editable site content with safe defaults. Admins change these in /admin/content. */
export const SETTING_DEFAULTS = {
  "site.general": {
    siteName: "Gurukul",
    tagline: "A digital Gurukul for Vedic learning",
    contactEmail: "",
    contactPhone: "",
    address: "",
    socials: { youtube: "", instagram: "", facebook: "" },
  },
  "home.hero": {
    eyebrow: "Vedas · Stotrams · Mantras · Bhagavad Gita · Sanskrit",
    headline: "Preserve the Wisdom. Learn the Tradition.",
    subheadline:
      "Explore the timeless knowledge of the Vedas, Stotrams, Mantras and Bhagavad Gita through structured online learning.",
    primaryCta: { label: "Explore courses", href: "/courses" },
    secondaryCta: { label: "View membership", href: "/pricing" },
  },
  /** Extra figures an admin adds. Hours, courses and lessons are always counted live. */
  "home.stats": [] as { label: string; value: string }[],
  "home.why": [
    { icon: "BookOpenText", title: "Authentic, structured learning", body: "Courses follow the traditional order of study — from pronunciation and svara to meaning and application." },
    { icon: "AudioLines", title: "Pronunciation first", body: "Every chant includes Devanagari, transliteration and pronunciation notes so you learn it correctly from day one." },
    { icon: "Languages", title: "Meaning in your language", body: "Word-by-word meanings with English and Hindi translations bring the texts alive." },
    { icon: "Timer", title: "Learn at your pace", body: "Resume where you left off, set bookmarks, keep notes and build a daily practice streak." },
  ],
  "about.page": {
    title: "About Gurukul",
    body:
      "Gurukul is an online home for traditional Indian learning. Our mission is to preserve and share the oral tradition of Vedic chanting, Stotrams, Mantras, the Bhagavad Gita and the Sanskrit language through carefully structured courses taught by experienced teachers.\n\nEvery course is organised the way a student would learn in a traditional Gurukul: first the sound, then the text, then the meaning, and finally reflection and practice.",
  },
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? Widen<U>[] : T extends object ? { -readonly [K in keyof T]: Widen<T[K]> } : T;
export type SettingValue<K extends SettingKey> = Widen<(typeof SETTING_DEFAULTS)[K]>;

export const getSetting = cache(async <K extends SettingKey>(key: K): Promise<SettingValue<K>> => {
  const row = await db.siteSetting.findUnique({ where: { key } });
  const def = SETTING_DEFAULTS[key] as unknown as SettingValue<K>;
  if (!row) return def;
  if (Array.isArray(def)) return (Array.isArray(row.value) ? row.value : def) as SettingValue<K>;
  return { ...(def as object), ...(row.value as object) } as SettingValue<K>;
});

export async function setSetting<K extends SettingKey>(key: K, value: SettingValue<K>) {
  await db.siteSetting.upsert({
    where: { key },
    update: { value: value as Prisma.InputJsonValue },
    create: { key, value: value as Prisma.InputJsonValue },
  });
}
