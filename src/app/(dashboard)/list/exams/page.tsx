export const dynamic = "force-dynamic";

import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import {
  exams,
  parents,
  students,
  teachers,
  type Class,
  type Exam,
  type Subject,
  type Teacher,
} from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { desc, eq } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";
import FormContainerServer from "@/components/FormContainerServer";

type ExamList = Exam & {
  lesson: {
    subject: Subject;
    class: Class;
    teacher: Teacher;
  };
};

const ExamListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId } = auth();
  const role = await getCurrentUserRole();
  const currentUserId = userId;

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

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

  const dataAll = await db.query.exams.findMany({
    with: {
      lesson: {
        with: {
          subject: { columns: { name: true } },
          teacher: { columns: { name: true, surname: true } },
          class: { columns: { name: true } },
        },
      },
    },
    orderBy: desc(exams.startTime),
  });

  const filtered = dataAll.filter((exam) => {
    if (queryParams.classId && exam.lesson.classId !== queryParams.classId) {
      return false;
    }
    if (queryParams.teacherId && exam.lesson.teacherId !== queryParams.teacherId) {
      return false;
    }
    if (queryParams.search) {
      const search = queryParams.search.toLowerCase();
      const matchesTitle = exam.title.toLowerCase().includes(search);
      const matchesSubject = exam.lesson.subject?.name
        ?.toLowerCase()
        .includes(search);
      if (!matchesTitle && !matchesSubject) return false;
    }
    if (role === "teacher" && teacher && exam.lesson.teacherId !== teacher.id) {
      return false;
    }
    if (role === "student" && student && exam.lesson.classId !== student.classId) {
      return false;
    }
    if (role === "parent" && parent) {
      if (parentClassIds.length === 0 || !parentClassIds.includes(exam.lesson.classId)) {
        return false;
      }
    }
    return true;
  });

  const count = filtered.length;
  const data = filtered.slice(ITEM_PER_PAGE * (p - 1), ITEM_PER_PAGE * p);

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between">
        <h1 className="hidden md:block text-lg font-semibold">All Exams</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto mb-8">
          <TableSearch />
          <div className="flex items-center gap-4 self-end ">
            <FilterSort />
            {(role === "admin" || role === "teacher") && (
              <FormContainerServer table="exam" type="create" />
            )}
          </div>
        </div>
      </div>
      {/* LIST */}
      {data.length > 0 ? (
        <DataTable
          columns={columns as any}
          data={data}
          searchKey="title"
          searchPlaceholder="Search exam..."
        />
      ) : (
        <div className="text-center py-8">
          <p className="text-gray-500">No exams found</p>
          <p className="text-sm text-gray-400 mt-2">
            {role === "admin" || role === "teacher"
              ? "Create your first exam using the button above"
              : "There are no exams available for you at the moment"}
          </p>
        </div>
      )}
      {/* PAGINATION */}
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default ExamListPage;
