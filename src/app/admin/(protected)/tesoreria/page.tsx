import { redirect } from "next/navigation";
import { getCurrentAdminUser } from "@/lib/admin-auth";
import { canManageTreasury } from "@/lib/roles";
import { getTreasuryData } from "@/actions/treasury";
import { TesoreriaClient } from "./TesoreriaClient";

export const metadata = {
  title: "Tesorería y Finanzas | ICCI Admin",
};

export default async function AdminTesoreriaPage() {
  const user = await getCurrentAdminUser();

  if (!user || !canManageTreasury(user.role)) {
    redirect("/admin");
  }

  const initialData = await getTreasuryData();

  return (
    <TesoreriaClient
      initialTransactions={initialData.transactions}
      ministries={initialData.ministries}
      campuses={initialData.campuses}
      percentageRules={initialData.percentageRules}
      initialRequests={initialData.requests}
      initialSummary={initialData.summary}
      userRole={user.role}
      userCampusId={user.campusId}
    />
  );
}
