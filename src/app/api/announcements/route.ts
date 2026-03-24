//@ts-nocheck
// app/api/announcements/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { announcements, users } from "@/lib/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit');
    
    const announcementsList = await db.query.announcements.findMany({
      with: {
        author: {
          columns: { name: true, surname: true },
        },
      },
      orderBy: desc(announcements.createdAt),
      limit: limit ? parseInt(limit) : undefined,
    });

    return NextResponse.json(announcementsList);
  } catch (error) {
    console.error('Failed to fetch announcements:', error);
    return NextResponse.json(
      { error: 'Failed to fetch announcements' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { title, content, classId } = body;

    const author = await db.query.users.findFirst({
      where: eq(users.clerkId, userId),
    });

    const [announcement] = await db
      .insert(announcements)
      .values({
        title,
        description: content || "",
        classId: classId || null,
        authorId: author?.id ?? null,
        date: new Date(),
      })
      .returning();

    return NextResponse.json(announcement);
  } catch (error) {
    console.error('Failed to create announcement:', error);
    return NextResponse.json(
      { error: 'Failed to create announcement' },
      { status: 500 }
    );
  }
}
