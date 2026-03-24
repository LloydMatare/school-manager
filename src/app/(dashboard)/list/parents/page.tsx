export const dynamic = "force-dynamic";

import TableSearch from "@/components/TableSearch";
import { db } from "@/lib/db";
import { ITEM_PER_PAGE } from "@/lib/settings";
import { parents, type Parent, type Student } from "@/lib/schema";
import { auth } from "@clerk/nextjs/server";
import { DataTable } from "@/components/DataTable";
import { columns } from "./columns";
import FormContainerServer from "@/components/FormContainerServer";
import FilterSort from "@/components/FilterSort";
import { and, eq, ilike, sql } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

type ParentList = Parent & { students: Student[] };

const ParentListPage = async ({
  searchParams,
}: {
  searchParams: { [key: string]: string | undefined };
}) => {
  const { userId } = auth();
  const role = await getCurrentUserRole();

  const { page, ...queryParams } = searchParams;
  const p = page ? parseInt(page) : 1;

  const conditions: Array<ReturnType<typeof and>> = [];

  if (role === "parent") {
    if (!userId) {
      conditions.push(sql`false`);
    } else {
      conditions.push(eq(parents.clerkId, userId));
    }
  }

  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined) {
        switch (key) {
          case "search":
            conditions.push(ilike(parents.name, `%${value}%`));
            break;
          default:
            break;
        }
      }
    }
  }

  try {
    const whereClause =
      conditions.length > 0 ? and(...conditions) : undefined;

    const data = await db.query.parents.findMany({
      where: whereClause,
      with: { students: true },
      limit: ITEM_PER_PAGE,
      offset: ITEM_PER_PAGE * (p - 1),
    });

    const countQuery = db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(parents);
    const [countRow] = whereClause
      ? await countQuery.where(whereClause)
      : await countQuery;
    const count = countRow?.count ?? 0;

    return (
      <div className="bg-white p-4 rounded-md flex-1 m-4 mt-0">
        {/* TOP */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="hidden md:block text-lg font-semibold">All Parents</h1>
          <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
            <TableSearch />
            <div className="flex items-center gap-4 self-end">
              <FilterSort />
              {role === "admin" && (
                <FormContainerServer table="parent" type="create" />
              )}
            </div>
          </div>
        </div>
        {/* LIST */}
        <DataTable
          columns={columns}
          data={data}
          searchKey="name"
          searchPlaceholder="Search parent..."
        />
        {/* PAGINATION */}
        {/* <Pagination page={p} count={count} /> */}
      </div>
    );
  } catch (error) {
    console.error("Error fetching data:", error);
    return <div>Error loading data.</div>; // Or a more user-friendly error message
  }
};

export default ParentListPage;
