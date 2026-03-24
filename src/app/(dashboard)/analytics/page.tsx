export const dynamic = "force-dynamic";

import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import {
  assignments,
  classes,
  exams,
  lessons,
  parents,
  results,
  students,
  teachers,
} from "@/lib/schema";
import { getCurrentUserRole } from "@/lib/auth";
import { count, eq, inArray, or, sql } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AnalyticsPage() {
  const { userId } = auth();
  const role = await getCurrentUserRole();

  if (role !== "admin" && role !== "teacher") {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Analytics</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            You do not have access to analytics.
          </CardContent>
        </Card>
      </div>
    );
  }

  // Base stats (admin: global, teacher: scoped)
  let classIds: string[] | null = null;
  let teacherId: string | null = null;

  if (role === "teacher") {
    const teacher = userId
      ? await db.query.teachers.findFirst({
          where: eq(teachers.clerkId, userId),
          columns: { id: true },
        })
      : null;
    teacherId = teacher?.id ?? null;
    if (!teacherId) classIds = [];
    else {
      const supervised = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.supervisorId, teacherId));
      const taught = await db
        .select({ classId: lessons.classId })
        .from(lessons)
        .where(eq(lessons.teacherId, teacherId));
      classIds = Array.from(
        new Set([
          ...supervised.map((r) => r.id),
          ...(taught.map((r) => r.classId).filter(Boolean) as string[]),
        ])
      );
    }
  }

  const globalCounts = await Promise.all([
    db.select({ v: count() }).from(teachers),
    db.select({ v: count() }).from(students),
    db.select({ v: count() }).from(parents),
    db.select({ v: count() }).from(classes),
    db.select({ v: count() }).from(lessons),
  ]);

  const [teacherCount, studentCount, parentCount, classCount, lessonCount] =
    globalCounts.map((r) => r[0]?.v ?? 0);

  const scopedStudentCount =
    role === "teacher"
      ? classIds && classIds.length > 0
        ? (
            await db
              .select({ v: count() })
              .from(students)
              .where(inArray(students.classId, classIds))
          )[0]?.v ?? 0
        : 0
      : studentCount;

  let avgScore = 0;
  if (role === "teacher") {
    if (teacherId) {
      const teacherLessonRows = await db
        .select({ id: lessons.id })
        .from(lessons)
        .where(eq(lessons.teacherId, teacherId));
      const teacherLessonIds = teacherLessonRows.map((r) => r.id);

      const examRows =
        teacherLessonIds.length > 0
          ? await db
              .select({ id: exams.id })
              .from(exams)
              .where(inArray(exams.lessonId, teacherLessonIds))
          : [];
      const assignmentRows =
        teacherLessonIds.length > 0
          ? await db
              .select({ id: assignments.id })
              .from(assignments)
              .where(inArray(assignments.lessonId, teacherLessonIds))
          : [];
      const examIds = examRows.map((r) => r.id);
      const assignmentIds = assignmentRows.map((r) => r.id);

      const rows =
        examIds.length > 0 || assignmentIds.length > 0
          ? await db
              .select({ score: results.score })
              .from(results)
              .where(
                or(
                  examIds.length > 0
                    ? inArray(results.examId, examIds)
                    : sql`false`,
                  assignmentIds.length > 0
                    ? inArray(results.assignmentId, assignmentIds)
                    : sql`false`
                )
              )
          : [];

      avgScore =
        rows.length > 0
          ? rows.reduce((acc, r) => acc + r.score, 0) / rows.length
          : 0;
    }
  } else {
    const rows = await db.select({ score: results.score }).from(results);
    avgScore =
      rows.length > 0
        ? rows.reduce((acc, r) => acc + r.score, 0) / rows.length
        : 0;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          {role === "admin"
            ? "School-wide metrics"
            : "Your teaching and class metrics"}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Students
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">
            {scopedStudentCount}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Classes
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">
            {role === "teacher" ? classIds?.length ?? 0 : classCount}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Lessons
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">
            {lessonCount}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Avg Score
            </CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">
            {Number.isFinite(avgScore) ? avgScore.toFixed(1) : "0.0"}%
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Counts</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-1">
            <div>Teachers: {teacherCount}</div>
            <div>Parents: {parentCount}</div>
            <div>Students: {studentCount}</div>
            <div>Classes: {classCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Report card and deeper analytics can be built on top of submissions and
            question-level data (MCQ + written responses).
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
