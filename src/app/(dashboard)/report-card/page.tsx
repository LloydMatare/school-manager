export const dynamic = "force-dynamic";

import { auth } from "@clerk/nextjs/server";
import { getCurrentUserRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { parents, results, students } from "@/lib/schema";
import { eq, inArray, desc } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function letterGrade(pct: number) {
  if (pct >= 90) return "A+";
  if (pct >= 85) return "A";
  if (pct >= 80) return "A-";
  if (pct >= 75) return "B+";
  if (pct >= 70) return "B";
  if (pct >= 65) return "B-";
  if (pct >= 60) return "C+";
  if (pct >= 55) return "C";
  if (pct >= 50) return "C-";
  if (pct >= 45) return "D+";
  if (pct >= 40) return "D";
  return "F";
}

type SubjectAgg = { subject: string; avg: number; count: number };

function aggregateResults(rows: any[]): SubjectAgg[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const r of rows) {
    const subj =
      r.exam?.lesson?.subject?.name ??
      r.assignment?.lesson?.subject?.name ??
      "Unknown";
    const cur = map.get(subj) ?? { total: 0, count: 0 };
    cur.total += Number(r.score ?? 0);
    cur.count += 1;
    map.set(subj, cur);
  }
  return Array.from(map.entries())
    .map(([subject, v]) => ({
      subject,
      avg: v.count > 0 ? v.total / v.count : 0,
      count: v.count,
    }))
    .sort((a, b) => b.avg - a.avg);
}

export default async function ReportCardPage() {
  const { userId } = auth();
  const role = await getCurrentUserRole();

  if (role !== "student" && role !== "parent") {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Report Card</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Report cards are available for students and parents.
          </CardContent>
        </Card>
      </div>
    );
  }

  if (role === "student") {
    const student = userId
      ? await db.query.students.findFirst({
          where: eq(students.clerkId, userId),
          with: { class: true, grade: true },
        })
      : null;

    if (!student) {
      return (
        <div className="p-6">
          <Card>
            <CardHeader>
              <CardTitle>Report Card</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              No student record found for this account.
            </CardContent>
          </Card>
        </div>
      );
    }

    const res = await db.query.results.findMany({
      where: eq(results.studentId, student.id),
      with: {
        exam: { with: { lesson: { with: { subject: true } } } },
        assignment: { with: { lesson: { with: { subject: true } } } },
      },
      orderBy: desc(results.createdAt),
    });

    const perSubject = aggregateResults(res);
    const overall =
      res.length > 0 ? res.reduce((acc, r) => acc + r.score, 0) / res.length : 0;

    return (
      <div className="p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">Report Card</h1>
          <p className="text-sm text-muted-foreground">
            {student.name} {student.surname} • {student.class?.name} • Grade{" "}
            {student.grade?.level ?? "-"}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">
                Overall Average
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {overall.toFixed(1)}% ({letterGrade(overall)})
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">
                Assessments
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {res.length}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">
                Subjects
              </CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">
              {perSubject.length}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">By Subject</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {perSubject.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                No marked results yet.
              </div>
            ) : (
              perSubject.map((s) => (
                <div
                  key={s.subject}
                  className="flex items-center justify-between rounded-md border border-gray-200 p-3"
                >
                  <div className="font-medium">{s.subject}</div>
                  <div className="text-sm text-muted-foreground">
                    {s.avg.toFixed(1)}% ({letterGrade(s.avg)}) • {s.count} item
                    {s.count === 1 ? "" : "s"}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Parent view: show a report card per child
  const parent = userId
    ? await db.query.parents.findFirst({
        where: eq(parents.clerkId, userId),
        columns: { id: true, name: true, surname: true },
      })
    : null;
  if (!parent) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Report Card</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            No parent record found for this account.
          </CardContent>
        </Card>
      </div>
    );
  }

  const kids = await db.query.students.findMany({
    where: eq(students.parentId, parent.id),
    with: { class: true, grade: true },
  });
  const kidIds = kids.map((k) => k.id);

  const allResults =
    kidIds.length > 0
      ? await db.query.results.findMany({
          where: inArray(results.studentId, kidIds),
          with: {
            student: true,
            exam: { with: { lesson: { with: { subject: true } } } },
            assignment: { with: { lesson: { with: { subject: true } } } },
          },
          orderBy: desc(results.createdAt),
        })
      : [];

  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Report Cards</h1>
        <p className="text-sm text-muted-foreground">
          {parent.name} {parent.surname}
        </p>
      </div>

      {kids.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">No Students</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            No students linked to this parent account yet.
          </CardContent>
        </Card>
      ) : (
        kids.map((kid) => {
          const res = allResults.filter((r) => r.studentId === kid.id);
          const overall =
            res.length > 0
              ? res.reduce((acc, r) => acc + r.score, 0) / res.length
              : 0;
          const perSubject = aggregateResults(res);
          return (
            <Card key={kid.id}>
              <CardHeader>
                <CardTitle className="text-base">
                  {kid.name} {kid.surname} • {kid.class?.name} • Grade{" "}
                  {kid.grade?.level ?? "-"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-sm text-muted-foreground">
                  Overall: {overall.toFixed(1)}% ({letterGrade(overall)}) •{" "}
                  {res.length} result{res.length === 1 ? "" : "s"}
                </div>
                {perSubject.slice(0, 6).map((s) => (
                  <div
                    key={s.subject}
                    className="flex items-center justify-between rounded-md border border-gray-200 p-3"
                  >
                    <div className="font-medium">{s.subject}</div>
                    <div className="text-sm text-muted-foreground">
                      {s.avg.toFixed(1)}% ({letterGrade(s.avg)})
                    </div>
                  </div>
                ))}
                {perSubject.length === 0 && (
                  <div className="text-sm text-muted-foreground">
                    No marked results yet.
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}

