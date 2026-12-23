import { AudioLines, BookOpen, BookOpenText, Flame, Languages, Music, ScrollText, Sparkles, Sun, Timer, Flower2, GraduationCap, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = { AudioLines, BookOpen, BookOpenText, Flame, Languages, Music, ScrollText, Sparkles, Sun, Timer, Flower2, GraduationCap };
export const ICON_NAMES = Object.keys(ICONS);

export function DynamicIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Flower2;
  return <Icon className={className} />;
}
