import { getPublishedSermons } from "@/actions/sermons";
import { PredicasClient } from "./PredicasClient";

export const metadata = {
  title: "Biblioteca de Prédicas y Series | ICCI",
  description:
    "Escucha y vuelve a ver las predicaciones, series bíblicas y mensajes dominicales de Iglesias Comunidad de Cristo Internacional.",
};

export const dynamic = "force-dynamic";

export default async function PredicasPage() {
  const { sermons, campuses } = await getPublishedSermons();

  return <PredicasClient sermons={sermons} campuses={campuses} />;
}
