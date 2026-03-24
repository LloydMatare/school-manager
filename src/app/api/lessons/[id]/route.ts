export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lessons, teachers } from "@/lib/schema";
import { and, eq } from "drizzle-orm";
import { auth } from "@clerk/nextjs/server";
import { getCurrentUserRole } from "@/lib/auth";



export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = auth();
    const role = await getCurrentUserRole();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (role !== "admin" && role !== "teacher") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = params;

    if (role === "teacher") {
      const teacher = await db.query.teachers.findFirst({
        where: eq(teachers.clerkId, userId),
        columns: { id: true },
      });
      if (!teacher) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      await db
        .delete(lessons)
        .where(and(eq(lessons.id, id), eq(lessons.teacherId, teacher.id)));
      return NextResponse.json({ ok: true });
    }

    await db.delete(lessons).where(eq(lessons.id, id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to delete lesson:", error);
    return NextResponse.json({ error: "Failed to delete lesson" }, { status: 500 });
  }
}
