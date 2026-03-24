export const dynamic = 'force-dynamic';
// app/api/teachers/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { parents } from "@/lib/schema";
import { asc } from "drizzle-orm";


export async function GET() {
  try {
    const parentList = await db.query.parents.findMany({
      columns: { id: true, name: true },
      orderBy: asc(parents.name),
    });
    
    return NextResponse.json(parentList);
  } catch (error) {
    console.error('Failed to fetch parents:', error);
    return NextResponse.json(
      { error: 'Failed to fetch parents' },
      { status: 500 }
    );
  }
}
