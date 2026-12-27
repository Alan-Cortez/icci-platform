import type { Metadata } from "next";
import { db } from "@/db";
import { events, campuses } from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import { EventosClient } from "./EventosClient";

export const metadata: Metadata = {
  title: "Eventos y Cartelera | ICCI",
  description:
    "Conferencias, congresos, retiros y actividades especiales en todos los campus de Iglesias Comunidad de Cristo Internacional.",
};

export const revalidate = 60;

export default async function EventosPage() {
  const [allEvents, allCampuses] = await Promise.all([
    db
      .select()
      .from(events)
      .where(eq(events.isPublished, true))
      .orderBy(asc(events.startDate), desc(events.createdAt)),
    db
      .select({ id: campuses.id, name: campuses.name })
      .from(campuses)
      .orderBy(asc(campuses.name)),
  ]);

  return <EventosClient initialEvents={allEvents} campuses={allCampuses} />;
}
