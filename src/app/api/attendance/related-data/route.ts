//@ts-nocheck
// app/api/attendance/related-data/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { classes, lessons, students, teachers, parents } from "@/lib/schema";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { auth } from "@clerk/nextjs/server";
import { getCurrentUserRole } from "@/lib/auth";

export async function GET() {
  try {
    const { userId } = auth();
    const role = await getCurrentUserRole();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Build query conditions based on role
    let lessonTeacherId: string | null = null;
    let studentFilterIds: string[] | null = null;

    if (role === "teacher") {
      const teacher = await db.query.teachers.findFirst({
        where: eq(teachers.clerkId, userId),
      });
      lessonTeacherId = teacher?.id ?? null;

      if (lessonTeacherId) {
        const teacherLessons = await db
          .select({ classId: lessons.classId })
          .from(lessons)
          .where(eq(lessons.teacherId, lessonTeacherId));
        const supervisedClasses = await db
          .select({ classId: classes.id })
          .from(classes)
          .where(eq(classes.supervisorId, lessonTeacherId));

        const classIds = Array.from(
          new Set(teacherLessons.map((row) => row.classId))
        );
        for (const r of supervisedClasses) classIds.push(r.classId);
        const uniqClassIds = Array.from(new Set(classIds.filter(Boolean)));

        if (uniqClassIds.length > 0) {
          const classStudents = await db
            .select({ id: students.id })
            .from(students)
            .where(inArray(students.classId, uniqClassIds as string[]));

          studentFilterIds = classStudents.map((row) => row.id);
        } else {
          studentFilterIds = [];
        }
      }
    } else if (role === "student") {
      const student = await db.query.students.findFirst({
        where: eq(students.clerkId, userId),
      });
      studentFilterIds = student ? [student.id] : [];
    } else if (role === "parent") {
      const parent = await db.query.parents.findFirst({
        where: eq(parents.clerkId, userId),
      });
      if (parent) {
        const parentStudents = await db
          .select({ id: students.id })
          .from(students)
          .where(eq(students.parentId, parent.id));
        studentFilterIds = parentStudents.map((row) => row.id);
      } else {
        studentFilterIds = [];
      }
    }

    const [lessons, students] = await Promise.all([
      db.query.lessons.findMany({
        where: lessonTeacherId
          ? eq(lessons.teacherId, lessonTeacherId)
          : undefined,
        with: {
          subject: true,
          class: true,
        },
        orderBy: desc(lessons.createdAt),
      }),
      db.query.students.findMany({
        where:
          studentFilterIds !== null
            ? inArray(students.id, studentFilterIds)
            : undefined,
        columns: {
          id: true,
          name: true,
          surname: true,
        },
        with: {
          class: {
            columns: {
              name: true,
            },
          },
        },
        orderBy: asc(students.name),
      }),
    ]);

    // Transform lessons data
    const formattedLessons = lessons.map(lesson => ({
      id: lesson.id,
      name: `${lesson.subject.name} - ${lesson.class.name}`
    }));

    // Transform students data
    const formattedStudents = students.map(student => ({
      id: student.id,
      name: student.name,
      surname: student.surname,
      className: student.class?.name || 'No Class'
    }));

    return NextResponse.json({
      success: true,
      data: {
        lessons: formattedLessons,
        students: formattedStudents
      }
    });

  } catch (error) {
    console.error('Error fetching related data:', error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
