export const dynamic = 'force-dynamic';
// app/api/teachers/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { teachers } from "@/lib/schema";
import { asc } from "drizzle-orm";


export async function GET() {
  try {
    const teacherList = await db.query.teachers.findMany({
      columns: { id: true, name: true, surname: true },
      orderBy: asc(teachers.name),
    });
    
    return NextResponse.json(teacherList);
  } catch (error) {
    console.error('Failed to fetch teachers:', error);
    return NextResponse.json(
      { error: 'Failed to fetch teachers' },
      { status: 500 }
    );
  }
}
