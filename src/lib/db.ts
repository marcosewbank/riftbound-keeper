import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

const globalForDb = globalThis as unknown as { riftboundPool?: Pool };

function isLocalDatabase(connectionString: string): boolean {
  return /@(localhost|127\.0\.0\.1)(?::|\/|\?|$)/.test(connectionString);
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }
  if (!globalForDb.riftboundPool) {
    const pool = new Pool({
      connectionString,
      max: 1,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
      // Neon closes the socket when Node verifies TLS differently from a local Mac.
      ssl: isLocalDatabase(connectionString) ? undefined : { rejectUnauthorized: false },
    });
    pool.on("error", () => {
      globalForDb.riftboundPool = undefined;
    });
    globalForDb.riftboundPool = pool;
  }
  return globalForDb.riftboundPool;
}

export async function query<T extends QueryResultRow>(text: string, values: unknown[] = []): Promise<QueryResult<T>> {
  return getPool().query<T>(text, values);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function databaseMessage(error: unknown): string {
  if (error instanceof Error && error.message === "DATABASE_URL is not set.") {
    return error.message;
  }
  const code =
    typeof error === "object" && error && "code" in error && typeof error.code === "string" ? error.code : "";
  if (code === "42P01") return "The database tables are missing. Run npm run db:migrate.";
  if (code === "23505") return "An account with that email already exists.";
  if (
    code === "28P01" ||
    code === "3D000" ||
    code === "ENOTFOUND" ||
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    (error instanceof Error && /connection closed|connection terminated/i.test(error.message))
  ) {
    return "Could not connect to the database. Check DATABASE_URL.";
  }
  console.error(error);
  return "The database request failed.";
}
