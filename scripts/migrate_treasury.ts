import "dotenv/config";
import { db } from "../src/db";
import { sql } from "drizzle-orm";

async function main() {
  console.log("Creating treasury tables if they do not exist...");

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS treasury_transaction (
      id TEXT PRIMARY KEY NOT NULL,
      campusId TEXT REFERENCES campus(id) ON DELETE SET NULL,
      ministryId TEXT REFERENCES ministry(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      date INTEGER NOT NULL,
      paymentMethod TEXT NOT NULL DEFAULT 'efectivo',
      description TEXT NOT NULL,
      responsible TEXT,
      receiptNumber TEXT,
      isDistributed INTEGER NOT NULL DEFAULT 0,
      parentTransactionId TEXT,
      createdByUserId TEXT REFERENCES user(id) ON DELETE SET NULL,
      createdAt INTEGER DEFAULT (strftime('%s', 'now') * 1000)
    );
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS treasury_percentage_rule (
      id TEXT PRIMARY KEY NOT NULL,
      campusId TEXT REFERENCES campus(id) ON DELETE SET NULL,
      ministryId TEXT REFERENCES ministry(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      percentage REAL NOT NULL,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt INTEGER DEFAULT (strftime('%s', 'now') * 1000)
    );
  `);

  console.log("Treasury tables verified and created successfully!");
}

main().catch(console.error);
