export const dynamic = "force-dynamic";

import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import {
  events,
  parents,
  students,
  teachers,
  type Class,
  type Event,
} from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { asc, eq } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

type EventList = Event & {
  class?: Class | null;
};

const EventListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId } = auth();
  const role = await getCurrentUserRole();
  const currentUserId = userId;

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  const teacher =
    role === "teacher" && currentUserId
      ? await db.query.teachers.findFirst({
          where: eq(teachers.clerkId, currentUserId),
        })
      : null;
  const student =
    role === "student" && currentUserId
      ? await db.query.students.findFirst({
          where: eq(students.clerkId, currentUserId),
        })
      : null;
  const parent =
    role === "parent" && currentUserId
      ? await db.query.parents.findFirst({
          where: eq(parents.clerkId, currentUserId),
        })
      : null;
  const parentChildren =
    role === "parent" && parent
      ? await db.query.students.findMany({
          where: eq(students.parentId, parent.id),
          columns: { classId: true },
        })
      : [];
  const parentClassIds = Array.from(
    new Set(parentChildren.map((c) => c.classId).filter(Boolean) as string[])
  );

  const dataAll = await db.query.events.findMany({
    with: { class: true },
    orderBy: asc(events.startTime),
  });

  const filtered = dataAll.filter((event) => {
    if (queryParams.classId && event.classId !== queryParams.classId) {
      return false;
    }
    if (queryParams.search) {
      const search = queryParams.search.toLowerCase();
      const matchesTitle = event.title.toLowerCase().includes(search);
      const matchesDesc = event.description?.toLowerCase().includes(search);
      if (!matchesTitle && !matchesDesc) return false;
    }
    if (role === "teacher" && teacher) {
      if (event.classId === null) return true;
      return event.class?.supervisorId === teacher.id;
    }
    if (role === "student" && student) {
      return event.classId === null || event.classId === student.classId;
    }
    if (role === "parent" && parent) {
      return (
        event.classId === null ||
        (parentClassIds.length > 0 ? parentClassIds.includes(event.classId!) : false)
      );
    }
    return true;
  });

  const count = filtered.length;
  const data = filtered.slice(ITEM_PER_PAGE * (p - 1), ITEM_PER_PAGE * p);

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between">
        <h1 className="hidden md:block text-lg font-semibold">Events</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto mb-8">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {(role === "admin" || role === "teacher") && (
              <FormContainer table="event" type="create" />
            )}
          </div>
        </div>
      </div>
      {/* LIST */}
      <DataTable
        columns={columns}
        data={data}
        searchKey="title"
        searchPlaceholder="Search event..."
      />
      {/* PAGINATION */}
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default EventListPage;
