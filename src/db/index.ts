import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getEnv } from "@/lib/env";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };

// Reuse the pool across Next.js hot reloads in dev.
// keepAlive + a short idle timeout prevent stale-socket ECONNRESET errors
// when Postgres runs behind the Docker Desktop proxy on Windows.
const pool =
  globalForDb.pool ??
  new Pool({
    connectionString: getEnv().DATABASE_URL,
    keepAlive: true,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

// An idle client erroring out must not crash the process.
pool.on("error", (error) => {
  console.error("Unexpected error on idle Postgres client", error);
});
if (process.env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
}

export const db = drizzle(pool, { schema });
