//@ts-nocheck
export const dynamic = "force-dynamic";

// app/list/grades/page.tsx
import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { classes, grades, lessons, teachers } from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import FormContainerServer from "@/components/FormContainerServer";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { and, asc, eq, ilike, inArray, sql } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

const GradeListPage = async ({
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

  if (role === "teacher") {
    const teacher = userId
      ? await db.query.teachers.findFirst({
        where: eq(teachers.clerkId, userId),
        columns: { id: true },
      })
      : null;

    if (!teacher) {
      conditions.push(sql`false`);
    } else {
      const supervisedClassRows = await db
        .select({ gradeId: classes.gradeId })
        .from(classes)
        .where(eq(classes.supervisorId, teacher.id));
      const lessonClassRows = await db
        .select({ gradeId: classes.gradeId })
        .from(lessons)
        .leftJoin(classes, eq(lessons.classId, classes.id))
        .where(eq(lessons.teacherId, teacher.id));

      const gradeIds = Array.from(
        new Set(
          [...supervisedClassRows, ...lessonClassRows]
            .map((r) => r.gradeId)
            .filter(Boolean) as string[]
        )
      );
      conditions.push(gradeIds.length > 0 ? inArray(grades.id, gradeIds) : sql`false`);
    }
  }

  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined) {
        switch (key) {
          case "search":
            if (!isNaN(Number(value))) {
              conditions.push(eq(grades.level, Number(value)));
            } else {
              conditions.push(ilike(grades.description, `%${value}%`));
            }
            break;
          default:
            break;
        }
      }
    }
  }

  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const gradesData = await db.query.grades.findMany({
    where: whereClause,
    with: {
      students: { columns: { id: true } },
      classes: { columns: { id: true } },
    },
    orderBy: asc(grades.level),
    limit: ITEM_PER_PAGE,
    offset: ITEM_PER_PAGE * (p - 1),
  });

  const data = gradesData.map((grade) => ({
    ...grade,
    _count: {
      students: grade.students?.length ?? 0,
      classes: grade.classes?.length ?? 0,
    },
  }));

  const [countRow] = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(grades)
    .where(whereClause);
  const count = countRow?.count ?? 0;

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="hidden md:block text-lg font-semibold">All Grades</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {role === "admin" && (
              <FormContainerServer table="grade" type="create" />
            )}
          </div>
        </div>
      </div>

      {/* DataTable */}
      <DataTable
        columns={columns}
        data={data}
        searchKey="level"
        searchPlaceholder="Search grades..."
      />

      {/* PAGINATION */}
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default GradeListPage;
