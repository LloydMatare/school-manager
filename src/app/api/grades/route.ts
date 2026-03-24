export const dynamic = 'force-dynamic';
// app/api/grades/route.ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { classes, grades, students } from "@/lib/schema";
import { asc, eq, sql } from "drizzle-orm";


export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const gradeId = searchParams.get("gradeId");

    if (gradeId) {
      const grade = await db.query.grades.findFirst({
        where: eq(grades.id, gradeId),
        with: {
          classes: true,
          students: true,
        },
      });
      return NextResponse.json(grade);
    }

    const gradeRows = await db
      .select({
        id: grades.id,
        level: grades.level,
        description: grades.description,
        createdAt: grades.createdAt,
        updatedAt: grades.updatedAt,
        studentCount: sql<number>`count(distinct ${students.id})`.mapWith(Number),
        classCount: sql<number>`count(distinct ${classes.id})`.mapWith(Number),
      })
      .from(grades)
      .leftJoin(students, eq(students.gradeId, grades.id))
      .leftJoin(classes, eq(classes.gradeId, grades.id))
      .groupBy(grades.id)
      .orderBy(asc(grades.level));

    const gradesWithCount = gradeRows.map((row) => ({
      id: row.id,
      level: row.level,
      description: row.description,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      _count: {
        students: row.studentCount,
        classes: row.classCount,
      },
    }));

    return NextResponse.json(gradesWithCount);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch grades" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { level, description } = body;

    const [grade] = await db
      .insert(grades)
      .values({
        level: parseInt(level),
        description,
      })
      .returning();

    return NextResponse.json(grade);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to create grade" },
      { status: 500 }
    );
  }
}
