export const dynamic = "force-dynamic";

import Announcements from "@/components/Announcements";
import BigCalendarContainer from "@/components/BigCalendarContainer";
import { db } from "@/lib/db";
import { assignments, classes, exams, lessons, students, teachers } from "@/lib/schema";
import { auth } from "@clerk/nextjs/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, isNull, or } from "drizzle-orm";

const TeacherPage = async () => {
  const { userId } = auth();
  const teacher = await db.query.teachers.findFirst({
    where: eq(teachers.clerkId, userId!),
  });

  if (!teacher) {
    return (
      <div className="p-4">
        <Card>
          <CardHeader>
            <CardTitle>Teacher Dashboard</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            No teacher record found for this account.
          </CardContent>
        </Card>
      </div>
    );
  }

  const myLessons = await db.query.lessons.findMany({
    where: eq(lessons.teacherId, teacher.id),
    with: { subject: true, class: true },
    orderBy: desc(lessons.createdAt),
    limit: 6,
  });

  const teacherLessonIds = (
    await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.teacherId, teacher.id))
  ).map((r) => r.id);

  const upcomingExams =
    teacherLessonIds.length === 0
      ? []
      : await db.query.exams.findMany({
          where: and(
            inArray(exams.lessonId, teacherLessonIds),
            gte(exams.startTime, new Date())
          ),
          with: { lesson: { with: { subject: true, class: true } } },
          orderBy: asc(exams.startTime),
          limit: 5,
        });

  const upcomingAssignments =
    teacherLessonIds.length === 0
      ? []
      : await db.query.assignments.findMany({
          where: and(
            inArray(assignments.lessonId, teacherLessonIds),
            or(isNull(assignments.dueDate), gte(assignments.dueDate, new Date()))
          ),
          with: { lesson: { with: { subject: true, class: true } } },
          orderBy: asc(assignments.dueDate),
          limit: 5,
        });

  const lessonClassIds = myLessons
    .map((l) => l.classId)
    .filter(Boolean) as string[];
  const myClasses = await db.query.classes.findMany({
    where:
      lessonClassIds.length > 0
        ? or(eq(classes.supervisorId, teacher.id), inArray(classes.id, lessonClassIds))
        : eq(classes.supervisorId, teacher.id),
    with: { grade: true },
    orderBy: desc(classes.createdAt),
    limit: 6,
  });
  const myClassIds = myClasses.map((c) => c.id);

  const myStudents =
    myClassIds.length > 0
      ? await db.query.students.findMany({
          where: inArray(students.classId, myClassIds),
          with: { class: true },
          orderBy: desc(students.createdAt),
          limit: 8,
        })
      : [];

  return (
    <div className="flex-1 p-4 flex gap-4 flex-col xl:flex-row">
      {/* LEFT */}
      <div className="w-full xl:w-2/3">
        <div className="h-full bg-white p-4 rounded-md">
          <h1 className="text-xl font-semibold">Schedule</h1>
          <BigCalendarContainer type="teacherId" id={teacher.id} />
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">My Classes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {myClasses.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No classes assigned.
                </div>
              ) : (
                myClasses.map((c) => (
                  <Link
                    key={c.id}
                    href={`/list/classes/${c.id}`}
                    className="block rounded-md border border-gray-200 p-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-muted-foreground">
                      Grade {c.grade?.level ?? "-"} • Capacity {c.capacity}
                    </div>
                  </Link>
                ))
              )}
              <Link
                href={`/list/classes?supervisorId=${teacher.id}`}
                className="text-sm text-primary font-medium"
              >
                View all classes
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
                      {e.lesson?.class?.name || "Class"} •{" "}
                      {e.lesson?.subject?.name || "Subject"} •{" "}
                      {new Date(e.startTime).toLocaleString()}
                    </div>
                  </Link>
                ))
              )}
              <Link href="/list/exams" className="text-sm text-primary font-medium">
                Manage exams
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
                Manage assignments
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Recent Students</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {myStudents.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No students found for your classes.
                </div>
              ) : (
                myStudents.map((s) => (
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
                        {s.class?.name || "No class"}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {s.email || "-"}
                    </div>
                  </Link>
                ))
              )}
              <Link href="/list/students" className="text-sm text-primary font-medium">
                View students
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
      {/* RIGHT */}
      <div className="w-full xl:w-1/3 flex flex-col gap-8">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Quick Stats</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-md bg-gray-50 p-3">
              <div className="text-lg font-semibold">{myClasses.length}</div>
              <div className="text-xs text-muted-foreground">Classes</div>
            </div>
            <div className="rounded-md bg-gray-50 p-3">
              <div className="text-lg font-semibold">{myStudents.length}</div>
              <div className="text-xs text-muted-foreground">Students</div>
            </div>
            <div className="rounded-md bg-gray-50 p-3">
              <div className="text-lg font-semibold">{myLessons.length}</div>
              <div className="text-xs text-muted-foreground">Lessons</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">My Lessons</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {myLessons.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                No lessons assigned.
              </div>
            ) : (
              myLessons.map((l) => (
                <div
                  key={l.id}
                  className="rounded-md border border-gray-200 p-3"
                >
                  <div className="font-medium">{l.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {l.subject?.name || "Subject"} • {l.class?.name || "Class"}
                  </div>
                </div>
              ))
            )}
            <Link
              href={`/list/lessons?teacherId=${teacher.id}`}
              className="text-sm text-primary font-medium"
            >
              View lessons
            </Link>
          </CardContent>
        </Card>

        <Announcements />
      </div>
    </div>
  );
};

export default TeacherPage;
