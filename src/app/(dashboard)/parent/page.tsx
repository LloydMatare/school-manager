import Announcements from "@/components/Announcements";
import BigCalendarContainer from "@/components/BigCalendarContainer";
import { db } from "@/lib/db";
import {
  assignments,
  exams,
  fees,
  lessons,
  parents,
  results,
  students,
} from "@/lib/schema";
import { auth } from "@clerk/nextjs/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

const ParentPage = async () => {
  const { userId } = auth();
  const currentUserId = userId;

  const parent = await db.query.parents.findFirst({
    where: eq(parents.clerkId, currentUserId!),
  });
  const studentsData = parent
    ? await db.query.students.findMany({
        where: eq(students.parentId, parent.id),
        with: { class: true, grade: true },
      })
    : [];

  const childIds = studentsData.map((s) => s.id);
  const classIds = studentsData.map((s) => s.classId).filter(Boolean) as string[];

  const upcomingFees =
    childIds.length === 0
      ? []
      : await db.query.fees.findMany({
          where: and(
            or(
              inArray(fees.studentId, childIds),
              classIds.length > 0 ? inArray(fees.classId, classIds) : sql`false`,
              and(isNull(fees.classId), isNull(fees.studentId))
            ),
            or(eq(fees.paid, false), isNull(fees.paid))
          ),
          with: { class: true, student: true },
          orderBy: asc(fees.dueDate),
          limit: 5,
        });

  const recentResults =
    childIds.length === 0
      ? []
      : await db.query.results.findMany({
          where: inArray(results.studentId, childIds),
          with: { student: true, exam: true, assignment: true },
          orderBy: desc(results.createdAt),
          limit: 5,
        });

  const lessonIds =
    classIds.length === 0
      ? []
      : (
          await db
            .select({ id: lessons.id })
            .from(lessons)
            .where(inArray(lessons.classId, classIds))
        ).map((r) => r.id);

  const upcomingExams =
    lessonIds.length === 0
      ? []
      : await db.query.exams.findMany({
          where: and(inArray(exams.lessonId, lessonIds), gte(exams.startTime, new Date())),
          with: { lesson: { with: { subject: true, class: true } } },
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
          with: { lesson: { with: { subject: true, class: true } } },
          orderBy: asc(assignments.dueDate),
          limit: 5,
        });

  return (
    <div className="flex-1 p-4 flex gap-4 flex-col xl:flex-row">
      {/* LEFT */}
      <div className="w-full xl:w-2/3 space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">My Children</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {studentsData.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                No students linked to this parent account yet.
              </div>
            ) : (
              studentsData.map((s) => (
                <Link
                  key={s.id}
                  href={`/list/students/${s.id}`}
                  className="flex items-center justify-between rounded-md border border-gray-200 p-3 hover:bg-gray-50 transition-colors"
                >
                  <div>
                    <div className="font-medium">
                      {s.name} {s.surname}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {s.class?.name || "No class"} • Grade{" "}
                      {s.grade?.level ?? "-"}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {s.rollNumber || ""}
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {studentsData.length > 0 && (
          <div className="bg-white p-4 rounded-md">
            <h1 className="text-xl font-semibold">
              Schedule ({studentsData[0].name} {studentsData[0].surname})
            </h1>
            <BigCalendarContainer type="classId" id={studentsData[0].classId} />
          </div>
        )}
      </div>
      {/* RIGHT */}
      <div className="w-full xl:w-1/3 flex flex-col gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Quick Stats</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-md bg-gray-50 p-3">
              <div className="text-lg font-semibold">{studentsData.length}</div>
              <div className="text-xs text-muted-foreground">Children</div>
            </div>
            <div className="rounded-md bg-gray-50 p-3">
              <div className="text-lg font-semibold">{upcomingFees.length}</div>
              <div className="text-xs text-muted-foreground">Due Fees</div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
                      {e.lesson?.class?.name || "Class"} •{" "}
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
                      {a.lesson?.class?.name || "Class"} •{" "}
                      {a.lesson?.subject?.name || "Subject"} • Due{" "}
                      {a.dueDate
                        ? new Date(a.dueDate).toLocaleDateString()
                        : "-"}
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
                    {f.student
                      ? `${f.student.name} ${f.student.surname}`
                      : f.class?.name || "School-wide"}
                  </div>
                </Link>
              ))
            )}
            <Link href="/list/fees" className="text-sm text-primary font-medium">
              View all fees
            </Link>
          </CardContent>
        </Card>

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
                    {r.student?.name} {r.student?.surname}
                  </div>
                </Link>
              ))
            )}
            <Link
              href="/list/results"
              className="text-sm text-primary font-medium"
            >
              View all results
            </Link>
          </CardContent>
        </Card>

        <Announcements />
      </div>
    </div>
  );
};

export default ParentPage;
