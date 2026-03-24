export const dynamic = "force-dynamic";

import Announcements from "@/components/Announcements";
import BigCalendarContainer from "@/components/BigCalendarContainer";
import BigCalendar from "@/components/BigCalender";
import EventCalendar from "@/components/EventCalendar";
import { db } from "@/lib/db";
import { assignments, exams, fees, lessons, results, students } from "@/lib/schema";
import { auth } from "@clerk/nextjs/server";
import StudentAttendanceCard from "@/components/StudentAttendanceCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";

const StudentPage = async () => {
  const { userId } = auth();

  const student = await db.query.students.findFirst({
    where: eq(students.clerkId, userId!),
    with: { class: true, grade: true },
  });

  if (!student) {
    return (
      <div className="p-4">
        <Card>
          <CardHeader>
            <CardTitle>Student Dashboard</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            No student record found for this account.
          </CardContent>
        </Card>
      </div>
    );
  }

  const upcomingFees = await db.query.fees.findMany({
    where: and(
      or(
        eq(fees.studentId, student.id),
        student.classId ? eq(fees.classId, student.classId) : sql`false`,
        and(isNull(fees.classId), isNull(fees.studentId))
      ),
      or(eq(fees.paid, false), isNull(fees.paid))
    ),
    with: { class: true },
    orderBy: asc(fees.dueDate),
    limit: 5,
  });

  const recentResults = await db.query.results.findMany({
    where: eq(results.studentId, student.id),
    with: { exam: true, assignment: true },
    orderBy: desc(results.createdAt),
    limit: 5,
  });

  const classLessons = await db.query.lessons.findMany({
    where: eq(lessons.classId, student.classId),
    with: { subject: true, teacher: true },
    orderBy: asc(lessons.startTime),
    limit: 6,
  });

  const lessonIds = (
    await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.classId, student.classId))
  ).map((r) => r.id);

  const upcomingExams =
    lessonIds.length === 0
      ? []
      : await db.query.exams.findMany({
          where: and(inArray(exams.lessonId, lessonIds), gte(exams.startTime, new Date())),
          with: { lesson: { with: { subject: true } } },
          orderBy: asc(exams.startTime),
          limit: 5,
        });

  const upcomingAssignments =
    lessonIds.length === 0
      ? []
      : await db.query.assignments.findMany({
          where: and(
            inArray(assignments.lessonId, lessonIds),
            or(isNull(assignments.dueDate), gte(assignments.dueDate, new Date()))
          ),
          with: { lesson: { with: { subject: true } } },
          orderBy: asc(assignments.dueDate),
          limit: 5,
        });

  return (
    <div className="p-4 flex gap-4 flex-col xl:flex-row">
      {/* LEFT */}
      <div className="w-full xl:w-2/3">
        <div className="h-full bg-white p-4 rounded-md">
          <h1 className="text-xl font-semibold">
            Schedule ({student.class?.name || "My Class"})
          </h1>
          <BigCalendarContainer type="classId" id={student.classId} />
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">My Lessons</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {classLessons.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No lessons found for your class yet.
                </div>
              ) : (
                classLessons.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-md border border-gray-200 p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-medium truncate">
                        {l.subject?.name || l.name}
                      </div>
                      <div className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(l.startTime).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {l.teacher
                        ? `${l.teacher.name} ${l.teacher.surname}`
                        : "Teacher"}
                    </div>
                  </div>
                ))
              )}
              <Link
                href="/list/lessons"
                className="text-sm text-primary font-medium"
              >
                View all lessons
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Upcoming Exams</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcomingExams.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No upcoming exams.
                </div>
              ) : (
                upcomingExams.map((e) => (
                  <Link
                    key={e.id}
                    href={`/list/exams/${e.id}`}
                    className="block rounded-md border border-gray-200 p-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="font-medium truncate">{e.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {e.lesson?.subject?.name || "Subject"} •{" "}
                      {new Date(e.startTime).toLocaleString()}
                    </div>
                  </Link>
                ))
              )}
              <Link href="/list/exams" className="text-sm text-primary font-medium">
                View exams
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-md bg-gray-50 p-3">
                <div className="text-lg font-semibold">
                  Grade {student.grade?.level ?? "-"}
                </div>
                <div className="text-xs text-muted-foreground">Grade</div>
              </div>
              <div className="rounded-md bg-gray-50 p-3">
                <StudentAttendanceCard id={student.id} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Upcoming Fees</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcomingFees.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No unpaid fees found.
                </div>
              ) : (
                upcomingFees.map((f) => (
                  <Link
                    key={f.id}
                    href={`/list/fees/${f.id}`}
                    className="block rounded-md border border-gray-200 p-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-medium truncate">{f.title}</div>
                      <div className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(f.dueDate).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {f.class?.name || "School-wide"}
                    </div>
                  </Link>
                ))
              )}
              <Link href="/list/fees" className="text-sm text-primary font-medium">
                View fees
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Upcoming Assignments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcomingAssignments.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No upcoming assignments.
                </div>
              ) : (
                upcomingAssignments.map((a) => (
                  <Link
                    key={a.id}
                    href={`/list/assignments/${a.id}`}
                    className="block rounded-md border border-gray-200 p-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="font-medium truncate">{a.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {a.lesson?.subject?.name || "Subject"} • Due{" "}
                      {a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "-"}
                    </div>
                  </Link>
                ))
              )}
              <Link
                href="/list/assignments"
                className="text-sm text-primary font-medium"
              >
                View assignments
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
      {/* RIGHT */}
      <div className="w-full xl:w-1/3 flex flex-col gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Recent Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentResults.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                No results found.
              </div>
            ) : (
              recentResults.map((r) => (
                <Link
                  key={r.id}
                  href={`/list/results/${r.id}`}
                  className="block rounded-md border border-gray-200 p-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium truncate">
                      {r.exam?.title || r.assignment?.title || "Assessment"}
                    </div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap">
                      {r.score}%
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </div>
                </Link>
              ))
            )}
            <Link
              href="/list/results"
              className="text-sm text-primary font-medium"
            >
              View results
            </Link>
          </CardContent>
        </Card>

        <EventCalendar />
        <Announcements />
      </div>
    </div>
  );
};

export default StudentPage;
