// app/api/messages/available-receivers/route.ts
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { students, teachers, users } from "@/lib/schema";
import { asc, eq } from "drizzle-orm";
import { auth } from "@clerk/nextjs/server";
export async function GET() {
  try {
    const { userId } = auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [teacherRows, studentRows, adminRows] = await Promise.all([
      db.query.teachers.findMany({
        columns: { id: true, clerkId: true, name: true, surname: true },
        orderBy: asc(teachers.name),
      }),
      db.query.students.findMany({
        columns: { id: true, clerkId: true, name: true, surname: true },
        orderBy: asc(students.name),
      }),
      db.query.users.findMany({
        where: eq(users.role, "ADMIN"),
        columns: { id: true, clerkId: true, name: true, surname: true },
        orderBy: asc(users.name),
      }),
    ]);

    return NextResponse.json({
      teachers: teacherRows.filter((t) => t.clerkId),
      students: studentRows.filter((s) => s.clerkId),
      admins: adminRows.filter((a) => a.clerkId),
    });

  } catch (error) {
    console.error('Error fetching available receivers:', error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
