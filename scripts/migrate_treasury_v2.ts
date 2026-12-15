import "dotenv/config";
import { db } from "../src/db";
import { sql } from "drizzle-orm";

async function main() {
  console.log("Updating treasury schema (receiptUrl + treasury_request)...");

  try {
    await db.run(sql`ALTER TABLE treasury_transaction ADD COLUMN receiptUrl TEXT;`);
    console.log("Added receiptUrl column to treasury_transaction.");
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("duplicate column")) {
      console.log("receiptUrl column already exists on treasury_transaction.");
    } else {
      console.log("Note on receiptUrl column:", msg);
    }
  }

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS treasury_request (
      id TEXT PRIMARY KEY NOT NULL,
      ministryId TEXT NOT NULL REFERENCES ministry(id) ON DELETE CASCADE,
      campusId TEXT REFERENCES campus(id) ON DELETE SET NULL,
      requestedByUserId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
      requestedByName TEXT NOT NULL,
      requestType TEXT NOT NULL DEFAULT 'presupuesto',
      category TEXT NOT NULL DEFAULT 'operativo',
      amount REAL NOT NULL,
      description TEXT NOT NULL,
      receiptUrl TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      reviewNotes TEXT,
      reviewedByUserId TEXT REFERENCES user(id) ON DELETE SET NULL,
      reviewedAt INTEGER,
      transactionId TEXT,
      createdAt INTEGER DEFAULT (strftime('%s', 'now') * 1000)
    );
  `);

  console.log("treasury_request table verified and created successfully!");
}

main().catch(console.error);
