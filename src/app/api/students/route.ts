export const dynamic = 'force-dynamic';
// app/api/teachers/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { students } from "@/lib/schema";
import { asc } from "drizzle-orm";


export async function GET() {
  try {
    const studentList = await db.query.students.findMany({
      columns: { id: true, name: true },
      orderBy: asc(students.name),
    });
    
    return NextResponse.json(studentList);
  } catch (error) {
    console.error('Failed to fetch students:', error);
    return NextResponse.json(
      { error: 'Failed to fetch students' },
      { status: 500 }
    );
  }
}
