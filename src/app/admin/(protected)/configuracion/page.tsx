import { getCampusImages } from "@/actions/campus";
import { getYoutubeSermonsAdminData } from "@/actions/sermons";
import { CAMPUSES } from "@/lib/constants";
import { ConfiguracionClient } from "./ConfiguracionClient";
import { requireRole } from "@/lib/admin-auth";
import { FULL_ADMIN_ROLES } from "@/lib/roles";

export const metadata = { title: "Configuración | ICCI Admin" };

export default async function AdminConfiguracionPage() {
  await requireRole(FULL_ADMIN_ROLES, "/admin");
  const [custom, sermonsAdminData] = await Promise.all([
    getCampusImages(),
    getYoutubeSermonsAdminData(),
  ]);

  const campuses = CAMPUSES.map((c) => ({
    id: c.id,
    name: c.name,
    state: c.state,
    isMain: c.isMain,
    defaultImage: `/images/campus-${c.id}.jpg`,
    customImage: custom[c.id] ?? null,
  }));

  return (
    <ConfiguracionClient
      campuses={campuses}
      initialYoutubeSermons={sermonsAdminData.items}
      dbCampuses={sermonsAdminData.campuses}
      initialSeriesCatalog={sermonsAdminData.seriesCatalog}
      initialSpeakersCatalog={sermonsAdminData.speakersCatalog}
    />
  );
}
