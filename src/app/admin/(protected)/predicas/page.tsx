import { db } from "@/db";
import { sermons, campuses } from "@/db/schema";
import { desc, asc } from "drizzle-orm";
import { requireRole } from "@/lib/admin-auth";
import { canManagePreachingsUser } from "@/lib/roles";
import { AdminPredicasClient } from "./AdminPredicasClient";

export const metadata = {
  title: "Biblioteca de Prédicas | ICCI Admin",
};

export default async function AdminPredicasPage() {
  const user = await requireRole(
    ["superadmin", "admin", "pastor_general", "pastor_campus", "pastor"],
    "/admin"
  );

  const canManage = canManagePreachingsUser(user);

  const [items, campusesList] = await Promise.all([
    db.select().from(sermons).orderBy(desc(sermons.date)),
    db.select({ id: campuses.id, name: campuses.name }).from(campuses).orderBy(asc(campuses.name)),
  ]);

  return (
    <AdminPredicasClient
      initialSermons={items}
      campusesList={campusesList}
      canManage={canManage}
      defaultCampusId={user.campusId || ""}
    />
  );
}
