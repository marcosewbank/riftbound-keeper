import { readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to the environment, then run this again.");
  }
  const schema = await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  const local = /@(localhost|127\.0\.0\.1)(?::|\/|\?|$)/.test(connectionString);
  const pool = new Pool({
    connectionString,
    max: 1,
    ssl: local ? undefined : { rejectUnauthorized: false },
  });
  try {
    await pool.query(schema);
  } finally {
    await pool.end();
  }
  console.log("Database schema is ready.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
