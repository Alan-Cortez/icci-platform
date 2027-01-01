import type { Metadata } from "next";
import { db } from "@/db";
import { devotionals } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { DevocionalesClient } from "./DevocionalesClient";

export const metadata: Metadata = { title: "Devocionales | ICCI" };
export const revalidate = 0;

function getTodayMexicoYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Monterrey",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getUtcYmd(d: Date | number): string {
  const dt = new Date(d);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default async function DevocionalesPage() {
  const allDevotionals = await db
    .select()
    .from(devotionals)
    .where(eq(devotionals.isPublished, true))
    .orderBy(desc(devotionals.date));

  const todayYmd = getTodayMexicoYmd();

  // For Ayuno de Daniel (type === "challenge"), show only today's and past days (hide future days)
  const visibleDevotionals = allDevotionals.filter((d) => {
    if (d.type === "challenge") {
      return getUtcYmd(d.date) <= todayYmd;
    }
    return true;
  });

  return <DevocionalesClient initialDevotionals={visibleDevotionals} />;
}
