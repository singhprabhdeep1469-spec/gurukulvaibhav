import { cn } from "@/lib/utils";
import { DEFAULT_ACCENT, inkOn } from "@/lib/colour";
import { fitTitle } from "@/lib/title-size";

/**
 * Course cover. Uses the uploaded image when there is one; otherwise the course's Sanskrit name written on a
 * palm-leaf page in the colour of its stream.
 */
export function CourseCover({ title, titleSanskrit, image, accent, className }: { title: string; titleSanskrit?: string | null; image?: string | null; accent?: string | null; className?: string; seed?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image} alt={title} loading="lazy" className={cn("aspect-[16/9] w-full object-cover", className)} />
    );
  }
  const bg = accent ?? DEFAULT_ACCENT;
  const name = titleSanskrit ?? title;
  return (
    <div className={cn("leaf flex h-36 w-full items-stretch px-9 sm:px-11", className)} data-ink={inkOn(bg)} style={{ "--leaf": bg } as React.CSSProperties} role="img" aria-label={title}>
      <div className="leaf-rule flex min-w-0 flex-1 items-center justify-center text-center [container-type:inline-size]">
        <span lang="sa" className="whitespace-nowrap font-display text-xl leading-[1.45]" style={{ fontSize: fitTitle(` ${name} `, 2.6) }}>{name}</span>
      </div>
    </div>
  );
}
