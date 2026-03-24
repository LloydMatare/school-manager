export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import {
  assignments,
  classes,
  exams,
  grades,
  lessons,
  parents,
  students,
  subjects,
  teachers,
} from "@/lib/schema";
import { asc, eq, inArray, sql } from "drizzle-orm";


export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const table = searchParams.get('table');
    const type = searchParams.get('type');
    const id = searchParams.get('id');

    const { userId, sessionClaims } = auth();
    const role = (sessionClaims?.publicMetadata as { role?: string })?.role;
    const currentUserId = userId;
    const currentTeacher =
      role === "teacher" && currentUserId
        ? await db.query.teachers.findFirst({
            where: eq(teachers.clerkId, currentUserId),
          })
        : null;

    let relatedData = {};

    if (type !== "delete") {
      switch (table) {
        case "subject":
          const subjectTeachers = await db.query.teachers.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(teachers.name),
          });
          relatedData = { teachers: subjectTeachers };
          break;
        case "class":
          const classGrades = await db.query.grades.findMany({
            columns: { id: true, level: true },
            orderBy: asc(grades.level),
          });
          const classTeachers = await db.query.teachers.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(teachers.name),
          });
          relatedData = { teachers: classTeachers, grades: classGrades };
          break;
        case "teacher":
          const teacherSubjects = await db.query.subjects.findMany({
            columns: { id: true, name: true },
            orderBy: asc(subjects.name),
          });
          relatedData = { subjects: teacherSubjects };
          break;
        case "student":
          const studentGrades = await db.query.grades.findMany({
            columns: { id: true, level: true },
            orderBy: asc(grades.level),
          });
          const classRows = await db
            .select({
              id: classes.id,
              name: classes.name,
              capacity: classes.capacity,
              studentCount: sql<number>`count(${students.id})`.mapWith(Number),
            })
            .from(classes)
            .leftJoin(students, eq(students.classId, classes.id))
            .groupBy(classes.id);
          const studentClasses = classRows.map((row) => ({
            id: row.id,
            name: row.name,
            capacity: row.capacity,
            _count: { students: row.studentCount },
          }));
          const studentParents = await db.query.parents.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(parents.name),
          });
          relatedData = {
            classes: studentClasses,
            grades: studentGrades,
            parents: studentParents,
          };
          break;
        case "exam": {
          const lessonsList = await db.query.lessons.findMany({
            where:
              role === "teacher" && currentTeacher
                ? eq(lessons.teacherId, currentTeacher.id)
                : undefined,
            columns: { id: true, name: true },
            orderBy: asc(lessons.name),
          });
          relatedData = { lessons: lessonsList };
          break;
        }
        case "assignment":
          const assignmentLessons = await db.query.lessons.findMany({
            where:
              role === "teacher" && currentTeacher
                ? eq(lessons.teacherId, currentTeacher.id)
                : undefined,
            columns: { id: true, name: true },
            orderBy: asc(lessons.name),
          });
          relatedData = { lessons: assignmentLessons };
          break;
        case "result":
          const studentsList = await db.query.students.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(students.name),
          });
          const examsList = await db.query.exams.findMany({
            columns: { id: true, title: true },
            orderBy: asc(exams.title),
          });
          const assignmentsList = await db.query.assignments.findMany({
            columns: { id: true, title: true },
            orderBy: asc(assignments.title),
          });
          relatedData = {
            students: studentsList,
            exams: examsList,
            assignments: assignmentsList,
          };
          break;
        case "lesson":
          const lessonSubjects = await db.query.subjects.findMany({
            columns: { id: true, name: true },
            orderBy: asc(subjects.name),
          });
          const lessonClasses = await db.query.classes.findMany({
            columns: { id: true, name: true },
            orderBy: asc(classes.name),
          });
          const lessonTeachers = await db.query.teachers.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(teachers.name),
          });
          relatedData = {
            subjects: lessonSubjects,
            classes: lessonClasses,
            teachers: lessonTeachers,
          };
          break;
        case "attendance":
          const attendanceLessons = await db.query.lessons.findMany({
            where:
              role === "teacher" && currentTeacher
                ? eq(lessons.teacherId, currentTeacher.id)
                : undefined,
            columns: { id: true, name: true },
            orderBy: asc(lessons.name),
          });
          const attendanceStudents = await db.query.students.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(students.name),
          });
          relatedData = {
            lessons: attendanceLessons,
            students: attendanceStudents,
          };
          break;
        case "event":
          const eventClasses = await db.query.classes.findMany({
            columns: { id: true, name: true },
            orderBy: asc(classes.name),
          });
          relatedData = { classes: eventClasses };
          break;
        case "announcement":
          const announcementClasses = await db.query.classes.findMany({
            columns: { id: true, name: true },
            orderBy: asc(classes.name),
          });
          relatedData = { classes: announcementClasses };
          break;
        case "message":
          const messageClasses = await db.query.classes.findMany({
            columns: { id: true, name: true },
            orderBy: asc(classes.name),
          });
          relatedData = { classes: messageClasses };
          break;
        case "fee":
          const feeClasses = await db.query.classes.findMany({
            columns: { id: true, name: true },
            orderBy: asc(classes.name),
          });
          const feeStudents = await db.query.students.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(students.name),
          });
          relatedData = { classes: feeClasses, students: feeStudents };
          break;
        case "parent":
          const allStudents = await db.query.students.findMany({
            columns: { id: true, name: true, surname: true },
            orderBy: asc(students.name),
          });

          if (type === "update" && id) {
            const parent = await db.query.parents.findFirst({
              where: eq(parents.id, String(id)),
              with: { students: true },
            });
            relatedData = { students: allStudents, parentData: parent };
          } else {
            relatedData = { students: allStudents };
          }
          break;
      }
    }

    return NextResponse.json(relatedData);
  } catch (error) {
    console.error("Error fetching form data:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
