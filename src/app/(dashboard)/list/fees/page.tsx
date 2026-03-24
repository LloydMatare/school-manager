export const dynamic = "force-dynamic";

import FormContainer from "@/components/FormContainer";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import {
  classes,
  fees,
  parents,
  students,
  teachers,
  type Class,
  type Fee,
  type Student,
} from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { and, asc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

type FeeWithRelations = Fee & {
  class?: Class | null;
  student?: Student | null;
};

const FeesPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId } = auth();
  const role = await getCurrentUserRole();
  const currentUserId = userId;

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  // Build query conditions
  const conditions: Array<ReturnType<typeof and>> = [];

  // URL PARAMS CONDITION
  if (queryParams.classId) {
    conditions.push(eq(fees.classId, queryParams.classId));
  }

  if (queryParams.studentId) {
    conditions.push(eq(fees.studentId, queryParams.studentId));
  }

  if (queryParams.search) {
    const search = `%${queryParams.search}%`;
    conditions.push(
      or(ilike(fees.title, search), ilike(fees.description, search))
    );
  }

  // ROLE CONDITIONS
  if (role === "student") {
    const student = await db.query.students.findFirst({
      where: eq(students.clerkId, currentUserId!),
    });
    if (student) {
      conditions.push(
        or(
          eq(fees.studentId, student.id),
          eq(fees.classId, student.classId),
          and(isNull(fees.classId), isNull(fees.studentId))
        )
      );
    } else {
      conditions.push(sql`false`);
    }
  } else if (role === "parent") {
    // Parents can see fees for their children
    const parent = await db.query.parents.findFirst({
      where: eq(parents.clerkId, currentUserId!),
    });
    const children = parent
      ? await db.query.students.findMany({
          where: eq(students.parentId, parent.id),
          columns: { id: true, classId: true },
        })
      : [];
    const childIds = children.map((c) => c.id);
    const childClassIds = Array.from(
      new Set(children.map((c) => c.classId).filter(Boolean) as string[])
    );

    if (childIds.length > 0 || childClassIds.length > 0) {
      conditions.push(
        or(
          childIds.length > 0 ? inArray(fees.studentId, childIds) : sql`false`,
          childClassIds.length > 0
            ? inArray(fees.classId, childClassIds)
            : sql`false`,
          and(isNull(fees.classId), isNull(fees.studentId))
        )
      );
    } else {
      conditions.push(sql`false`);
    }
  } else if (role === "teacher") {
    // Teachers can see fees for their classes
    const teacher = await db.query.teachers.findFirst({
      where: eq(teachers.clerkId, currentUserId!),
    });
    const teacherClasses = teacher
      ? await db
          .select({ id: classes.id })
          .from(classes)
          .where(eq(classes.supervisorId, teacher.id))
      : [];
    const classIds = teacherClasses.map((c) => c.id);
    const studentRows =
      classIds.length > 0
        ? await db
            .select({ id: students.id })
            .from(students)
            .where(inArray(students.classId, classIds))
        : [];
    const studentIds = studentRows.map((s) => s.id);

    conditions.push(
      or(
        classIds.length > 0 ? inArray(fees.classId, classIds) : sql`false`,
        studentIds.length > 0 ? inArray(fees.studentId, studentIds) : sql`false`,
        and(isNull(fees.classId), isNull(fees.studentId))
      )
    );
  }

  // Combine all conditions with AND
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const data = await db.query.fees.findMany({
    where: whereClause,
    with: {
      class: { columns: { name: true } },
      student: { columns: { name: true, surname: true } },
    },
    orderBy: asc(fees.dueDate),
  });

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      <div className="flex items-center justify-between">
        <h1 className="hidden md:block text-lg font-semibold">Fees</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto mb-8">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {(role === "admin" || role === "teacher") && (
              <FormContainer table="fee" type="create" />
            )}
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        //@ts-expect-error name and surname missing form the field
        data={data}
        searchKey="title"
        searchPlaceholder="Search fee..."
      />
    </div>
  );
};

export default FeesPage;
