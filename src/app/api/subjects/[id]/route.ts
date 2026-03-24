export const dynamic = 'force-dynamic';
// app/api/teachers/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { subjects } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { auth } from '@clerk/nextjs/server';


export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId, sessionClaims } = auth();
    const role = (sessionClaims?.publicMetadata as { role?: string })?.role;

    if (role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;

    // Delete the teacher
    await db.delete(subjects).where(eq(subjects.id, id));

    return NextResponse.json({ message: 'Subject deleted successfully' });
  } catch (error) {
    console.error('Delete subject error:', error);
    return NextResponse.json(
      { error: 'Failed to delete subject' },
      { status: 500 }
    );
  }
}
