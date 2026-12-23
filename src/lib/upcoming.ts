import type { Course, Prisma } from "@prisma/client";

/** Drafts an administrator has chosen to list publicly as "coming soon". Their lessons stay closed. */
export const UPCOMING = { status: "DRAFT", isAnnounced: true } as const satisfies Prisma.CourseWhereInput;

export function isUpcoming(c: Pick<Course, "status" | "isAnnounced">) {
  return c.status === "DRAFT" && c.isAnnounced;
}

/** Published courses and announced drafts: everything a visitor may see. */
export const VISIBLE = { OR: [{ status: "PUBLISHED" }, UPCOMING] } satisfies Prisma.CourseWhereInput;
