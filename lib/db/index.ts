import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

const globalForDb = globalThis as unknown as {
  pgClient: ReturnType<typeof postgres> | undefined;
};

if (!connectionString) {
  console.warn("WARNING: DATABASE_URL is not set. Database operations will fail.");
}

const client = connectionString
  ? (globalForDb.pgClient ??
      postgres(connectionString, {
        ssl: "require",
        prepare: false, // Required for PGBouncer/Transaction mode in serverless
        connect_timeout: 10,
        idle_timeout: 20,
        max: 3, // Allows parallel dashboard queries without exhausting connections
      }))
  : null;

if (client && process.env.NODE_ENV !== "production") {
  globalForDb.pgClient = client;
}

export const db = client
  ? drizzle(client, { schema })
  : new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
      get(_, prop) {
        const errorMsg = `Database connection failed: DATABASE_URL is missing or invalid. Attempted to access: ${String(prop)}`;
        console.error(errorMsg);
        throw new Error(errorMsg);
      },
    });

export { schema };
export * from "./schema";
