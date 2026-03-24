export const dynamic = 'force-dynamic';
// app/api/students/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { students } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { auth, clerkClient } from '@clerk/nextjs/server';


export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { sessionClaims } = auth();
    const role = (sessionClaims?.publicMetadata as { role?: string })?.role;

    if (role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;

    // Find the student first (to grab Clerk ID)
    const student = await db.query.students.findFirst({
      where: eq(students.id, id),
    });

    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    // Delete the student in DB
    await db.delete(students).where(eq(students.id, id));

    // Delete Clerk user if linked
    if (student.clerkId) {
      await clerkClient.users.deleteUser(student.clerkId);
    }

    return NextResponse.json({
      message: 'Student and Clerk user deleted successfully',
    });
  } catch (error) {
    console.error('Delete Student error:', error);
    return NextResponse.json(
      { error: 'Failed to delete student' },
      { status: 500 }
    );
  }
}
