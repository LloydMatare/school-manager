//@ts-nocheck
export const dynamic = "force-dynamic";

import FormContainer from "@/components/FormContainer";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { messages, type Message } from "@/lib/schema";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

type MessageList = Message;

const MessageListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId, sessionClaims } = auth();
  const role = (sessionClaims?.publicMetadata as { role?: string })?.role;
  const currentUserId = userId;

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  // Build query conditions
  const conditions: Array<ReturnType<typeof and>> = [];

  // URL PARAMS CONDITION
  if (queryParams.search) {
    const search = `%${queryParams.search}%`;
    conditions.push(
      or(ilike(messages.title, search), ilike(messages.content, search))
    );
  }

  if (queryParams.senderId) {
    conditions.push(eq(messages.senderId, queryParams.senderId));
  }

  if (queryParams.receiverId) {
    conditions.push(eq(messages.receiverId, queryParams.receiverId));
  }

  if (queryParams.senderType) {
    conditions.push(eq(messages.senderType, queryParams.senderType));
  }

  if (queryParams.receiverType) {
    conditions.push(eq(messages.receiverType, queryParams.receiverType));
  }

  // ROLE CONDITIONS - Users can only see messages they sent or received
  if (role !== "admin") {
    conditions.push(
      or(
        eq(messages.senderId, currentUserId!),
        eq(messages.receiverId, currentUserId!)
      )
    );
  }

  // Combine all conditions with AND
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const data = await db.query.messages.findMany({
    where: whereClause,
    limit: ITEM_PER_PAGE,
    offset: ITEM_PER_PAGE * (p - 1),
    orderBy: desc(messages.createdAt),
  });

  const countQuery = db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(messages);
  const [countRow] = whereClause
    ? await countQuery.where(whereClause)
    : await countQuery;
  const count = countRow?.count ?? 0;

  // Mark messages as read when viewed (for receiver)
  if (data.length > 0) {
    const unreadMessages = data.filter(
      (msg) => !msg.isRead && msg.receiverId === currentUserId
    );

    if (unreadMessages.length > 0) {
      await db
        .update(messages)
        .set({ isRead: true })
        .where(
          and(
            inArray(
              messages.id,
              unreadMessages.map((msg) => msg.id)
            ),
            eq(messages.receiverId, currentUserId!)
          )
        );
    }
  }

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between">
        <h1 className="hidden md:block text-lg font-semibold">Messages</h1>
        <div className="flex flex-col md:flex-row items-center mb-8 gap-4 w-full md:w-auto">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {(role === "admin" || role === "teacher") && (
              <FormContainer table="message" type="create" />
            )}
          </div>
        </div>
      </div>
      {/* LIST */}
      <DataTable
        columns={columns}
        data={data}
        searchKey="title"
        searchPlaceholder="Search messages..."
      />
      {/* PAGINATION */}
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default MessageListPage;
