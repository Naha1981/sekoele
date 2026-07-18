import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as dbSchema from "./schema";

export const schema = dbSchema;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. Add it to .env.local (see .env.example)."
  );
}

// `prepare: false` is required for connection poolers like Neon's pgbouncer
// and Supabase's transaction pooler.
const client = postgres(process.env.DATABASE_URL, { prepare: false });

export const db = drizzle(client, { schema: dbSchema });
