import FormContainer from "@/components/FormContainer";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import {
  announcements,
  classes,
  parents,
  students,
  teachers,
  type Announcement,
  type Class,
} from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FilterSort from "@/components/FilterSort";
import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

type AnnouncementList = Announcement & {
  class?: Class;
};

const AnnouncementListPage = async ({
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
  if (queryParams.classId) {
    conditions.push(eq(announcements.classId, queryParams.classId));
  }

  if (queryParams.search) {
    const search = `%${queryParams.search}%`;
    conditions.push(
      or(
        ilike(announcements.title, search),
        ilike(announcements.description, search)
      )
    );
  }

  if (queryParams.priority) {
    conditions.push(eq(announcements.priority, queryParams.priority));
  }

  // ROLE CONDITIONS
  if (role === "teacher") {
    // Teachers can see announcements for classes they supervise AND school-wide announcements
    const teacher = await db.query.teachers.findFirst({
      where: eq(teachers.clerkId, currentUserId!),
    });
    const supervisedClasses = teacher
      ? await db
          .select({ id: classes.id })
          .from(classes)
          .where(eq(classes.supervisorId, teacher.id))
      : [];
    const classIds = supervisedClasses.map((row) => row.id);
    conditions.push(
      or(
        classIds.length > 0
          ? inArray(announcements.classId, classIds)
          : sql`false`,
        isNull(announcements.classId)
      )
    );
  } else if (role === "student") {
    const student = await db.query.students.findFirst({
      where: eq(students.clerkId, currentUserId!),
    });
    if (student) {
      conditions.push(
        or(
          eq(announcements.classId, student.classId),
          isNull(announcements.classId)
        )
      );
    } else {
      // If student not found, show only school-wide announcements
      conditions.push(isNull(announcements.classId));
    }
  } else if (role === "parent") {
    const parent = await db.query.parents.findFirst({
      where: eq(parents.clerkId, currentUserId!),
    });
    const student = parent
      ? await db.query.students.findFirst({
          where: eq(students.parentId, parent.id),
        })
      : null;
    if (student) {
      conditions.push(
        or(
          eq(announcements.classId, student.classId),
          isNull(announcements.classId)
        )
      );
    } else {
      // If student not found, show only school-wide announcements
      conditions.push(isNull(announcements.classId));
    }
  }

  // Combine all conditions with AND
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  try {
    const data = await db.query.announcements.findMany({
      where: whereClause,
      with: {
        class: true,
      },
      limit: ITEM_PER_PAGE,
      offset: ITEM_PER_PAGE * (p - 1),
      orderBy: desc(announcements.date),
    });
    const [countRow] = await db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(announcements)
      .where(whereClause);
    const count = countRow?.count ?? 0;

    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        {/* TOP */}
        <div className="flex items-center justify-between">
          <h1 className="hidden md:block text-lg font-semibold">
            Announcements
          </h1>
          <div className="flex flex-col md:flex-row items-center mb-8 gap-4 w-full md:w-auto">
            <TableSearch />
            <div className="flex items-center gap-4 self-end">
              <FilterSort />
              {(role === "admin" || role === "teacher") && (
                <FormContainer table="announcement" type="create" />
              )}
            </div>
          </div>
        </div>
        {/* LIST */}
        <DataTable
          columns={columns}
          data={data}
          searchKey="title"
          searchPlaceholder="Search announcements..."
        />
      </div>
    );
  } catch (error) {
    console.error("Error fetching announcements:", error);
    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Announcements</h1>
        </div>
        <div className="mt-4 p-8 text-center">
          <p className="text-gray-500">
            Unable to load announcements at this time.
          </p>
          <p className="text-sm text-gray-400 mt-2">
            Please try refreshing the page.
          </p>
        </div>
      </div>
    );
  }
};

export default AnnouncementListPage;
