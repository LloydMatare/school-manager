export const dynamic = "force-dynamic";

import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import {
  assignments,
  parents,
  students,
  teachers,
  type Assignment,
  type Class,
  type Subject,
  type Teacher,
  type Result,
} from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { desc, eq } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";
import FormContainerServer from "@/components/FormContainerServer";

type AssignmentList = Assignment & {
  lesson: {
    subject: Subject;
    class: Class;
    teacher: Teacher;
  };
  results: Result[];
};

const AssignmentListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId } = auth();
  const role = await getCurrentUserRole();
  const currentUserId = userId;

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  try {
    const teacher =
      role === "teacher" && currentUserId
        ? await db.query.teachers.findFirst({
            where: eq(teachers.clerkId, currentUserId),
          })
        : null;
    const student =
      role === "student" && currentUserId
        ? await db.query.students.findFirst({
            where: eq(students.clerkId, currentUserId),
          })
        : null;
    const parent =
      role === "parent" && currentUserId
        ? await db.query.parents.findFirst({
            where: eq(parents.clerkId, currentUserId),
          })
        : null;
    const parentChildren =
      role === "parent" && parent
        ? await db.query.students.findMany({
            where: eq(students.parentId, parent.id),
            columns: { id: true, classId: true },
          })
        : [];
    const parentClassIds = Array.from(
      new Set(parentChildren.map((c) => c.classId).filter(Boolean) as string[])
    );

    const dataAll = await db.query.assignments.findMany({
      with: {
        lesson: {
          with: {
            subject: { columns: { name: true } },
            teacher: { columns: { name: true, surname: true } },
            class: { columns: { name: true } },
          },
        },
        results: true,
      },
      orderBy: desc(assignments.dueDate),
    });

    const filtered = dataAll.filter((assignment) => {
      if (queryParams.classId && assignment.lesson.classId !== queryParams.classId) {
        return false;
      }
      if (queryParams.teacherId && assignment.lesson.teacherId !== queryParams.teacherId) {
        return false;
      }
      if (queryParams.search) {
        const search = queryParams.search.toLowerCase();
        const matchesTitle = assignment.title.toLowerCase().includes(search);
        const matchesSubject = assignment.lesson.subject?.name
          ?.toLowerCase()
          .includes(search);
        if (!matchesTitle && !matchesSubject) return false;
      }
      if (role === "teacher" && teacher && assignment.lesson.teacherId !== teacher.id) {
        return false;
      }
      if (role === "student" && student && assignment.lesson.classId !== student.classId) {
        return false;
      }
      if (role === "parent" && parent) {
        if (
          parentClassIds.length === 0 ||
          !parentClassIds.includes(assignment.lesson.classId)
        ) {
          return false;
        }
      }
      return true;
    });

    const count = filtered.length;
    const data = filtered.slice(ITEM_PER_PAGE * (p - 1), ITEM_PER_PAGE * p);

    return (
      <div className="bg-white p-4 rounded-md m-4 mt-0 w-full">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 gap-4">
          <h1 className="text-base md:text-lg font-semibold whitespace-nowrap">
            All Assignments
          </h1>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end mt-8">
            <TableSearch />
            <div className="flex items-center gap-2">
              <FilterSort />
              {(role === "admin" || role === "teacher") && (
                <FormContainerServer table="assignment" type="create" />
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <DataTable
            //@ts-expect-error columns type not talling
            columns={columns}
            data={data}
            searchKey="title"
            searchPlaceholder="Search assignment..."
          />
        </div>
        {/* <Pagination count={count} page={p} /> */}
      </div>
    );
  } catch (error) {
    console.error("Error fetching assignments:", error);
    return <div>Error loading assignments. Please try again.</div>;
  }
};

export default AssignmentListPage;
