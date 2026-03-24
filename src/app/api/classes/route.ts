export const dynamic = 'force-dynamic';

// app/api/teachers/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { subjects } from "@/lib/schema";
import { asc } from "drizzle-orm";


export async function GET() {
  try {
    const subjectsList = await db.query.subjects.findMany({
      columns: { id: true, name: true },
      orderBy: asc(subjects.name),
    });
    
    return NextResponse.json(subjectsList);
  } catch (error) {
    console.error('Failed to fetch subjects:', error);
    return NextResponse.json(
      { error: 'Failed to fetch subjects' },
      { status: 500 }
    );
  }
}
