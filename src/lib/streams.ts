import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { UPCOMING } from "@/lib/upcoming";

/** Top-level categories with how many courses are open and how many are announced. */
export const getStreams = cache(async () => {
  const [categories, open, upcoming] = await Promise.all([
    db.category.findMany({ where: { isPublished: true, parentId: null }, orderBy: { sortOrder: "asc" }, include: { children: { where: { isPublished: true }, select: { id: true } } } }),
    db.course.groupBy({ by: ["categoryId"], where: { status: "PUBLISHED" }, _count: true }),
    db.course.groupBy({ by: ["categoryId"], where: UPCOMING, _count: true }),
  ]);
  const count = (rows: { categoryId: string; _count: number }[], ids: string[]) => rows.filter((r) => ids.includes(r.categoryId)).reduce((s, r) => s + r._count, 0);
  return categories.map(({ children, ...c }) => {
    const ids = [c.id, ...children.map((x) => x.id)];
    return { ...c, open: count(open, ids), upcoming: count(upcoming, ids) };
  });
});

/** Main navigation. Sections with nothing in them yet are left out. */
export const getNav = cache(async () => {
  const [collections, teachers, plans, bundles] = await Promise.all([
    db.textCollection.count({ where: { isPublished: true } }),
    db.instructor.count({ where: { isActive: true } }),
    db.plan.count({ where: { isActive: true } }),
    db.bundle.count({ where: { isActive: true } }),
  ]);
  return [
    { href: "/courses", label: "Courses" },
    ...(collections ? [{ href: "/library", label: "Scripture library" }] : []),
    ...(teachers ? [{ href: "/instructors", label: "Teachers" }] : []),
    ...(plans || bundles ? [{ href: "/pricing", label: "Membership" }] : []),
    { href: "/about", label: "About" },
    { href: "/faq", label: "Questions" },
    { href: "/contact", label: "Contact" },
  ];
});
