import { requirePermissionPage } from "@/lib/auth/guards";
import { courseFormOptions } from "@/lib/admin-data";
import { AdminHeader } from "@/components/admin/admin-header";
import { CourseForm } from "@/components/admin/course-form";

export const metadata = { title: "New course" };

export default async function NewCoursePage() {
  await requirePermissionPage("content:manage");
  const opts = await courseFormOptions();
  return (
    <div className="max-w-5xl">
      <AdminHeader title="New course" back={{ href: "/admin/courses", label: "Courses" }} description="Create the course, then add modules and lessons." />
      <CourseForm {...opts} selectedInstructors={[]} />
    </div>
  );
}
