import type { Role } from "@prisma/client";

export const PERMISSIONS = [
  "admin:access",
  "content:manage", // courses, modules, lessons, texts, categories, videos
  "instructors:manage",
  "students:manage",
  "commerce:manage", // plans, coupons, orders, payments, subscriptions
  "analytics:view",
  "site:manage", // homepage, testimonials, faqs, announcements
  "settings:manage",
  "audit:view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const MATRIX: Record<Role, readonly Permission[]> = {
  STUDENT: [],
  INSTRUCTOR: ["admin:access", "analytics:view"],
  CONTENT_MANAGER: ["admin:access", "content:manage", "instructors:manage", "site:manage", "analytics:view"],
  ADMIN: PERMISSIONS,
};

export function can(role: Role | undefined | null, permission: Permission) {
  if (!role) return false;
  return MATRIX[role].includes(permission);
}

export const STAFF_ROLES: Role[] = ["INSTRUCTOR", "CONTENT_MANAGER", "ADMIN"];
