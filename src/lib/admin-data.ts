import "server-only";
import { db } from "@/lib/db";

export async function courseFormOptions() {
  const [categories, instructors, videos] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.instructor.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.videoAsset.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { id: true, title: true } }),
  ]);
  return { categories, instructors, videos };
}

export async function lessonFormOptions(courseId: string) {
  const [modules, videos, collections] = await Promise.all([
    db.courseModule.findMany({ where: { courseId }, orderBy: { sortOrder: "asc" }, select: { id: true, title: true } }),
    db.videoAsset.findMany({ orderBy: { createdAt: "desc" }, take: 1000, select: { id: true, title: true, status: true, durationSec: true } }),
    db.textCollection.findMany({ orderBy: { title: "asc" }, include: { sections: { select: { id: true, title: true, parentId: true, sortOrder: true }, orderBy: { sortOrder: "asc" } } } }),
  ]);
  const sections: { id: string; label: string }[] = [];
  for (const c of collections) {
    const walk = (parentId: string | null, depth: number) => {
      for (const s of c.sections.filter((x) => x.parentId === parentId)) {
        sections.push({ id: s.id, label: `${c.title} › ${"— ".repeat(depth)}${s.title}` });
        walk(s.id, depth + 1);
      }
    };
    walk(null, 0);
  }
  return {
    modules: modules.map((m, i) => ({ id: m.id, label: `${i + 1}. ${m.title}` })),
    videos: videos.map((v) => ({ id: v.id, label: `${v.title}${v.status !== "READY" ? ` (${v.status.toLowerCase()})` : ""}` })),
    sections,
  };
}
