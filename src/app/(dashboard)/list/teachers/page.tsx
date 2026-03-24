export const dynamic = "force-dynamic";

// app/list/teachers/page.tsx
import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { lessons, parents, students, teachers } from "@/lib/schema";
import { Filter, SortDesc } from "lucide-react";
import Link from "next/link";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { auth } from "@clerk/nextjs/server";
import { columns, TeacherWithRelations } from "./columns";
import { DataTable } from "@/components/DataTable";
import FormContainerServer from "@/components/FormContainerServer";
import FilterSort from "@/components/FilterSort";
import { and, eq, ilike, inArray, sql } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

const TeacherListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId } = auth();
  const role = await getCurrentUserRole();

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  // URL PARAMS CONDITION
  const conditions: Array<ReturnType<typeof and>> = [];

  if (role === "parent") {
    const parent = userId
      ? await db.query.parents.findFirst({
          where: eq(parents.clerkId, userId),
          columns: { id: true },
        })
      : null;
    const children = parent
      ? await db.query.students.findMany({
          where: eq(students.parentId, parent.id),
          columns: { classId: true },
        })
      : [];
    const classIds = Array.from(
      new Set(children.map((c) => c.classId).filter(Boolean) as string[])
    );

    if (classIds.length === 0) {
      conditions.push(sql`false`);
    } else {
      const lessonTeachers = await db
        .select({ teacherId: lessons.teacherId })
        .from(lessons)
        .where(inArray(lessons.classId, classIds));
      const teacherIds = Array.from(
        new Set(lessonTeachers.map((r) => r.teacherId).filter(Boolean) as string[])
      );
      conditions.push(teacherIds.length > 0 ? inArray(teachers.id, teacherIds) : sql`false`);
    }
  }

  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined) {
        switch (key) {
          case "classId":
            {
              const lessonTeachers = await db
                .select({ teacherId: lessons.teacherId })
                .from(lessons)
                .where(eq(lessons.classId, value));
              const teacherIds = lessonTeachers
                .map((row) => row.teacherId)
                .filter(Boolean);
              conditions.push(
                teacherIds.length > 0
                  ? inArray(teachers.id, teacherIds)
                  : sql`false`
              );
            }
            break;
          case "search":
            conditions.push(ilike(teachers.name, `%${value}%`));
            break;
          default:
            break;
        }
      }
    }
  }

  try {
    // First, get just the teacher data without relations
    const whereClause =
      conditions.length > 0 ? and(...conditions) : undefined;

    const teachersWithRelations = await db.query.teachers.findMany({
      where: whereClause,
      with: {
        subjects: { with: { subject: true } },
        classes: { with: { class: true } },
      },
      limit: ITEM_PER_PAGE,
      offset: ITEM_PER_PAGE * (p - 1),
    });

    const countQuery = db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(teachers);
    const [countRow] = whereClause
      ? await countQuery.where(whereClause)
      : await countQuery;
    const count = countRow?.count ?? 0;

    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        {/* TOP */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="hidden md:block text-lg font-semibold">
            All Teachers
          </h1>
          <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
            <div className="flex items-center gap-4 self-end">
              <TableSearch />
              <FilterSort />
              <div className="">
                {role === "admin" && (
                  <FormContainerServer table="teacher" type="create" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* DATA TABLE */}
        <DataTable
          columns={columns}
          data={teachersWithRelations as TeacherWithRelations[]}
          searchKey="name"
          searchPlaceholder="Search teachers..."
        />

        {/* PAGINATION */}
        {/* <Pagination page={p} count={count} /> */}
      </div>
    );
  } catch (error) {
    console.error("Error fetching teachers:", error);

    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">All Teachers</h1>
        </div>
        <div className="mt-4 p-8 text-center">
          <p className="text-gray-500">Unable to load teachers at this time.</p>
          <p className="text-sm text-gray-400 mt-2">
            Please try refreshing the page.
          </p>
        </div>
      </div>
    );
  }
};

export default TeacherListPage;
