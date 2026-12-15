"use server";

import { db } from "@/db";
import { sermons, campuses } from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getCurrentAdminUser } from "@/lib/admin-auth";
import { canManagePreachingsUser } from "@/lib/roles";

function slugify(text: string) {
  return (
    text
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^\w-]+/g, "")
      .replace(/--+/g, "-") +
    "-" +
    Date.now().toString(36).slice(-4)
  );
}

export async function getPublishedSermons() {
  const [items, allCampuses] = await Promise.all([
    db
      .select()
      .from(sermons)
      .where(eq(sermons.isPublished, true))
      .orderBy(desc(sermons.date)),
    db.select({ id: campuses.id, name: campuses.name }).from(campuses).orderBy(asc(campuses.name)),
  ]);

  const campusMap = new Map(allCampuses.map((c) => [c.id, c.name]));

  return {
    sermons: items.map((s) => ({
      ...s,
      campusName: s.campusId ? campusMap.get(s.campusId) || "Campus" : "General",
    })),
    campuses: allCampuses,
  };
}

export async function createSermonEntry(data: {
  title: string;
  speaker: string;
  series?: string | null;
  campusId?: string | null;
  youtubeUrl?: string | null;
  description?: string | null;
  date: string | number | Date;
  featured?: boolean;
  isPublished?: boolean;
}) {
  const user = await getCurrentAdminUser();
  if (!user || !canManagePreachingsUser(user)) {
    return { success: false, error: "No tienes permisos para publicar prédicas." };
  }

  if (!data.title?.trim() || !data.speaker?.trim()) {
    return { success: false, error: "El título y el predicador son obligatorios." };
  }

  try {
    const [created] = await db
      .insert(sermons)
      .values({
        title: data.title.trim(),
        slug: slugify(data.title),
        speaker: data.speaker.trim(),
        series: data.series?.trim() || null,
        campusId: data.campusId && data.campusId !== "none" ? data.campusId : null,
        youtubeUrl: data.youtubeUrl?.trim() || null,
        description: data.description?.trim() || null,
        date: new Date(data.date || Date.now()),
        featured: Boolean(data.featured),
        isPublished: data.isPublished !== undefined ? Boolean(data.isPublished) : true,
      })
      .returning();

    revalidatePath("/predicas");
    revalidatePath("/admin/predicas");
    return { success: true, sermon: created };
  } catch (err) {
    console.error("Error creating sermon:", err);
    return { success: false, error: "Error al guardar la prédica." };
  }
}

export async function updateSermonEntry(
  id: string,
  data: {
    title?: string;
    speaker?: string;
    series?: string | null;
    campusId?: string | null;
    youtubeUrl?: string | null;
    description?: string | null;
    date?: string | number | Date;
    featured?: boolean;
    isPublished?: boolean;
  }
) {
  const user = await getCurrentAdminUser();
  if (!user || !canManagePreachingsUser(user)) {
    return { success: false, error: "No tienes permisos para editar prédicas." };
  }

  try {
    await db
      .update(sermons)
      .set({
        ...(data.title !== undefined ? { title: data.title.trim() } : {}),
        ...(data.speaker !== undefined ? { speaker: data.speaker.trim() } : {}),
        ...(data.series !== undefined ? { series: data.series?.trim() || null } : {}),
        ...(data.campusId !== undefined
          ? { campusId: data.campusId && data.campusId !== "none" ? data.campusId : null }
          : {}),
        ...(data.youtubeUrl !== undefined ? { youtubeUrl: data.youtubeUrl?.trim() || null } : {}),
        ...(data.description !== undefined ? { description: data.description?.trim() || null } : {}),
        ...(data.date !== undefined ? { date: new Date(data.date) } : {}),
        ...(data.featured !== undefined ? { featured: Boolean(data.featured) } : {}),
        ...(data.isPublished !== undefined ? { isPublished: Boolean(data.isPublished) } : {}),
      })
      .where(eq(sermons.id, id));

    revalidatePath("/predicas");
    revalidatePath("/admin/predicas");
    return { success: true };
  } catch (err) {
    console.error("Error updating sermon:", err);
    return { success: false, error: "Error al actualizar la prédica." };
  }
}

export async function deleteSermonEntry(id: string) {
  const user = await getCurrentAdminUser();
  if (!user || !canManagePreachingsUser(user)) {
    return { success: false, error: "No tienes permisos para eliminar prédicas." };
  }

  try {
    await db.delete(sermons).where(eq(sermons.id, id));
    revalidatePath("/predicas");
    revalidatePath("/admin/predicas");
    return { success: true };
  } catch (err) {
    console.error("Error deleting sermon:", err);
    return { success: false, error: "Error al eliminar la prédica." };
  }
}
