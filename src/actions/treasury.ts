"use server";

import { db } from "@/db";
import {
  treasuryTransactions,
  treasuryPercentageRules,
  treasuryRequests,
  ministries,
  campuses,
  users,
  type NewTreasuryTransaction,
  type TreasuryTransaction,
} from "@/db/schema";
import { getCurrentAdminUser, getAccessibleMinistryIds } from "@/lib/admin-auth";
import { canManageTreasury, isFullAdminRole } from "@/lib/roles";
import { uploadImage } from "@/lib/upload";
import { eq, desc, and, gte, lte, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

async function requireTreasuryAccess() {
  const user = await getCurrentAdminUser();
  if (!user || !canManageTreasury(user.role)) {
    throw new Error("No tienes permisos para gestionar tesorería.");
  }
  return user;
}

export async function getTreasuryData(filters?: {
  campusId?: string | null;
  ministryId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}) {
  const user = await requireTreasuryAccess();

  // If user is pastor_campus or campus treasurer, default or restrict to their campus if set
  const effectiveCampusId =
    (user.role === "pastor_campus" || user.role === "treasurer") && user.campusId
      ? user.campusId
      : filters?.campusId && filters.campusId !== "all"
      ? filters.campusId
      : null;

  // Build where conditions
  const conditions = [];

  if (effectiveCampusId) {
    conditions.push(eq(treasuryTransactions.campusId, effectiveCampusId));
  }

  if (filters?.ministryId && filters.ministryId !== "all") {
    if (filters.ministryId === "general") {
      conditions.push(sql`${treasuryTransactions.ministryId} IS NULL`);
    } else {
      conditions.push(eq(treasuryTransactions.ministryId, filters.ministryId));
    }
  }

  if (filters?.startDate) {
    const start = new Date(filters.startDate).getTime();
    if (!isNaN(start)) {
      conditions.push(gte(treasuryTransactions.date, new Date(start)));
    }
  }

  if (filters?.endDate) {
    const end = new Date(filters.endDate).getTime();
    if (!isNaN(end)) {
      // End of day
      const endOfDay = new Date(end);
      endOfDay.setHours(23, 59, 59, 999);
      conditions.push(lte(treasuryTransactions.date, endOfDay));
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rawTransactions, allMinistries, allCampuses, percentageRules] = await Promise.all([
    db
      .select({
        id: treasuryTransactions.id,
        campusId: treasuryTransactions.campusId,
        ministryId: treasuryTransactions.ministryId,
        type: treasuryTransactions.type,
        category: treasuryTransactions.category,
        amount: treasuryTransactions.amount,
        date: treasuryTransactions.date,
        paymentMethod: treasuryTransactions.paymentMethod,
        description: treasuryTransactions.description,
        responsible: treasuryTransactions.responsible,
        receiptNumber: treasuryTransactions.receiptNumber,
        receiptUrl: treasuryTransactions.receiptUrl,
        isDistributed: treasuryTransactions.isDistributed,
        parentTransactionId: treasuryTransactions.parentTransactionId,
        createdByUserId: treasuryTransactions.createdByUserId,
        createdAt: treasuryTransactions.createdAt,
      })
      .from(treasuryTransactions)
      .where(whereClause)
      .orderBy(desc(treasuryTransactions.date), desc(treasuryTransactions.createdAt)),
    db.select({ id: ministries.id, name: ministries.name }).from(ministries),
    db.select({ id: campuses.id, name: campuses.name, state: campuses.state }).from(campuses),
    db
      .select()
      .from(treasuryPercentageRules)
      .where(effectiveCampusId ? eq(treasuryPercentageRules.campusId, effectiveCampusId) : undefined),
  ]);

  const rawRequests = await db
    .select()
    .from(treasuryRequests)
    .where(effectiveCampusId ? eq(treasuryRequests.campusId, effectiveCampusId) : undefined)
    .orderBy(desc(treasuryRequests.createdAt));

  // Ministry Map & Campus Map for fast lookup
  const ministryMap = new Map(allMinistries.map((m) => [m.id, m.name]));
  const campusMap = new Map(allCampuses.map((c) => [c.id, c.name]));

  // Calculate totals and ministry balances across all data (not filtered by date, so balances are accurate)
  const allTxConditions = effectiveCampusId
    ? [eq(treasuryTransactions.campusId, effectiveCampusId)]
    : [];

  const allTx = await db
    .select({
      id: treasuryTransactions.id,
      ministryId: treasuryTransactions.ministryId,
      type: treasuryTransactions.type,
      amount: treasuryTransactions.amount,
      category: treasuryTransactions.category,
    })
    .from(treasuryTransactions)
    .where(allTxConditions.length > 0 ? and(...allTxConditions) : undefined);

  let totalIncome = 0;
  let totalExpense = 0;
  let generalFundIncome = 0;
  let generalFundExpense = 0;

  const ministryBalancesRecord: Record<
    string,
    { id: string; name: string; income: number; expense: number; balance: number }
  > = {};

  // Initialize for all ministries
  for (const m of allMinistries) {
    ministryBalancesRecord[m.id] = {
      id: m.id,
      name: m.name,
      income: 0,
      expense: 0,
      balance: 0,
    };
  }

  for (const tx of allTx) {
    const val = Number(tx.amount) || 0;
    if (tx.type === "income") {
      totalIncome += val;
      if (tx.ministryId && ministryBalancesRecord[tx.ministryId]) {
        ministryBalancesRecord[tx.ministryId].income += val;
        ministryBalancesRecord[tx.ministryId].balance += val;
      } else {
        generalFundIncome += val;
      }
    } else {
      totalExpense += val;
      if (tx.ministryId && ministryBalancesRecord[tx.ministryId]) {
        ministryBalancesRecord[tx.ministryId].expense += val;
        ministryBalancesRecord[tx.ministryId].balance -= val;
      } else {
        generalFundExpense += val;
      }
    }
  }

  const ministryBalances = Object.values(ministryBalancesRecord);
  const generalFundBalance = generalFundIncome - generalFundExpense;
  const netBalance = totalIncome - totalExpense;

  // Enrich transactions with names
  const transactions = rawTransactions.map((tx) => ({
    ...tx,
    ministryName: tx.ministryId ? ministryMap.get(tx.ministryId) || "Ministerio" : "Fondo General",
    campusName: tx.campusId ? campusMap.get(tx.campusId) || "Campus" : "General / Central",
  }));

  const requests = rawRequests.map((req) => ({
    ...req,
    ministryName: ministryMap.get(req.ministryId) || "Ministerio",
    campusName: req.campusId ? campusMap.get(req.campusId) || "Campus" : "General",
  }));

  return {
    transactions,
    ministries: allMinistries,
    campuses: allCampuses,
    percentageRules,
    requests,
    summary: {
      totalIncome,
      totalExpense,
      netBalance,
      generalFundBalance,
      ministryBalances,
    },
    userRole: user.role,
    userCampusId: user.campusId,
  };
}

export async function createTreasuryTransaction(data: {
  campusId?: string | null;
  ministryId?: string | null;
  type: "income" | "expense";
  category: string;
  amount: number;
  date: string | number | Date;
  paymentMethod?: string;
  description: string;
  responsible?: string | null;
  receiptNumber?: string | null;
  receiptUrl?: string | null;
  applyPercentageSplit?: boolean;
}) {
  const user = await requireTreasuryAccess();

  const numAmount = Math.max(0, Number(data.amount) || 0);
  if (numAmount <= 0) {
    return { success: false, error: "El monto debe ser mayor a 0." };
  }

  if (!data.description || data.description.trim() === "") {
    return { success: false, error: "La descripción o concepto es obligatorio." };
  }

  const txDate = new Date(data.date || Date.now());
  const campusId = data.campusId && data.campusId !== "none" ? data.campusId : null;
  const ministryId = data.ministryId && data.ministryId !== "none" && data.ministryId !== "general" ? data.ministryId : null;

  try {
    // 1. Insert main transaction
    const [inserted] = await db
      .insert(treasuryTransactions)
      .values({
        campusId,
        ministryId,
        type: data.type,
        category: data.category || "otro",
        amount: numAmount,
        date: txDate,
        paymentMethod: data.paymentMethod || "efectivo",
        description: data.description.trim(),
        responsible: data.responsible?.trim() || null,
        receiptNumber: data.receiptNumber?.trim() || null,
        receiptUrl: data.receiptUrl?.trim() || null,
        isDistributed: false,
        createdByUserId: user.id,
      })
      .returning();

    // 2. If it's an income and user selected to apply percentage distribution
    if (data.type === "income" && data.applyPercentageSplit) {
      // Find active percentage rules for this campus or general
      const rules = await db
        .select()
        .from(treasuryPercentageRules)
        .where(
          and(
            eq(treasuryPercentageRules.isActive, true),
            campusId ? eq(treasuryPercentageRules.campusId, campusId) : undefined
          )
        );

      if (rules.length > 0) {
        for (const rule of rules) {
          const splitAmount = Math.round((numAmount * (rule.percentage / 100)) * 100) / 100;
          if (splitAmount > 0) {
            // Register internal distribution entry
            await db.insert(treasuryTransactions).values({
              campusId: rule.campusId || campusId,
              ministryId: rule.ministryId || null,
              type: "income",
              category: "distribucion_porcentaje",
              amount: splitAmount,
              date: txDate,
              paymentMethod: data.paymentMethod || "efectivo",
              description: `Distribución ${rule.percentage}% (${rule.name}) de #${data.receiptNumber || inserted.id.slice(0, 8)}`,
              responsible: data.responsible?.trim() || null,
              receiptNumber: data.receiptNumber?.trim() || null,
              isDistributed: true,
              parentTransactionId: inserted.id,
              createdByUserId: user.id,
            });
          }
        }
      }
    }

    revalidatePath("/admin/tesoreria");
    revalidatePath("/admin/ministerios");
    revalidatePath("/admin");
    return { success: true, transaction: inserted };
  } catch (error) {
    console.error("Error creating treasury transaction:", error);
    return { success: false, error: "Error al guardar el movimiento." };
  }
}

export async function updateTreasuryTransaction(
  id: string,
  data: {
    campusId?: string | null;
    ministryId?: string | null;
    type?: "income" | "expense";
    category?: string;
    amount?: number;
    date?: string | number | Date;
    paymentMethod?: string;
    description?: string;
    responsible?: string | null;
    receiptNumber?: string | null;
    receiptUrl?: string | null;
  }
) {
  await requireTreasuryAccess();

  try {
    const updatePayload: Partial<NewTreasuryTransaction> = {};

    if (data.campusId !== undefined) {
      updatePayload.campusId = data.campusId && data.campusId !== "none" ? data.campusId : null;
    }
    if (data.ministryId !== undefined) {
      updatePayload.ministryId =
        data.ministryId && data.ministryId !== "none" && data.ministryId !== "general"
          ? data.ministryId
          : null;
    }
    if (data.type) updatePayload.type = data.type;
    if (data.category) updatePayload.category = data.category;
    if (data.amount !== undefined) updatePayload.amount = Math.max(0, Number(data.amount) || 0);
    if (data.date) updatePayload.date = new Date(data.date);
    if (data.paymentMethod) updatePayload.paymentMethod = data.paymentMethod;
    if (data.description !== undefined) updatePayload.description = data.description.trim();
    if (data.responsible !== undefined) updatePayload.responsible = data.responsible?.trim() || null;
    if (data.receiptNumber !== undefined) updatePayload.receiptNumber = data.receiptNumber?.trim() || null;
    if (data.receiptUrl !== undefined) updatePayload.receiptUrl = data.receiptUrl?.trim() || null;

    await db
      .update(treasuryTransactions)
      .set(updatePayload)
      .where(eq(treasuryTransactions.id, id));

    revalidatePath("/admin/tesoreria");
    revalidatePath("/admin/ministerios");
    revalidatePath("/admin");
    return { success: true };
  } catch (error) {
    console.error("Error updating treasury transaction:", error);
    return { success: false, error: "Error al actualizar el movimiento." };
  }
}

export async function deleteTreasuryTransaction(id: string) {
  await requireTreasuryAccess();

  try {
    // Also delete any child distributed transactions
    await db
      .delete(treasuryTransactions)
      .where(eq(treasuryTransactions.parentTransactionId, id));

    await db.delete(treasuryTransactions).where(eq(treasuryTransactions.id, id));

    revalidatePath("/admin/tesoreria");
    revalidatePath("/admin/ministerios");
    revalidatePath("/admin");
    return { success: true };
  } catch (error) {
    console.error("Error deleting treasury transaction:", error);
    return { success: false, error: "Error al eliminar el movimiento." };
  }
}

export async function savePercentageRule(data: {
  id?: string;
  name: string;
  percentage: number;
  campusId?: string | null;
  ministryId?: string | null;
  isActive?: boolean;
}) {
  await requireTreasuryAccess();

  const percentage = Math.max(0, Math.min(100, Number(data.percentage) || 0));
  if (percentage <= 0) {
    return { success: false, error: "El porcentaje debe ser mayor a 0%." };
  }

  if (!data.name || data.name.trim() === "") {
    return { success: false, error: "El nombre de la regla es obligatorio." };
  }

  try {
    const campusId = data.campusId && data.campusId !== "none" ? data.campusId : null;
    const ministryId = data.ministryId && data.ministryId !== "none" ? data.ministryId : null;

    if (data.id) {
      await db
        .update(treasuryPercentageRules)
        .set({
          name: data.name.trim(),
          percentage,
          campusId,
          ministryId,
          isActive: data.isActive !== undefined ? data.isActive : true,
        })
        .where(eq(treasuryPercentageRules.id, data.id));
    } else {
      await db.insert(treasuryPercentageRules).values({
        name: data.name.trim(),
        percentage,
        campusId,
        ministryId,
        isActive: data.isActive !== undefined ? data.isActive : true,
      });
    }

    revalidatePath("/admin/tesoreria");
    return { success: true };
  } catch (error) {
    console.error("Error saving percentage rule:", error);
    return { success: false, error: "Error al guardar la regla de porcentaje." };
  }
}

export async function deletePercentageRule(id: string) {
  await requireTreasuryAccess();

  try {
    await db.delete(treasuryPercentageRules).where(eq(treasuryPercentageRules.id, id));
    revalidatePath("/admin/tesoreria");
    return { success: true };
  } catch (error) {
    console.error("Error deleting percentage rule:", error);
    return { success: false, error: "Error al eliminar la regla." };
  }
}

/**
 * Get balance & recent records for a specific ministry (accessible by leader of this ministry or treasury roles)
 */
export async function getMinistryTreasuryBalance(ministryId: string) {
  const user = await getCurrentAdminUser();
  if (!user) {
    throw new Error("No autenticado.");
  }

  // Leaders can only view their own ministry
  if (user.role === "leader" && user.ministryId !== ministryId) {
    throw new Error("No tienes permiso para ver las finanzas de este ministerio.");
  }

  const txs = await db
    .select()
    .from(treasuryTransactions)
    .where(eq(treasuryTransactions.ministryId, ministryId))
    .orderBy(desc(treasuryTransactions.date), desc(treasuryTransactions.createdAt))
    .limit(10);

  let totalIncome = 0;
  let totalExpense = 0;

  for (const t of txs) {
    const val = Number(t.amount) || 0;
    if (t.type === "income") {
      totalIncome += val;
    } else {
      totalExpense += val;
    }
  }

  return {
    balance: totalIncome - totalExpense,
    totalIncome,
    totalExpense,
    recentTransactions: txs,
  };
}

/**
 * Upload receipt image or PDF to Vercel Blob for treasury transactions or budget requests
 */
export async function uploadTreasuryReceipt(formData: FormData) {
  const user = await getCurrentAdminUser();
  if (!user) {
    return { success: false, error: "No autenticado." };
  }

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { success: false, error: "No se seleccionó ningún archivo." };
  }

  if (file.size > 10 * 1024 * 1024) {
    return { success: false, error: "El archivo no puede pesar más de 10 MB." };
  }

  try {
    const url = await uploadImage(file);
    if (!url) {
      return { success: false, error: "No se pudo subir el archivo." };
    }
    return { success: true, url };
  } catch (err) {
    console.error("Receipt upload error:", err);
    return { success: false, error: "Error al subir el comprobante." };
  }
}

/**
 * Create a budget/reimbursement request from a ministry leader (or admin/treasurer)
 */
export async function createTreasuryRequest(data: {
  ministryId: string;
  campusId?: string | null;
  requestType: "presupuesto" | "reembolso";
  category?: string;
  amount: number;
  description: string;
  receiptUrl?: string | null;
}) {
  const user = await getCurrentAdminUser();
  if (!user) {
    return { success: false, error: "No autenticado." };
  }

  const accessibleIds = await getAccessibleMinistryIds(user);
  if (accessibleIds !== null && !accessibleIds.includes(data.ministryId)) {
    return { success: false, error: "No tienes permiso para solicitar fondos de este ministerio." };
  }

  const numAmount = Math.max(0, Number(data.amount) || 0);
  if (numAmount <= 0) {
    return { success: false, error: "El monto debe ser mayor a 0." };
  }

  if (!data.description || !data.description.trim()) {
    return { success: false, error: "Describe el motivo o concepto de la solicitud." };
  }

  try {
    const [created] = await db
      .insert(treasuryRequests)
      .values({
        ministryId: data.ministryId,
        campusId: data.campusId || user.campusId || null,
        requestedByUserId: user.id,
        requestedByName: user.name || user.email || "Líder",
        requestType: data.requestType || "presupuesto",
        category: data.category || "operativo",
        amount: numAmount,
        description: data.description.trim(),
        receiptUrl: data.receiptUrl?.trim() || null,
        status: "pending",
      })
      .returning();

    revalidatePath("/admin/tesoreria");
    revalidatePath("/admin/ministerios");
    revalidatePath("/admin");
    return { success: true, request: created };
  } catch (err) {
    console.error("Error creating treasury request:", err);
    return { success: false, error: "Error al enviar la solicitud." };
  }
}

/**
 * Review (approve or reject) a ministry budget/reimbursement request
 */
export async function reviewTreasuryRequest(
  id: string,
  decision: "approved" | "rejected",
  reviewNotes?: string | null
) {
  const user = await requireTreasuryAccess();

  try {
    const existing = await db.query.treasuryRequests.findFirst({
      where: eq(treasuryRequests.id, id),
    });
    if (!existing) {
      return { success: false, error: "Solicitud no encontrada." };
    }
    if (existing.status !== "pending") {
      return { success: false, error: "Esta solicitud ya fue revisada." };
    }

    let createdTransactionId: string | null = null;

    if (decision === "approved") {
      const prefix = existing.requestType === "reembolso" ? "[Reembolso Aprobado]" : "[Presupuesto Aprobado]";
      const [tx] = await db
        .insert(treasuryTransactions)
        .values({
          campusId: existing.campusId || null,
          ministryId: existing.ministryId,
          type: "expense",
          category: existing.category || "operativo",
          amount: existing.amount,
          date: new Date(),
          paymentMethod: "efectivo",
          description: `${prefix} ${existing.description}`,
          responsible: existing.requestedByName,
          receiptUrl: existing.receiptUrl || null,
          isDistributed: false,
          createdByUserId: user.id,
        })
        .returning();
      createdTransactionId = tx.id;
    }

    await db
      .update(treasuryRequests)
      .set({
        status: decision,
        reviewNotes: reviewNotes?.trim() || null,
        reviewedByUserId: user.id,
        reviewedAt: new Date(),
        transactionId: createdTransactionId,
      })
      .where(eq(treasuryRequests.id, id));

    revalidatePath("/admin/tesoreria");
    revalidatePath("/admin/ministerios");
    revalidatePath("/admin");
    return { success: true };
  } catch (err) {
    console.error("Error reviewing treasury request:", err);
    return { success: false, error: "Error al procesar la revisión." };
  }
}
