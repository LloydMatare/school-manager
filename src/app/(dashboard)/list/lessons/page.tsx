export const dynamic = "force-dynamic";

import FormContainerServer from "@/components/FormContainerServer";
import Pagination from "@/components/Pagination";
import Table from "@/components/Table";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import {
  classes,
  lessons,
  parents,
  students,
  subjects,
  teachers,
  type Class,
  type Lesson,
  type Subject,
  type Teacher,
} from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import FilterSort from "@/components/FilterSort";
import { and, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

type LessonList = Lesson & { subject: Subject } & { class: Class } & {
  teacher: Teacher;
};

const LessonListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId } = auth();
  const role = await getCurrentUserRole();

  // Use richer column definitions
  // columns are defined in ./columns.tsx
  // @ts-ignore
  const { columns } = await import("./columns");

  const { page, ...queryParams } = searchParams;

  const p = page ? parseInt(page) : 1;

  // URL PARAMS CONDITION

  const conditions: Array<ReturnType<typeof and>> = [];

  if (role === "teacher") {
    const currentTeacher = await db.query.teachers.findFirst({
      where: eq(teachers.clerkId, userId!),
    });
    if (currentTeacher) {
      conditions.push(eq(lessons.teacherId, currentTeacher.id));
    } else {
      conditions.push(sql`false`);
    }
  }

  if (role === "student") {
    const currentStudent = await db.query.students.findFirst({
      where: eq(students.clerkId, userId!),
      columns: { classId: true },
    });
    if (currentStudent) {
      conditions.push(eq(lessons.classId, currentStudent.classId));
    } else {
      conditions.push(sql`false`);
    }
  }

  if (role === "parent") {
    const parent = await db.query.parents.findFirst({
      where: eq(parents.clerkId, userId!),
      columns: { id: true },
    });
    const children = parent
      ? await db.query.students.findMany({
          where: eq(students.parentId, parent.id),
          columns: { classId: true },
        })
      : [];
    const classIds = Array.from(
      new Set(children.map((c) => c.classId).filter(Boolean) as string[])
    );
    conditions.push(classIds.length > 0 ? inArray(lessons.classId, classIds) : sql`false`);
  }

  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined) {
        switch (key) {
          case "classId":
            conditions.push(eq(lessons.classId, value));
            break;
          case "teacherId":
            conditions.push(eq(lessons.teacherId, value));
            break;
          case "search":
            {
              const search = `%${value}%`;
              conditions.push(
                or(ilike(subjects.name, search), ilike(teachers.name, search))
              );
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

  const baseQuery = db
    .select({
      lesson: lessons,
      subject: subjects,
      class: classes,
      teacher: teachers,
    })
    .from(lessons)
    .leftJoin(subjects, eq(lessons.subjectId, subjects.id))
    .leftJoin(classes, eq(lessons.classId, classes.id))
    .leftJoin(teachers, eq(lessons.teacherId, teachers.id));

  const dataRows = whereClause
    ? await baseQuery.where(whereClause).limit(ITEM_PER_PAGE).offset(ITEM_PER_PAGE * (p - 1))
    : await baseQuery.limit(ITEM_PER_PAGE).offset(ITEM_PER_PAGE * (p - 1));

  const data: LessonList[] = dataRows.map((row) => ({
    ...row.lesson,
    subject: row.subject!,
    class: row.class!,
    teacher: row.teacher!,
  }));

  const countQuery = db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(lessons)
    .leftJoin(subjects, eq(lessons.subjectId, subjects.id))
    .leftJoin(teachers, eq(lessons.teacherId, teachers.id))
    .leftJoin(classes, eq(lessons.classId, classes.id));

  const [countRow] = whereClause
    ? await countQuery.where(whereClause)
    : await countQuery;
  const count = countRow?.count ?? 0;

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="hidden md:block text-lg font-semibold">All Lessons</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {(role === "admin" || role === "teacher") && (
              <FormContainerServer table="lesson" type="create" />
            )}
          </div>
        </div>
      </div>
      {/* LIST */}
      <DataTable
        columns={columns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search lesson..."
      />
      {/* PAGINATION */}
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default LessonListPage;
