export const dynamic = "force-dynamic";

import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { parents, results, students, teachers } from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns, ResultList } from "./columns";
import FilterSort from "@/components/FilterSort";
import { desc, eq } from "drizzle-orm";

const ResultListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId, sessionClaims } = auth();
  const role = (sessionClaims?.publicMetadata as { role?: string })?.role;
  const currentUserId = userId;

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  const dataRes = await db.query.results.findMany({
    with: {
      student: true,
      exam: {
        with: {
          lesson: {
            with: {
              class: true,
              teacher: true,
            },
          },
        },
      },
      assignment: {
        with: {
          lesson: {
            with: {
              class: true,
              teacher: true,
            },
          },
        },
      },
    },
    orderBy: desc(results.createdAt),
  });

  const currentTeacher =
    role === "teacher"
      ? await db.query.teachers.findFirst({
          where: eq(teachers.clerkId, currentUserId!),
        })
      : null;
  const currentStudent =
    role === "student"
      ? await db.query.students.findFirst({
          where: eq(students.clerkId, currentUserId!),
        })
      : null;
  const currentParent =
    role === "parent"
      ? await db.query.parents.findFirst({
          where: eq(parents.clerkId, currentUserId!),
        })
      : null;

  const filtered = dataRes.filter((item) => {
    if (queryParams.studentId && item.studentId !== queryParams.studentId) {
      return false;
    }

    const lessonClassId =
      item.exam?.lesson?.classId || item.assignment?.lesson?.classId;
    if (queryParams.classId && lessonClassId !== queryParams.classId) {
      return false;
    }

    if (queryParams.search) {
      const search = queryParams.search.toLowerCase();
      const matchesTitle =
        item.exam?.title?.toLowerCase().includes(search) ||
        item.assignment?.title?.toLowerCase().includes(search);
      const matchesStudent =
        item.student?.name?.toLowerCase().includes(search) ||
        item.student?.surname?.toLowerCase().includes(search);
      if (!matchesTitle && !matchesStudent) return false;
    }

    if (role === "teacher") {
      if (!currentTeacher) return false;
      const teacherId =
        item.exam?.lesson?.teacherId || item.assignment?.lesson?.teacherId;
      if (teacherId !== currentTeacher.id) return false;
    } else if (role === "student") {
      if (!currentStudent) return false;
      if (item.studentId !== currentStudent.id) return false;
    } else if (role === "parent") {
      if (!currentParent) return false;
      if (item.student?.parentId !== currentParent.id) return false;
    }

    return true;
  });

  const count = filtered.length;
  const dataResPaginated = filtered.slice(
    ITEM_PER_PAGE * (p - 1),
    ITEM_PER_PAGE * (p - 1) + ITEM_PER_PAGE
  );

  // Transform data with better structure and calculate grades
  const data: ResultList[] = dataResPaginated
    .map((item) => {
      const assessment = item.exam || item.assignment;

      if (!assessment) {
        console.warn(
          `❌ Skipped result ID ${item.id} — no exam or assignment.`
        );
        return null;
      }

      const isExam = "startTime" in assessment;
      const maxScore = isExam ? 100 : (assessment as any).totalPoints || 100;
      const percentage = (item.score / maxScore) * 100;

      // Calculate grade
      let grade = "";
      if (percentage >= 90) grade = "A+";
      else if (percentage >= 85) grade = "A";
      else if (percentage >= 80) grade = "A-";
      else if (percentage >= 75) grade = "B+";
      else if (percentage >= 70) grade = "B";
      else if (percentage >= 65) grade = "B-";
      else if (percentage >= 60) grade = "C+";
      else if (percentage >= 55) grade = "C";
      else if (percentage >= 50) grade = "C-";
      else if (percentage >= 45) grade = "D+";
      else if (percentage >= 40) grade = "D";
      else grade = "F";

      return {
        id: item.id,
        title: assessment.title,
        studentName: item.student.name,
        studentSurname: item.student.surname,
        teacherName: assessment.lesson.teacher.name,
        teacherSurname: assessment.lesson.teacher.surname,
        score: item.score,
        maxScore: maxScore,
        className: assessment.lesson.class.name,
        startTime: isExam
          ? (assessment as any).startTime
          : (assessment as any).startDate,
        type: isExam ? "exam" : "assignment",
        percentage: percentage,
        grade: grade,
      };
    })
    .filter(Boolean) as ResultList[];

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      <div className="flex items-center justify-between">
        <h1 className="hidden md:block text-lg font-semibold">All Results</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto mb-8">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {(role === "admin" || role === "teacher") && (
              <FormContainer table="result" type="create" />
            )}
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data}
        searchKey="title"
        searchPlaceholder="Search results..."
      />
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default ResultListPage;
