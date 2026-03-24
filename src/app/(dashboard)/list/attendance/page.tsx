export const dynamic = "force-dynamic";

import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import {
  attendances,
  parents,
  students,
  teachers,
  type Attendance,
  type Class,
  type Lesson,
  type Student,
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

type AttendanceList = Attendance & {
  student: Student;
  lesson: Lesson & {
    subject: Subject;
    class: Class;
    teacher: Teacher;
  };
};

const AttendanceListPage = async ({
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
          columns: { id: true },
        })
      : [];
  const parentStudentIds = parentChildren.map((c) => c.id);

  const dataAll = await db.query.attendances.findMany({
    with: {
      student: true,
      lesson: {
        with: {
          subject: true,
          class: true,
          teacher: true,
        },
      },
    },
    orderBy: desc(attendances.date),
  });

  const filtered = dataAll.filter((attendance) => {
    if (queryParams.classId && attendance.lesson.classId !== queryParams.classId) {
      return false;
    }
    if (queryParams.teacherId && attendance.lesson.teacherId !== queryParams.teacherId) {
      return false;
    }
    if (queryParams.search) {
      const search = queryParams.search.toLowerCase();
      const matchesName = attendance.student.name.toLowerCase().includes(search);
      const matchesSurname = attendance.student.surname
        .toLowerCase()
        .includes(search);
      if (!matchesName && !matchesSurname) return false;
    }
    if (role === "teacher" && teacher && attendance.lesson.teacherId !== teacher.id) {
      return false;
    }
    if (role === "student" && student && attendance.studentId !== student.id) {
      return false;
    }
    if (role === "parent" && parent) {
      if (parentStudentIds.length === 0 || !parentStudentIds.includes(attendance.studentId)) {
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
        <h1 className="hidden md:block text-lg font-semibold">
          Attendance Records
        </h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto mb-8">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {(role === "admin" || role === "teacher") && (
              <FormContainer table="attendance" type="create" />
            )}
          </div>
        </div>
      </div>
      {/* LIST */}
      <DataTable
        columns={columns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search attendance..."
      />
      {/* PAGINATION */}
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default AttendanceListPage;
