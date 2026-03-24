export const dynamic = "force-dynamic";

import FormContainer from "@/components/FormContainer";
import Pagination from "@/components/Pagination";
import Table from "@/components/Table";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { classes, lessons, teachers, type Class, type Teacher } from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import FormContainerServer from "@/components/FormContainerServer";
import { columns } from "./columns";
import { and, asc, eq, ilike, inArray, or, sql } from "drizzle-orm";

type ClassList = Class & { supervisor: Teacher };

const ClassListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId, sessionClaims } = auth();
  const role = (sessionClaims?.publicMetadata as { role?: string })?.role;

  const renderRow = (item: ClassList) => (
    <tr
      key={item.id}
      className="border-b border-gray-200 even:bg-slate-50 text-sm hover:bg-lamaYellowLight"
    >
      <td className="flex items-center gap-4 p-4">{item.name}</td>
      <td className="hidden md:table-cell">{item.capacity}</td>
      <td className="hidden md:table-cell">{item.name[0]}</td>
      <td className="hidden md:table-cell">
        {item.supervisor.name + " " + item.supervisor.surname}
      </td>
      <td>
        <div className="flex items-center gap-2">
          {role === "admin" && (
            <>
              <FormContainer table="class" type="update" data={item} />
              <FormContainer table="class" type="delete" id={item.id} />
            </>
          )}
        </div>
      </td>
    </tr>
  );

  const { page, ...queryParams } = searchParams;

  const p = page ? parseInt(page) : 1;

  const conditions: Array<ReturnType<typeof and>> = [];

  if (role === "teacher") {
    const teacher = await db.query.teachers.findFirst({
      where: eq(teachers.clerkId, userId!),
    });
    if (!teacher) {
      conditions.push(sql`false`);
    } else {
      const lessonClassRows = await db
        .select({ classId: lessons.classId })
        .from(lessons)
        .where(eq(lessons.teacherId, teacher.id));
      const classIds = Array.from(
        new Set(
          lessonClassRows
            .map((r) => r.classId)
            .filter(Boolean) as string[]
        )
      );
      conditions.push(
        classIds.length > 0
          ? or(eq(classes.supervisorId, teacher.id), inArray(classes.id, classIds))
          : eq(classes.supervisorId, teacher.id)
      );
    }
  }

  if (queryParams.supervisorId) {
    conditions.push(eq(classes.supervisorId, queryParams.supervisorId));
  }

  if (queryParams.search) {
    conditions.push(ilike(classes.name, `%${queryParams.search}%`));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const dataAll = await db.query.classes.findMany({
    where: whereClause,
    with: { supervisor: true },
    orderBy: asc(classes.name),
  });

  const count = dataAll.length;
  const data = dataAll.slice(ITEM_PER_PAGE * (p - 1), ITEM_PER_PAGE * p);

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between">
        <h1 className="hidden md:block text-lg font-semibold">All Classes</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <button className="w-8 h-8 flex items-center justify-center rounded-full bg-lamaYellow">
              <Image src="/filter.png" alt="" width={14} height={14} />
            </button>
            <button className="w-8 h-8 flex items-center justify-center rounded-full bg-lamaYellow">
              <Image src="/sort.png" alt="" width={14} height={14} />
            </button>
            {role === "admin" && (
              <FormContainerServer table="class" type="create" />
            )}
          </div>
        </div>
      </div>
      {/* DataTable */}
      <DataTable
        columns={columns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search subject..."
      />

      {/* PAGINATION */}
      {/* <Pagination page={p} count={count} /> */}
    </div>
  );
};

export default ClassListPage;
