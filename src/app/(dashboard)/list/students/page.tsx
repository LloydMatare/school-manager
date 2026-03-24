export const dynamic = "force-dynamic";

// app/list/students/page.tsx
import FormContainer from "@/components/FormContainer";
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
    teachers,
    type Class,
    type Student,
  } from "@/lib/schema";
import Image from "next/image";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { Eye } from "lucide-react";
import FormContainerServer from "@/components/FormContainerServer";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

type StudentList = Student & {
  class?: Class | null;
  parent?: any | null;
  grade?: any | null;
};

const StudentListPage = async ({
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
    const teacher = await db.query.teachers.findFirst({
      where: eq(teachers.clerkId, userId!),
    });
    if (!teacher) {
      conditions.push(sql`false`);
    } else {
      const supervisedClassRows = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.supervisorId, teacher.id));
      const lessonClassRows = await db
        .select({ classId: lessons.classId })
        .from(lessons)
        .where(eq(lessons.teacherId, teacher.id));
      const classIds = Array.from(
        new Set([
          ...supervisedClassRows.map((r) => r.id),
          ...(lessonClassRows
            .map((r) => r.classId)
            .filter(Boolean) as string[]),
        ])
      );
      conditions.push(
        classIds.length > 0
          ? inArray(students.classId, classIds)
          : sql`false`
      );
    }
  }

  if (role === "parent") {
    const parent = await db.query.parents.findFirst({
      where: eq(parents.clerkId, userId!),
    });
    if (!parent) {
      conditions.push(sql`false`);
    } else {
      conditions.push(eq(students.parentId, parent.id));
    }
  }

  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined) {
        switch (key) {
          case "classId":
            conditions.push(eq(students.classId, value));
            break;
          case "teacherId":
            {
              const classRows = await db
                .select({ id: lessons.classId })
                .from(lessons)
                .where(eq(lessons.teacherId, value));
              const classIds = classRows.map((row) => row.id).filter(Boolean);
              conditions.push(
                classIds.length > 0
                  ? inArray(students.classId, classIds)
                  : sql`false`
              );
            }
            break;
          case "search":
            {
              const search = `%${value}%`;
              conditions.push(
                or(
                  ilike(students.name, search),
                  ilike(students.surname, search),
                  ilike(students.email, search)
                )
              );
            }
            break;
          default:
            break;
        }
      }
    }
  }

  try {
    const whereClause =
      conditions.length > 0 ? and(...conditions) : undefined;

    const data = await db.query.students.findMany({
      where: whereClause,
      with: {
        class: true,
        parent: true,
        grade: true,
      },
      limit: ITEM_PER_PAGE,
      offset: ITEM_PER_PAGE * (p - 1),
      orderBy: desc(students.createdAt),
    });

    const countQuery = db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(students);
    const [countRow] = whereClause
      ? await countQuery.where(whereClause)
      : await countQuery;
    const count = countRow?.count ?? 0;

    // Transform data to handle null values safely
    const safeData = data.map((student) => ({
      ...student,
      bloodType: student.bloodType || "Not specified",
      class: student.class || null,
      parent: student.parent || null,
      grade: student.grade || null,
      email: student.email || "No email",
      phone: student.phone || "No phone",
      address: student.address || "No address",
    }));

    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        {/* TOP */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="hidden md:block text-lg font-semibold">
            All Students
          </h1>
          <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
            <TableSearch />
            <div className="flex items-center gap-4 self-end">
              <FilterSort />
              {role === "admin" && (
                <FormContainerServer table="student" type="create" />
              )}
            </div>
          </div>
        </div>
        {/* LIST */}
        <DataTable
          columns={columns}
          data={safeData}
          searchKey="name"
          searchPlaceholder="Search student..."
        />
        {/* PAGINATION */}
        <Pagination page={p} count={count} />
      </div>
    );
  } catch (error) {
    console.error("Error fetching students:", error);

    // Fallback UI
    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">All Students</h1>
        </div>
        <div className="mt-4 p-8 text-center">
          <p className="text-gray-500">Unable to load students at this time.</p>
          <p className="text-sm text-gray-400 mt-2">
            Please try refreshing the page.
          </p>
        </div>
      </div>
    );
  }
};

export default StudentListPage;
