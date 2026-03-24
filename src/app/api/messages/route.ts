export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { messages } from "@/lib/schema";
import { desc } from "drizzle-orm";


export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") || "5", 10);

    const messageList = await db.query.messages.findMany({
      columns: {
        id: true,
        title: true,
        content: true,
        senderId: true,
        receiverId: true,
        isRead: true,
        createdAt: true,
      },
      orderBy: desc(messages.createdAt),
      limit: isNaN(limit) ? 5 : limit,
    });

    return NextResponse.json(messageList);
  } catch (error) {
    console.error("Failed to fetch messages:", error);
    return NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
  }
}
