"use server";

import { db } from "@/db";
import {
  treasuryTransactions,
  treasuryPercentageRules,
  ministries,
  campuses,
  users,
  type NewTreasuryTransaction,
  type TreasuryTransaction,
} from "@/db/schema";
import { getCurrentAdminUser } from "@/lib/admin-auth";
import { canManageTreasury, isFullAdminRole } from "@/lib/roles";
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

  return {
    transactions,
    ministries: allMinistries,
    campuses: allCampuses,
    percentageRules,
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
