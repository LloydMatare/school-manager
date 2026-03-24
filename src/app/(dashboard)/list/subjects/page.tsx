export const dynamic = "force-dynamic";

// app/list/subjects/page.tsx
import Pagination from "@/components/Pagination";
import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { subjects } from "@/lib/schema";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import FormContainerServer from "@/components/FormContainerServer";
import { DataTable } from "@/components/DataTable";
import { columns, SubjectWithRelations } from "./columns";
import FilterSort from "@/components/FilterSort";
import { and, ilike, sql } from "drizzle-orm";

const SubjectListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { sessionClaims } = auth();
  const role = (sessionClaims?.publicMetadata as { role?: string })?.role;

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  // URL PARAMS CONDITION
  const conditions: Array<ReturnType<typeof and>> = [];

  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined) {
        switch (key) {
          case "search":
            conditions.push(ilike(subjects.name, `%${value}%`));
            break;
          default:
            break;
        }
      }
    }
  }

  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const data = await db.query.subjects.findMany({
    where: whereClause,
    with: {
      teachers: {
        with: {
          teacher: true,
        },
      },
    },
    limit: ITEM_PER_PAGE,
    offset: ITEM_PER_PAGE * (p - 1),
  });

  const countQuery = db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(subjects);
  const [countRow] = whereClause
    ? await countQuery.where(whereClause)
    : await countQuery;
  const count = countRow?.count ?? 0;

  return (
    <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
      {/* TOP */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="hidden md:block text-lg font-semibold">All Subjects</h1>
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <TableSearch />
          <div className="flex items-center gap-4 self-end">
            <FilterSort />
            {role === "admin" && (
              <FormContainerServer table="subject" type="create" />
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

export default SubjectListPage;
