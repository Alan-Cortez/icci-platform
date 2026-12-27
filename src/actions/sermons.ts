"use server";

import { db } from "@/db";
import { sermons, campuses, siteSettings } from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getCurrentAdminUser } from "@/lib/admin-auth";
import { canManagePreachingsUser, isFullAdminRole } from "@/lib/roles";
import { fetchRecentStreams } from "@/lib/youtube";
import { extractYouTubeId } from "@/lib/youtube-helpers";

const DEFAULT_SERIES = [
  "Transmisiones en Vivo",
  "Domingos",
  "Jueves de Adoración",
  "Serie de Fe",
  "Congresos y Especiales",
];

const DEFAULT_SPEAKERS = [
  "Pastor Óscar Sosa",
  "Pastora Paty Zarazúa",
  "Pastor de Campus",
  "ICCTV",
];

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
  const [dbSermons, allCampuses, ytStreams] = await Promise.all([
    db.select().from(sermons).orderBy(desc(sermons.date)),
    db.select({ id: campuses.id, name: campuses.name }).from(campuses).orderBy(asc(campuses.name)),
    fetchRecentStreams(),
  ]);

  const campusMap = new Map(allCampuses.map((c) => [c.id, c.name]));

  // Index DB sermons by YouTube videoId for fast matching
  const dbByVideoId = new Map<string, typeof dbSermons[number]>();
  for (const s of dbSermons) {
    const vid = extractYouTubeId(s.youtubeUrl);
    if (vid && !dbByVideoId.has(vid)) {
      dbByVideoId.set(vid, s);
    }
  }

  const result: Array<{
    id: string;
    campusId: string | null;
    campusName: string;
    title: string;
    slug: string;
    series: string | null;
    description: string | null;
    youtubeUrl: string | null;
    speaker: string;
    date: Date | number;
    image: string | null;
    featured: boolean;
  }> = [];

  const seenVideoIds = new Set<string>();

  // 1. Add all published DB sermons first (with real campus names)
  for (const s of dbSermons) {
    const vid = extractYouTubeId(s.youtubeUrl);
    if (vid) seenVideoIds.add(vid);
    if (!s.isPublished) continue;

    result.push({
      id: s.id,
      campusId: s.campusId,
      campusName: s.campusId ? campusMap.get(s.campusId) || "Campus" : "General",
      title: s.title,
      slug: s.slug,
      series: s.series,
      description: s.description,
      youtubeUrl: s.youtubeUrl,
      speaker: s.speaker,
      date: s.date,
      image: s.image,
      featured: s.featured,
    });
  }

  // 2. Append any recent YouTube streams from @icctv-101 that are not yet overridden in DB
  for (const stream of ytStreams) {
    if (seenVideoIds.has(stream.videoId)) continue;
    seenVideoIds.add(stream.videoId);
    result.push({
      id: `yt-${stream.videoId}`,
      campusId: null,
      campusName: "General",
      title: stream.title,
      slug: `yt-${stream.videoId}`,
      series: "Transmisiones en Vivo",
      description: stream.subtitle,
      youtubeUrl: stream.url,
      speaker: "ICCTV",
      date: new Date(),
      image: null,
      featured: false,
    });
  }

  return {
    sermons: result,
    campuses: allCampuses,
  };
}

export async function getYoutubeSermonsAdminData() {
  const [dbSermons, allCampuses, ytStreams, seriesSetting, speakersSetting] = await Promise.all([
    db.select().from(sermons).orderBy(desc(sermons.date)),
    db.select({ id: campuses.id, name: campuses.name }).from(campuses).orderBy(asc(campuses.name)),
    fetchRecentStreams(),
    db.query.siteSettings.findFirst({ where: eq(siteSettings.key, "sermon_series_list") }),
    db.query.siteSettings.findFirst({ where: eq(siteSettings.key, "sermon_speakers_list") }),
  ]);

  let seriesCatalog: string[] = DEFAULT_SERIES;
  if (seriesSetting?.value) {
    try {
      const parsed = JSON.parse(seriesSetting.value);
      if (Array.isArray(parsed) && parsed.length > 0) seriesCatalog = parsed;
    } catch {}
  }

  let speakersCatalog: string[] = DEFAULT_SPEAKERS;
  if (speakersSetting?.value) {
    try {
      const parsed = JSON.parse(speakersSetting.value);
      if (Array.isArray(parsed) && parsed.length > 0) speakersCatalog = parsed;
    } catch {}
  }

  const dbByVideoId = new Map<string, typeof dbSermons[number]>();
  for (const s of dbSermons) {
    const vid = extractYouTubeId(s.youtubeUrl);
    if (vid && !dbByVideoId.has(vid)) {
      dbByVideoId.set(vid, s);
    }
    if (s.series && !seriesCatalog.includes(s.series)) {
      seriesCatalog.push(s.series);
    }
    if (s.speaker && !speakersCatalog.includes(s.speaker)) {
      speakersCatalog.push(s.speaker);
    }
  }

  const mergedItems: Array<{
    dbId: string | null;
    videoId: string | null;
    title: string;
    originalYoutubeTitle: string | null;
    speaker: string;
    series: string;
    campusId: string;
    youtubeUrl: string;
    description: string;
    date: string;
    featured: boolean;
    isPublished: boolean;
    source: "youtube" | "custom";
  }> = [];

  const seenVideoIds = new Set<string>();

  for (const stream of ytStreams) {
    seenVideoIds.add(stream.videoId);
    const existing = dbByVideoId.get(stream.videoId);
    mergedItems.push({
      dbId: existing?.id || null,
      videoId: stream.videoId,
      title: existing?.title || stream.title,
      originalYoutubeTitle: stream.title,
      speaker: existing?.speaker || "ICCTV",
      series: existing?.series || "Transmisiones en Vivo",
      campusId: existing?.campusId || "",
      youtubeUrl: existing?.youtubeUrl || stream.url,
      description: existing?.description || stream.subtitle,
      date: existing?.date
        ? new Date(existing.date).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
      featured: existing?.featured ?? false,
      isPublished: existing?.isPublished ?? true,
      source: "youtube",
    });
  }

  for (const s of dbSermons) {
    const vid = extractYouTubeId(s.youtubeUrl);
    if (vid && seenVideoIds.has(vid)) continue;
    mergedItems.push({
      dbId: s.id,
      videoId: vid,
      title: s.title,
      originalYoutubeTitle: null,
      speaker: s.speaker,
      series: s.series || "",
      campusId: s.campusId || "",
      youtubeUrl: s.youtubeUrl || "",
      description: s.description || "",
      date: new Date(s.date).toISOString().split("T")[0],
      featured: s.featured,
      isPublished: s.isPublished,
      source: "custom",
    });
  }

  return {
    items: mergedItems,
    campuses: allCampuses,
    seriesCatalog,
    speakersCatalog,
  };
}

export async function upsertYoutubeSermon(data: {
  dbId?: string | null;
  title: string;
  speaker: string;
  series?: string | null;
  campusId?: string | null;
  youtubeUrl?: string | null;
  description?: string | null;
  date: string;
  featured?: boolean;
  isPublished?: boolean;
}) {
  const user = await getCurrentAdminUser();
  if (!user || (!isFullAdminRole(user.role) && !canManagePreachingsUser(user))) {
    return { success: false, error: "No tienes permisos para editar prédicas." };
  }

  if (!data.title?.trim() || !data.speaker?.trim()) {
    return { success: false, error: "El título y el predicador son obligatorios." };
  }

  try {
    if (data.dbId) {
      await db
        .update(sermons)
        .set({
          title: data.title.trim(),
          speaker: data.speaker.trim(),
          series: data.series?.trim() || null,
          campusId: data.campusId && data.campusId !== "none" ? data.campusId : null,
          youtubeUrl: data.youtubeUrl?.trim() || null,
          description: data.description?.trim() || null,
          date: new Date(data.date || Date.now()),
          featured: Boolean(data.featured),
          isPublished: data.isPublished !== undefined ? Boolean(data.isPublished) : true,
        })
        .where(eq(sermons.id, data.dbId));

      revalidatePath("/predicas");
      revalidatePath("/admin/predicas");
      revalidatePath("/admin/configuracion");
      return { success: true, dbId: data.dbId };
    } else {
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
      revalidatePath("/admin/configuracion");
      return { success: true, dbId: created.id };
    }
  } catch (err) {
    console.error("Error upserting YouTube sermon:", err);
    return { success: false, error: "Error al guardar la configuración de la prédica." };
  }
}

export async function saveSermonCatalog(data: {
  seriesList: string[];
  speakersList: string[];
}) {
  const user = await getCurrentAdminUser();
  if (!user || !isFullAdminRole(user.role)) {
    return { success: false, error: "Solo los administradores pueden editar el catálogo." };
  }

  try {
    const cleanSeries = Array.from(new Set(data.seriesList.map((s) => s.trim()).filter(Boolean)));
    const cleanSpeakers = Array.from(new Set(data.speakersList.map((s) => s.trim()).filter(Boolean)));

    await db
      .insert(siteSettings)
      .values({
        key: "sermon_series_list",
        value: JSON.stringify(cleanSeries),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { value: JSON.stringify(cleanSeries), updatedAt: new Date() },
      });

    await db
      .insert(siteSettings)
      .values({
        key: "sermon_speakers_list",
        value: JSON.stringify(cleanSpeakers),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { value: JSON.stringify(cleanSpeakers), updatedAt: new Date() },
      });

    revalidatePath("/admin/configuracion");
    revalidatePath("/predicas");
    return { success: true };
  } catch (err) {
    console.error("Error saving sermon catalog:", err);
    return { success: false, error: "No se pudo guardar el catálogo." };
  }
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
    revalidatePath("/admin/configuracion");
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
    revalidatePath("/admin/configuracion");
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
    revalidatePath("/admin/configuracion");
    return { success: true };
  } catch (err) {
    console.error("Error deleting sermon:", err);
    return { success: false, error: "Error al eliminar la prédica." };
  }
}
