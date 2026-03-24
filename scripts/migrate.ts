import "dotenv/config";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/lib/schema.ts";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run migrations.");
}

const pool = new Pool({ connectionString });
const db = drizzle(pool, { schema });

async function run() {
  await migrate(db, { migrationsFolder: "drizzle" });
  await pool.end();
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
