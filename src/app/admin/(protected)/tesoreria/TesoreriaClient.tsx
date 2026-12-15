"use client";

import { useState, useMemo } from "react";
import { Card, Button, Badge } from "@/components/ui";
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Search,
  Filter,
  DollarSign,
  Layers,
  Percent,
  Calendar,
  Building,
  CheckCircle2,
  Trash2,
  Edit3,
  X,
  Loader2,
  Calculator,
  FileText,
  Clock,
  ChevronRight,
  Sparkles,
  Download,
  Printer,
  Upload,
  ExternalLink,
  ClipboardList,
  Check,
  Ban,
} from "lucide-react";
import {
  createTreasuryTransaction,
  updateTreasuryTransaction,
  deleteTreasuryTransaction,
  savePercentageRule,
  deletePercentageRule,
  getTreasuryData,
  reviewTreasuryRequest,
  uploadTreasuryReceipt,
} from "@/actions/treasury";
import { cn } from "@/lib/utils";

interface TransactionItem {
  id: string;
  campusId: string | null;
  ministryId: string | null;
  type: "income" | "expense";
  category: string;
  amount: number;
  date: Date | number;
  paymentMethod: string;
  description: string;
  responsible: string | null;
  receiptNumber: string | null;
  receiptUrl: string | null;
  isDistributed: boolean;
  parentTransactionId: string | null;
  createdByUserId: string | null;
  createdAt: Date | number | null;
  ministryName: string;
  campusName: string;
}

interface MinistryItem {
  id: string;
  name: string;
}

interface CampusItem {
  id: string;
  name: string;
  state: string;
}

interface PercentageRuleItem {
  id: string;
  campusId: string | null;
  ministryId: string | null;
  name: string;
  percentage: number;
  isActive: boolean;
  createdAt: Date | number | null;
}

interface TreasuryRequestItem {
  id: string;
  ministryId: string;
  campusId: string | null;
  requestedByUserId: string;
  requestedByName: string;
  requestType: "presupuesto" | "reembolso";
  category: string;
  amount: number;
  description: string;
  receiptUrl: string | null;
  status: "pending" | "approved" | "rejected";
  reviewNotes: string | null;
  reviewedAt: Date | number | null;
  createdAt: Date | number | null;
  ministryName: string;
  campusName: string;
}

interface SummaryData {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  generalFundBalance: number;
  ministryBalances: Array<{
    id: string;
    name: string;
    income: number;
    expense: number;
    balance: number;
  }>;
}

const CATEGORY_LABELS: Record<string, string> = {
  diezmo: "Diezmo",
  ofrenda: "Ofrenda General",
  donacion: "Donación Especial",
  evento: "Actividad / Evento",
  misiones: "Misiones",
  construccion: "Construcción / Edificio",
  operativo: "Gasto Operativo",
  suministros: "Suministros / Materiales",
  honorarios: "Honorarios / Viáticos",
  distribucion_porcentaje: "Distribución de Porcentaje",
  otro: "Otro",
};

const PAYMENT_METHODS: Record<string, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia SPEI",
  deposito: "Depósito Bancario",
  tarjeta: "Tarjeta Débito / Crédito",
  cheque: "Cheque",
  otro: "Otro",
};

export function TesoreriaClient({
  initialTransactions,
  ministries,
  campuses,
  percentageRules,
  initialRequests = [],
  initialSummary,
  userRole,
  userCampusId,
}: {
  initialTransactions: TransactionItem[];
  ministries: MinistryItem[];
  campuses: CampusItem[];
  percentageRules: PercentageRuleItem[];
  initialRequests?: TreasuryRequestItem[];
  initialSummary: SummaryData;
  userRole: string;
  userCampusId?: string | null;
}) {
  const [activeTab, setActiveTab] = useState<
    "movimientos" | "ministerios" | "porcentajes" | "solicitudes"
  >("movimientos");
  const [transactions, setTransactions] = useState<TransactionItem[]>(initialTransactions);
  const [rules, setRules] = useState<PercentageRuleItem[]>(percentageRules);
  const [requests, setRequests] = useState<TreasuryRequestItem[]>(initialRequests);
  const [summary, setSummary] = useState<SummaryData>(initialSummary);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [ministryFilter, setMinistryFilter] = useState<string>("all");
  const [campusFilter, setCampusFilter] = useState<string>(userCampusId || "all");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isFiltering, setIsFiltering] = useState(false);

  // Modals
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Transaction Form State
  const [txFormData, setTxFormData] = useState({
    type: "income" as "income" | "expense",
    category: "ofrenda",
    amount: "",
    date: new Date().toISOString().split("T")[0],
    campusId: userCampusId || "",
    ministryId: "",
    paymentMethod: "efectivo",
    description: "",
    responsible: "",
    receiptNumber: "",
    receiptUrl: "",
    applyPercentageSplit: false,
  });

  // Percentage Rule Modal State
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PercentageRuleItem | null>(null);
  const [ruleFormData, setRuleFormData] = useState({
    name: "",
    percentage: "",
    ministryId: "",
    campusId: userCampusId || "",
  });

  // Interactive Calculator State
  const [calculatorAmount, setCalculatorAmount] = useState<string>("10000");

  const ministryMap = useMemo(() => new Map(ministries.map((m) => [m.id, m.name])), [ministries]);
  const campusMap = useMemo(() => new Map(campuses.map((c) => [c.id, c.name])), [campuses]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "all" && tx.category !== categoryFilter) return false;
      if (ministryFilter !== "all") {
        if (ministryFilter === "general" && tx.ministryId !== null) return false;
        if (ministryFilter !== "general" && tx.ministryId !== ministryFilter) return false;
      }
      if (campusFilter !== "all" && tx.campusId !== campusFilter) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchDesc = tx.description.toLowerCase().includes(q);
        const matchResp = (tx.responsible || "").toLowerCase().includes(q);
        const matchReceipt = (tx.receiptNumber || "").toLowerCase().includes(q);
        const matchMin = tx.ministryName.toLowerCase().includes(q);
        if (!matchDesc && !matchResp && !matchReceipt && !matchMin) return false;
      }

      return true;
    });
  }, [transactions, typeFilter, categoryFilter, ministryFilter, campusFilter, search]);

  // Open transaction modal
  function openCreateTxModal(preset?: { type?: "income" | "expense"; ministryId?: string }) {
    setEditingTx(null);
    setTxFormData({
      type: preset?.type || "income",
      category: preset?.type === "expense" ? "operativo" : "ofrenda",
      amount: "",
      date: new Date().toISOString().split("T")[0],
      campusId: userCampusId || "",
      ministryId: preset?.ministryId || "",
      paymentMethod: "efectivo",
      description: "",
      responsible: "",
      receiptNumber: "",
      receiptUrl: "",
      applyPercentageSplit: false,
    });
    setIsTxModalOpen(true);
  }

  function openEditTxModal(tx: TransactionItem) {
    setEditingTx(tx);
    const dateFormatted = new Date(tx.date).toISOString().split("T")[0];
    setTxFormData({
      type: tx.type,
      category: tx.category,
      amount: tx.amount.toString(),
      date: dateFormatted,
      campusId: tx.campusId || "",
      ministryId: tx.ministryId || "",
      paymentMethod: tx.paymentMethod || "efectivo",
      description: tx.description,
      responsible: tx.responsible || "",
      receiptNumber: tx.receiptNumber || "",
      receiptUrl: tx.receiptUrl || "",
      applyPercentageSplit: false,
    });
    setIsTxModalOpen(true);
  }

  async function handleSaveTransaction(e: React.FormEvent) {
    e.preventDefault();
    const numAmount = parseFloat(txFormData.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      alert("Por favor ingresa un monto válido mayor a 0.");
      return;
    }

    if (!txFormData.description.trim()) {
      alert("Por favor escribe una descripción o concepto.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingTx) {
        const res = await updateTreasuryTransaction(editingTx.id, {
          campusId: txFormData.campusId || null,
          ministryId: txFormData.ministryId || null,
          type: txFormData.type,
          category: txFormData.category,
          amount: numAmount,
          date: new Date(txFormData.date),
          paymentMethod: txFormData.paymentMethod,
          description: txFormData.description,
          responsible: txFormData.responsible || null,
          receiptNumber: txFormData.receiptNumber || null,
          receiptUrl: txFormData.receiptUrl || null,
        });

        if (res.success) {
          await reloadData();
          setIsTxModalOpen(false);
        } else {
          alert(res.error || "No se pudo actualizar el movimiento.");
        }
      } else {
        const res = await createTreasuryTransaction({
          campusId: txFormData.campusId || null,
          ministryId: txFormData.ministryId || null,
          type: txFormData.type,
          category: txFormData.category,
          amount: numAmount,
          date: new Date(txFormData.date),
          paymentMethod: txFormData.paymentMethod,
          description: txFormData.description,
          responsible: txFormData.responsible || null,
          receiptNumber: txFormData.receiptNumber || null,
          receiptUrl: txFormData.receiptUrl || null,
          applyPercentageSplit: txFormData.applyPercentageSplit,
        });

        if (res.success) {
          await reloadData();
          setIsTxModalOpen(false);
        } else {
          alert(res.error || "No se pudo registrar el movimiento.");
        }
      }
    } catch (err) {
      console.error(err);
      alert("Error al procesar la solicitud.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteTx(id: string) {
    if (!confirm("¿Seguro que deseas eliminar este registro contable? Si se generó a partir de una distribución, se revertirán los saldos.")) {
      return;
    }

    try {
      const res = await deleteTreasuryTransaction(id);
      if (res.success) {
        await reloadData();
      } else {
        alert(res.error || "No se pudo eliminar el movimiento.");
      }
    } catch (err) {
      console.error(err);
      alert("Error al eliminar.");
    }
  }

  // Percentage Rule handlers
  function openCreateRuleModal() {
    setEditingRule(null);
    setRuleFormData({
      name: "",
      percentage: "",
      ministryId: "",
      campusId: userCampusId || "",
    });
    setIsRuleModalOpen(true);
  }

  function openEditRuleModal(rule: PercentageRuleItem) {
    setEditingRule(rule);
    setRuleFormData({
      name: rule.name,
      percentage: rule.percentage.toString(),
      ministryId: rule.ministryId || "",
      campusId: rule.campusId || "",
    });
    setIsRuleModalOpen(true);
  }

  async function handleSaveRule(e: React.FormEvent) {
    e.preventDefault();
    const perc = parseFloat(ruleFormData.percentage);
    if (isNaN(perc) || perc <= 0 || perc > 100) {
      alert("El porcentaje debe ser un número entre 0.1 y 100.");
      return;
    }

    if (!ruleFormData.name.trim()) {
      alert("El nombre de la regla es obligatorio.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await savePercentageRule({
        id: editingRule?.id,
        name: ruleFormData.name,
        percentage: perc,
        ministryId: ruleFormData.ministryId || null,
        campusId: ruleFormData.campusId || null,
        isActive: true,
      });

      if (res.success) {
        await reloadData();
        setIsRuleModalOpen(false);
      } else {
        alert(res.error || "Error al guardar regla.");
      }
    } catch (err) {
      console.error(err);
      alert("Error al procesar regla.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteRule(id: string) {
    if (!confirm("¿Deseas eliminar esta regla de porcentaje?")) return;
    try {
      const res = await deletePercentageRule(id);
      if (res.success) {
        await reloadData();
      } else {
        alert(res.error || "Error al eliminar regla.");
      }
    } catch (err) {
      console.error(err);
      alert("Error al eliminar.");
    }
  }

  // Reload data from server
  async function reloadData() {
    setIsFiltering(true);
    try {
      const data = await getTreasuryData({
        campusId: campusFilter,
        ministryId: ministryFilter,
        startDate: startDate || null,
        endDate: endDate || null,
      });
      setTransactions(data.transactions);
      setRules(data.percentageRules);
      setRequests(data.requests || []);
      setSummary(data.summary);
    } finally {
      setIsFiltering(false);
    }
  }

  async function handleReceiptFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingReceipt(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await uploadTreasuryReceipt(fd);
      if (res.success && res.url) {
        setTxFormData((prev) => ({ ...prev, receiptUrl: res.url! }));
      } else {
        alert(res.error || "No se pudo subir el comprobante.");
      }
    } finally {
      setIsUploadingReceipt(false);
    }
  }

  async function handleReviewRequest(
    id: string,
    decision: "approved" | "rejected"
  ) {
    const notes =
      decision === "rejected"
        ? prompt("Motivo de rechazo (opcional):")
        : prompt("Nota de aprobación (opcional):") || "";
    if (notes === null && decision === "rejected") return;

    setReviewingId(id);
    try {
      const res = await reviewTreasuryRequest(id, decision, notes || null);
      if (res.success) {
        await reloadData();
      } else {
        alert(res.error || "No se pudo procesar la solicitud.");
      }
    } finally {
      setReviewingId(null);
    }
  }

  function handleExportCSV() {
    const headers = [
      "Fecha",
      "Tipo",
      "Categoria",
      "Concepto",
      "Ministerio / Destino",
      "Campus",
      "Metodo de Pago",
      "Folio / Recibo",
      "Responsable",
      "Monto (MXN)",
      "Comprobante URL",
    ];
    const escapeCell = (val: string | number | null | undefined) => {
      const str = String(val ?? "").replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = filteredTransactions.map((tx) => [
      new Date(tx.date).toLocaleDateString("es-MX"),
      tx.type === "income" ? "Ingreso" : "Salida",
      CATEGORY_LABELS[tx.category] || tx.category,
      tx.description,
      tx.ministryName,
      tx.campusName,
      PAYMENT_METHODS[tx.paymentMethod] || tx.paymentMethod,
      tx.receiptNumber || "",
      tx.responsible || "",
      tx.type === "income" ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2),
      tx.receiptUrl || "",
    ]);

    const filteredIncome = filteredTransactions
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const filteredExpense = filteredTransactions
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);

    rows.push([]);
    rows.push(["", "", "", "TOTAL INGRESOS FILTRADOS", "", "", "", "", "", filteredIncome.toFixed(2), ""]);
    rows.push(["", "", "", "TOTAL SALIDAS FILTRADAS", "", "", "", "", "", (-filteredExpense).toFixed(2), ""]);
    rows.push(["", "", "", "BALANCE NETO FILTRADO", "", "", "", "", "", (filteredIncome - filteredExpense).toFixed(2), ""]);

    const csvContent =
      "\uFEFF" +
      [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `corte-tesoreria-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handlePrintReport() {
    const filteredIncome = filteredTransactions
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const filteredExpense = filteredTransactions
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const filteredNet = filteredIncome - filteredExpense;

    const periodLabel =
      startDate || endDate
        ? `Periodo: ${startDate || "Inicio"} al ${endDate || "Hoy"}`
        : "Periodo: Historico completo / Corte actual";

    const rowsHtml = filteredTransactions
      .map(
        (tx) => `
        <tr>
          <td>${new Date(tx.date).toLocaleDateString("es-MX")}</td>
          <td>${tx.type === "income" ? "Entrada" : "Salida"}</td>
          <td>${CATEGORY_LABELS[tx.category] || tx.category}</td>
          <td>${tx.description}</td>
          <td>${tx.ministryName}</td>
          <td style="text-align:right;font-weight:700;color:${tx.type === "income" ? "#047857" : "#be123c"}">
            ${tx.type === "income" ? "+" : "-"}$${Number(tx.amount).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
          </td>
        </tr>`
      )
      .join("");

    const ministriesHtml = summary.ministryBalances
      .map(
        (m) => `
        <tr>
          <td>${m.name}</td>
          <td style="text-align:right">$${m.income.toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          <td style="text-align:right">$${m.expense.toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
          <td style="text-align:right;font-weight:700">$${m.balance.toLocaleString("es-MX", { minimumFractionDigits: 2 })}</td>
        </tr>`
      )
      .join("");

    const html = `<!doctype html>
      <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Corte de Tesoreria - ICCI</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 24px; font-size: 12px; }
          h1 { margin: 0 0 4px; font-size: 20px; }
          p.sub { margin: 0 0 16px; color: #475569; }
          .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
          .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; }
          .kpi span { font-size: 10px; text-transform: uppercase; color: #64748b; display: block; }
          .kpi strong { font-size: 16px; }
          h2 { font-size: 14px; margin: 18px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
          th { background: #f8fafc; font-size: 10px; text-transform: uppercase; color: #475569; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>Iglesias Comunidad de Cristo Internacional - Corte de Tesoreria</h1>
        <p class="sub">${periodLabel} | Generado el ${new Date().toLocaleDateString("es-MX")}</p>
        <div class="kpis">
          <div class="kpi"><span>Ingresos (Filtro)</span><strong>+$${filteredIncome.toLocaleString("es-MX", { minimumFractionDigits: 2 })}</strong></div>
          <div class="kpi"><span>Salidas (Filtro)</span><strong>-$${filteredExpense.toLocaleString("es-MX", { minimumFractionDigits: 2 })}</strong></div>
          <div class="kpi"><span>Balance Neto (Filtro)</span><strong>$${filteredNet.toLocaleString("es-MX", { minimumFractionDigits: 2 })}</strong></div>
        </div>
        <h2>Movimientos (${filteredTransactions.length})</h2>
        <table>
          <thead><tr><th>Fecha</th><th>Tipo</th><th>Categoria</th><th>Concepto</th><th>Ministerio</th><th style="text-align:right">Monto</th></tr></thead>
          <tbody>${rowsHtml || '<tr><td colspan="6">Sin movimientos</td></tr>'}</tbody>
        </table>
        <h2>Saldos Actuales por Ministerio</h2>
        <table>
          <thead><tr><th>Ministerio</th><th style="text-align:right">Ingresos</th><th style="text-align:right">Salidas</th><th style="text-align:right">Saldo Disponible</th></tr></thead>
          <tbody>${ministriesHtml}</tbody>
        </table>
        <script>window.onload = function() { window.print(); };</script>
      </body>
      </html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  }

  // Filter submit
  async function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    await reloadData();
  }

  // Calculate percentage breakdown for interactive calculator
  const calculatorResults = useMemo(() => {
    const baseAmount = Math.max(0, parseFloat(calculatorAmount) || 0);
    const activeRules = rules.filter((r) => r.isActive);
    let totalAssigned = 0;

    const breakdown = activeRules.map((rule) => {
      const amount = Math.round((baseAmount * (rule.percentage / 100)) * 100) / 100;
      totalAssigned += amount;
      return {
        ...rule,
        calculatedAmount: amount,
      };
    });

    const remainingForGeneral = Math.max(0, baseAmount - totalAssigned);

    return {
      baseAmount,
      breakdown,
      totalAssigned,
      remainingForGeneral,
      totalPercentage: activeRules.reduce((acc, r) => acc + r.percentage, 0),
    };
  }, [calculatorAmount, rules]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-navy mb-1 flex items-center gap-2.5">
            <Wallet className="w-7 h-7 text-gold" /> Módulo de Tesorería y Finanzas
          </h1>
          <p className="text-gray-500 text-sm">
            Control de ingresos, egresos, presupuestos por ministerio y reglas de distribución porcentual.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            onClick={handleExportCSV}
            className="flex-1 sm:flex-none text-navy font-bold flex items-center justify-center gap-1.5 text-xs"
          >
            <Download className="w-4 h-4 text-emerald-600" /> Excel (CSV)
          </Button>
          <Button
            variant="outline"
            onClick={handlePrintReport}
            className="flex-1 sm:flex-none text-navy font-bold flex items-center justify-center gap-1.5 text-xs"
          >
            <Printer className="w-4 h-4 text-gold-dark" /> Corte / PDF
          </Button>
          <Button
            onClick={() => openCreateTxModal({ type: "income" })}
            className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs"
          >
            <ArrowUpRight className="w-4 h-4" /> Registrar Ingreso
          </Button>
          <Button
            onClick={() => openCreateTxModal({ type: "expense" })}
            className="flex-1 sm:flex-none bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs"
          >
            <ArrowDownLeft className="w-4 h-4" /> Registrar Salida
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Net Balance */}
        <Card className="p-4 sm:p-5 border border-gray-200/80 shadow-xs bg-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Balance Neto Total
            </span>
            <div className="w-8 h-8 rounded-xl bg-gold/15 flex items-center justify-center text-navy font-bold">
              <DollarSign className="w-4 h-4 text-gold" />
            </div>
          </div>
          <div>
            <p
              className={cn(
                "text-xl sm:text-2xl font-black truncate",
                summary.netBalance >= 0 ? "text-navy" : "text-rose-600"
              )}
            >
              ${summary.netBalance.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">Saldo consolidado</p>
          </div>
        </Card>

        {/* Total Income */}
        <Card className="p-4 sm:p-5 border border-gray-200/80 shadow-xs bg-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Ingresos Totales
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-emerald-700 truncate">
              +${summary.totalIncome.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">Diezmos, ofrendas y donaciones</p>
          </div>
        </Card>

        {/* Total Expense */}
        <Card className="p-4 sm:p-5 border border-gray-200/80 shadow-xs bg-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Salidas / Gastos
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4 text-rose-600" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-rose-700 truncate">
              -${summary.totalExpense.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">Operativos, eventos y servicios</p>
          </div>
        </Card>

        {/* Fondo General */}
        <Card className="p-4 sm:p-5 border border-gray-200/80 shadow-xs bg-white flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              Fondo General
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Building className="w-4 h-4 text-indigo-600" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-indigo-950 truncate">
              ${summary.generalFundBalance.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">Disponible sin asignar</p>
          </div>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200/80 pb-2">
        <button
          onClick={() => setActiveTab("movimientos")}
          className={cn(
            "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer",
            activeTab === "movimientos"
              ? "bg-navy text-white shadow-xs"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200/60"
          )}
        >
          <FileText className="w-4 h-4" /> Movimientos ({filteredTransactions.length})
        </button>
        <button
          onClick={() => setActiveTab("ministerios")}
          className={cn(
            "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer",
            activeTab === "ministerios"
              ? "bg-navy text-white shadow-xs"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200/60"
          )}
        >
          <Layers className="w-4 h-4" /> Saldos por Ministerio ({summary.ministryBalances.length})
        </button>
        <button
          onClick={() => setActiveTab("solicitudes")}
          className={cn(
            "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer",
            activeTab === "solicitudes"
              ? "bg-navy text-white shadow-xs"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200/60"
          )}
        >
          <ClipboardList className="w-4 h-4" /> Solicitudes
          {requests.filter((r) => r.status === "pending").length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-navy">
              {requests.filter((r) => r.status === "pending").length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("porcentajes")}
          className={cn(
            "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer",
            activeTab === "porcentajes"
              ? "bg-navy text-white shadow-xs"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200/60"
          )}
        >
          <Percent className="w-4 h-4" /> Reglas de Porcentajes & Calculadora
        </button>
      </div>

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 1: MOVIMIENTOS CONTABLES */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {activeTab === "movimientos" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar descripción, recibo..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>

              {/* Type Filter */}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
              >
                <option value="all">Todos los Tipos</option>
                <option value="income">Solo Ingresos (+)</option>
                <option value="expense">Solo Egresos (-)</option>
              </select>

              {/* Category Filter */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
              >
                <option value="all">Todas las Categorías</option>
                {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>

              {/* Ministry Filter */}
              <select
                value={ministryFilter}
                onChange={(e) => setMinistryFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
              >
                <option value="all">Todos los Destinos</option>
                <option value="general">Fondo General (Sin ministerio)</option>
                {ministries.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>

              {/* Campus Filter */}
              <select
                value={campusFilter}
                onChange={(e) => setCampusFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
              >
                <option value="all">Todos los Campus</option>
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    Campus {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Range Filter Row */}
            <form
              onSubmit={handleFilterSubmit}
              className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-gold" /> Rango de Corte:
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-gold/50"
              />
              <span className="text-xs text-gray-400">a</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-gray-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-gold/50"
              />
              <Button
                type="submit"
                size="sm"
                disabled={isFiltering}
                className="bg-navy text-white text-xs font-bold"
              >
                {isFiltering ? "Filtrando..." : "Aplicar Fechas"}
              </Button>
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                    setTimeout(() => reloadData(), 0);
                  }}
                  className="text-xs font-semibold text-gray-500 hover:text-navy underline cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </form>
          </div>

          {/* Transactions List */}
          {filteredTransactions.length === 0 ? (
            <Card className="p-10 text-center border border-gray-200/80 bg-white">
              <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-3">
                <FileText className="w-6 h-6 text-gray-400" />
              </div>
              <p className="font-bold text-navy text-sm">No se encontraron movimientos registrados</p>
              <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                Registra tu primera entrada o salida de dinero para comenzar a llevar el control financiero.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Button
                  onClick={() => openCreateTxModal({ type: "income" })}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Registrar Entrada
                </Button>
              </div>
            </Card>
          ) : (
            <div className="space-y-2">
              {/* Desktop Table View */}
              <div className="hidden lg:block bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50/80 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Tipo / Categoría</th>
                      <th className="px-4 py-3">Concepto / Descripción</th>
                      <th className="px-4 py-3">Destino / Ministerio</th>
                      <th className="px-4 py-3">Método / Folio</th>
                      <th className="px-4 py-3 text-right">Monto</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="px-4 py-3 font-medium text-gray-700 whitespace-nowrap">
                          {new Date(tx.date).toLocaleDateString("es-MX", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {tx.type === "income" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                                <ArrowUpRight className="w-3 h-3" /> Entrada
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/60">
                                <ArrowDownLeft className="w-3 h-3" /> Salida
                              </span>
                            )}
                            <span className="font-semibold text-navy">
                              {CATEGORY_LABELS[tx.category] || tx.category}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-navy max-w-xs truncate">
                          <p className="truncate font-semibold text-navy">{tx.description}</p>
                          {tx.responsible && (
                            <p className="text-[10px] text-gray-400">Resp: {tx.responsible}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-block px-2 py-0.5 rounded-lg text-[11px] font-semibold",
                              tx.ministryId
                                ? "bg-amber-50 text-amber-900 border border-amber-200/60"
                                : "bg-gray-100 text-gray-700"
                            )}
                          >
                            {tx.ministryName}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                          <p>{PAYMENT_METHODS[tx.paymentMethod] || tx.paymentMethod}</p>
                          {tx.receiptNumber && (
                            <p className="text-[10px] font-mono text-gray-400">
                              Folio: #{tx.receiptNumber}
                            </p>
                          )}
                          {tx.receiptUrl && (
                            <a
                              href={tx.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:underline mt-0.5"
                            >
                              <ExternalLink className="w-3 h-3" /> Ver Ticket
                            </a>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-sm whitespace-nowrap">
                          <span className={tx.type === "income" ? "text-emerald-700" : "text-rose-700"}>
                            {tx.type === "income" ? "+" : "-"}$
                            {Number(tx.amount).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openEditTxModal(tx)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-navy hover:bg-gray-100 cursor-pointer"
                              title="Editar movimiento"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteTx(tx.id)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Eliminar movimiento"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards View */}
              <div className="lg:hidden space-y-2.5">
                {filteredTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-4 bg-white rounded-2xl border border-gray-200/80 shadow-xs flex flex-col gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {tx.type === "income" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            <ArrowUpRight className="w-3 h-3" /> Entrada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/60">
                            <ArrowDownLeft className="w-3 h-3" /> Salida
                          </span>
                        )}
                        <span className="text-xs font-bold text-navy">
                          {CATEGORY_LABELS[tx.category] || tx.category}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "text-base font-black whitespace-nowrap",
                          tx.type === "income" ? "text-emerald-700" : "text-rose-700"
                        )}
                      >
                        {tx.type === "income" ? "+" : "-"}$
                        {Number(tx.amount).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-navy leading-snug">{tx.description}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-gray-500">
                        <span>{tx.ministryName}</span>
                        <span>•</span>
                        <span>
                          {new Date(tx.date).toLocaleDateString("es-MX", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        {tx.receiptNumber && (
                          <>
                            <span>•</span>
                            <span className="font-mono">#{tx.receiptNumber}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
                      <div className="flex items-center gap-2">
                        <span>{PAYMENT_METHODS[tx.paymentMethod] || tx.paymentMethod}</span>
                        {tx.receiptUrl && (
                          <a
                            href={tx.receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" /> Ticket
                          </a>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditTxModal(tx)}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-gray-100 text-navy hover:bg-gray-200"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => handleDeleteTx(tx.id)}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: SALDOS POR MINISTERIO */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {activeTab === "ministerios" && (
        <div className="space-y-4">
          <div className="bg-amber-50/70 border border-amber-200/70 p-4 rounded-2xl flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-gold/20 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 text-gold-dark" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-navy uppercase tracking-wider">
                Control de Fondos y Presupuestos por Ministerio
              </h3>
              <p className="text-xs text-gray-600 mt-0.5">
                Aquí puedes ver el monto exacto asignado a cada ministerio. Los líderes de cada ministerio tienen visibilidad de su propio saldo para planificar sus compras, actividades y eventos.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {summary.ministryBalances.map((m) => (
              <Card
                key={m.id}
                className="p-5 border border-gray-200/80 shadow-xs bg-white hover:border-gold/60 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-navy/5 flex items-center justify-center text-navy font-bold">
                      <Layers className="w-5 h-5 text-gold" />
                    </div>
                    <span
                      className={cn(
                        "px-2.5 py-1 rounded-full text-xs font-bold",
                        m.balance > 0
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200/60"
                          : m.balance < 0
                          ? "bg-rose-50 text-rose-800 border border-rose-200/60"
                          : "bg-gray-100 text-gray-600"
                      )}
                    >
                      {m.balance >= 0 ? "Fondo Positivo" : "Déficit"}
                    </span>
                  </div>

                  <h3 className="text-lg font-black text-navy mb-1">{m.name}</h3>
                  <p className="text-2xl font-black text-emerald-700 tracking-tight">
                    ${m.balance.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-[11px] text-gray-400 mt-0.5">Saldo Disponible</p>

                  <div className="mt-4 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-gray-400 block uppercase">Ingresos Asignados</span>
                      <span className="font-bold text-navy">
                        +${m.income.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 block uppercase">Gastos Ejercidos</span>
                      <span className="font-bold text-rose-600">
                        -${m.expense.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center gap-2">
                  <button
                    onClick={() => openCreateTxModal({ type: "income", ministryId: m.id })}
                    className="flex-1 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold text-center cursor-pointer transition-colors"
                  >
                    + Abonar
                  </button>
                  <button
                    onClick={() => openCreateTxModal({ type: "expense", ministryId: m.id })}
                    className="flex-1 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold text-center cursor-pointer transition-colors"
                  >
                    - Cargar Gasto
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* TAB: SOLICITUDES DE PRESUPUESTO Y REEMBOLSOS */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {activeTab === "solicitudes" && (
        <div className="space-y-4">
          <div className="bg-indigo-50/70 border border-indigo-200/70 p-4 rounded-2xl flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4 text-indigo-700" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-navy uppercase tracking-wider">
                Solicitudes de Líderes de Ministerio
              </h3>
              <p className="text-xs text-gray-600 mt-0.5">
                Al aprobar una solicitud de presupuesto o reembolso, se registra automáticamente la salida en tesorería y se descuenta del saldo disponible del ministerio.
              </p>
            </div>
          </div>

          {requests.length === 0 ? (
            <Card className="p-10 text-center border border-gray-200/80 bg-white">
              <p className="font-bold text-navy text-sm">No hay solicitudes registradas</p>
              <p className="text-xs text-gray-400 mt-1">
                Las solicitudes enviadas por los líderes desde su panel aparecerán aquí para su revisión.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <Card
                  key={req.id}
                  className="p-4 sm:p-5 border border-gray-200/80 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-navy/5 text-navy">
                        {req.ministryName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-700">
                        {req.requestType === "reembolso" ? "Reembolso" : "Presupuesto"}
                      </span>
                      {req.status === "pending" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                          Pendiente
                        </span>
                      )}
                      {req.status === "approved" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          Aprobada
                        </span>
                      )}
                      {req.status === "rejected" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-100 text-rose-800">
                          Rechazada
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-navy">{req.description}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span>Solicitó: <strong className="text-navy">{req.requestedByName}</strong></span>
                      <span>•</span>
                      <span>{CATEGORY_LABELS[req.category] || req.category}</span>
                      {req.createdAt && (
                        <>
                          <span>•</span>
                          <span>{new Date(req.createdAt).toLocaleDateString("es-MX")}</span>
                        </>
                      )}
                      {req.receiptUrl && (
                        <a
                          href={req.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 font-bold hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" /> Ver Comprobante
                        </a>
                      )}
                    </div>
                    {req.reviewNotes && (
                      <p className="text-[11px] text-gray-500 italic">Nota: {req.reviewNotes}</p>
                    )}
                  </div>

                  <div className="flex flex-col sm:items-end gap-2 shrink-0">
                    <p className="text-xl font-black text-navy">
                      ${Number(req.amount).toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                    </p>
                    {req.status === "pending" && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          disabled={reviewingId === req.id}
                          onClick={() => handleReviewRequest(req.id, "approved")}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Aprobar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={reviewingId === req.id}
                          onClick={() => handleReviewRequest(req.id, "rejected")}
                          className="text-rose-600 border-rose-200 hover:bg-rose-50 text-xs font-bold flex items-center gap-1"
                        >
                          <Ban className="w-3.5 h-3.5" /> Rechazar
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* TAB 3: REGLAS DE PORCENTAJE & CALCULADORA */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {activeTab === "porcentajes" && (
        <div className="space-y-6">
          {/* Header Action */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-lg font-black text-navy flex items-center gap-2">
                <Percent className="w-5 h-5 text-gold" /> Reglas de Distribución Porcentual
              </h2>
              <p className="text-xs text-gray-500">
                Define cómo se debe repartir una ofrenda o ingreso general entre misiones, construcción y los ministerios de la iglesia.
              </p>
            </div>
            <Button
              onClick={openCreateRuleModal}
              className="bg-navy hover:bg-navy/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4 text-gold" /> Nueva Regla de Porcentaje
            </Button>
          </div>

          {/* Interactive Calculator Section */}
          <Card className="p-5 sm:p-6 border border-gold/40 bg-gradient-to-br from-amber-50/50 via-white to-amber-50/20 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Calculator className="w-5 h-5 text-gold-dark" />
              <h3 className="font-extrabold text-navy text-sm uppercase tracking-wider">
                Calculadora de Reparto Porcentual
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end mb-6">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                  Monto Total a Distribuir (Ej. Ofrenda del Domingo)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-black text-navy text-base">
                    $
                  </span>
                  <input
                    type="number"
                    value={calculatorAmount}
                    onChange={(e) => setCalculatorAmount(e.target.value)}
                    placeholder="10000"
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-300 font-black text-base text-navy focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
                  />
                </div>
              </div>
              <div>
                <span className="block text-[11px] text-gray-500 mb-1 font-semibold">
                  Porcentaje Total Comprometido:
                </span>
                <div className="px-3 py-2 rounded-xl bg-navy text-white text-sm font-black flex items-center justify-between">
                  <span>{calculatorResults.totalPercentage}%</span>
                  <span className="text-[11px] text-gold font-normal">
                    {100 - calculatorResults.totalPercentage}% Fondo General
                  </span>
                </div>
              </div>
            </div>

            {/* Calculated Breakdown Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {calculatorResults.breakdown.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-xs font-bold text-navy truncate">{r.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                      {r.percentage}%
                    </span>
                  </div>
                  <p className="text-lg font-black text-emerald-700">
                    ${r.calculatedAmount.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {r.ministryId ? ministryMap.get(r.ministryId) : "Fondo Destinado"}
                  </p>
                </div>
              ))}

              {/* Remainder for General Fund */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/70 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-xs font-bold text-indigo-950 truncate">Fondo General (Restante)</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-200 text-indigo-900">
                    {Math.max(0, 100 - calculatorResults.totalPercentage)}%
                  </span>
                </div>
                <p className="text-lg font-black text-indigo-900">
                  ${calculatorResults.remainingForGeneral.toLocaleString("es-MX", { minimumFractionDigits: 2 })}
                </p>
                <p className="text-[10px] text-indigo-700/80 mt-0.5">Operación general de la iglesia</p>
              </div>
            </div>
          </Card>

          {/* List of active rules */}
          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-navy text-sm">Reglas Activas en el Sistema</h3>
              <span className="text-xs text-gray-500">{rules.length} regla(s) registradas</span>
            </div>
            {rules.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                Aún no has configurado reglas de porcentaje. Crea una para automatizar la distribución de ofrendas.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/50 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-navy text-sm">{rule.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-black bg-gold/20 text-navy border border-gold/40">
                          {rule.percentage}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Destino:{" "}
                        <span className="font-semibold text-gray-700">
                          {rule.ministryId ? ministryMap.get(rule.ministryId) : "Fondo General"}
                        </span>
                        {rule.campusId && (
                          <>
                            {" "}• Campus:{" "}
                            <span className="font-semibold text-gray-700">
                              {campusMap.get(rule.campusId)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        onClick={() => openEditRuleModal(rule)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-navy hover:bg-gray-100 cursor-pointer"
                        title="Editar regla"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Eliminar regla"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* MODAL: REGISTRAR / EDITAR MOVIMIENTO */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {isTxModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-gray-100 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
              <div>
                <h3 className="text-lg font-black text-navy flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-gold" />
                  {editingTx ? "Editar Movimiento" : "Nuevo Movimiento Contable"}
                </h3>
                <p className="text-xs text-gray-500">
                  {editingTx ? "Modifica los datos del registro" : "Registra un ingreso o egreso en tesorería"}
                </p>
              </div>
              <button
                onClick={() => setIsTxModalOpen(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-navy hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTransaction} className="space-y-4">
              {/* Type Switcher */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                  Tipo de Operación
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTxFormData((prev) => ({ ...prev, type: "income" }))}
                    className={cn(
                      "py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border",
                      txFormData.type === "income"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                    )}
                  >
                    <ArrowUpRight className="w-4 h-4" /> Entrada (Ingreso)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxFormData((prev) => ({ ...prev, type: "expense" }))}
                    className={cn(
                      "py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border",
                      txFormData.type === "expense"
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                    )}
                  >
                    <ArrowDownLeft className="w-4 h-4" /> Salida (Gasto)
                  </button>
                </div>
              </div>

              {/* Amount & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Monto ($ MXN) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-black text-navy">$</span>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={txFormData.amount}
                      onChange={(e) => setTxFormData((prev) => ({ ...prev, amount: e.target.value }))}
                      placeholder="0.00"
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-navy focus:outline-none focus:ring-2 focus:ring-gold/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={txFormData.date}
                    onChange={(e) => setTxFormData((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-navy focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
                  />
                </div>
              </div>

              {/* Category & Payment Method */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={txFormData.category}
                    onChange={(e) => setTxFormData((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-navy focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Método de Pago
                  </label>
                  <select
                    value={txFormData.paymentMethod}
                    onChange={(e) => setTxFormData((prev) => ({ ...prev, paymentMethod: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-navy focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
                  >
                    {Object.entries(PAYMENT_METHODS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Ministry (Budget allocation) */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Ministerio Destino / Cuenta
                </label>
                <select
                  value={txFormData.ministryId}
                  onChange={(e) => setTxFormData((prev) => ({ ...prev, ministryId: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-navy focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
                >
                  <option value="">Fondo General de la Iglesia (Sin asignar a ministerio)</option>
                  {ministries.map((m) => (
                    <option key={m.id} value={m.id}>
                      Ministerio: {m.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Concepto / Descripción *
                </label>
                <textarea
                  required
                  rows={2}
                  value={txFormData.description}
                  onChange={(e) => setTxFormData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Ej. Ofrenda del culto general / Compra de cables de audio..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50 resize-none"
                />
              </div>

              {/* Responsible & Receipt */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Entregado por / Responsable
                  </label>
                  <input
                    type="text"
                    value={txFormData.responsible}
                    onChange={(e) => setTxFormData((prev) => ({ ...prev, responsible: e.target.value }))}
                    placeholder="Ej. Hno. Juan Pérez"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    No. Recibo / Folio / Factura
                  </label>
                  <input
                    type="text"
                    value={txFormData.receiptNumber}
                    onChange={(e) => setTxFormData((prev) => ({ ...prev, receiptNumber: e.target.value }))}
                    placeholder="Ej. REC-2026-0042"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gold/50"
                  />
                </div>
              </div>

              {/* Receipt / Ticket File Upload */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Foto de Ticket / Comprobante PDF (Opcional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-navy cursor-pointer transition-colors">
                    {isUploadingReceipt ? (
                      <Loader2 className="w-4 h-4 animate-spin text-gold" />
                    ) : (
                      <Upload className="w-4 h-4 text-gold-dark" />
                    )}
                    {isUploadingReceipt ? "Subiendo..." : "Adjuntar Archivo"}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleReceiptFileChange}
                      disabled={isUploadingReceipt}
                      className="hidden"
                    />
                  </label>
                  {txFormData.receiptUrl && (
                    <div className="flex items-center gap-2 text-xs">
                      <a
                        href={txFormData.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Comprobante adjunto
                      </a>
                      <button
                        type="button"
                        onClick={() => setTxFormData((prev) => ({ ...prev, receiptUrl: "" }))}
                        className="text-rose-600 hover:underline font-semibold cursor-pointer"
                      >
                        Quitar
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Automatic percentage distribution checkbox (Only for income) */}
              {!editingTx && txFormData.type === "income" && rules.length > 0 && (
                <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-amber-200 bg-amber-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={txFormData.applyPercentageSplit}
                    onChange={(e) =>
                      setTxFormData((prev) => ({ ...prev, applyPercentageSplit: e.target.checked }))
                    }
                    className="mt-0.5 w-4 h-4 text-gold rounded"
                  />
                  <div>
                    <p className="text-xs font-bold text-navy flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-gold" /> Distribuir porcentajes automáticamente
                    </p>
                    <p className="text-[11px] text-gray-600 mt-0.5">
                      Reparte este ingreso inmediatamente a los ministerios y fondos correspondientes según las reglas activas ({rules.map(r => `${r.name}: ${r.percentage}%`).join(", ")}).
                    </p>
                  </div>
                </label>
              )}

              {/* Actions */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsTxModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-navy hover:bg-navy/90 text-white font-bold"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-gold" /> Guardando...
                    </span>
                  ) : editingTx ? (
                    "Guardar Cambios"
                  ) : (
                    "Registrar Movimiento"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────── */}
      {/* MODAL: CREAR / EDITAR REGLA DE PORCENTAJE */}
      {/* ────────────────────────────────────────────────────────────────────────── */}
      {isRuleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-gray-100 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
              <div>
                <h3 className="text-lg font-black text-navy flex items-center gap-2">
                  <Percent className="w-5 h-5 text-gold" />
                  {editingRule ? "Editar Regla" : "Nueva Regla de Porcentaje"}
                </h3>
                <p className="text-xs text-gray-500">
                  Establece un porcentaje para destinar fondos automáticamente
                </p>
              </div>
              <button
                onClick={() => setIsRuleModalOpen(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-navy hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Nombre de la Regla / Fondo *
                </label>
                <input
                  type="text"
                  required
                  value={ruleFormData.name}
                  onChange={(e) => setRuleFormData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Ej. Fondo de Misiones / Danza / Reserva Edificio"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Porcentaje asignado (%) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="100"
                    required
                    value={ruleFormData.percentage}
                    onChange={(e) => setRuleFormData((prev) => ({ ...prev, percentage: e.target.value }))}
                    placeholder="10"
                    className="w-full px-3 py-2.5 pr-8 rounded-xl border border-gray-200 text-sm font-bold text-navy focus:outline-none focus:ring-2 focus:ring-gold/50"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-bold text-gray-400 text-sm">
                    %
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Ministerio Vinculado (Opcional)
                </label>
                <select
                  value={ruleFormData.ministryId}
                  onChange={(e) => setRuleFormData((prev) => ({ ...prev, ministryId: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-navy focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
                >
                  <option value="">Fondo Especial / Sin ministerio directo</option>
                  {ministries.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsRuleModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-navy hover:bg-navy/90 text-white font-bold"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-gold" /> Guardando...
                    </span>
                  ) : editingRule ? (
                    "Guardar Regla"
                  ) : (
                    "Crear Regla"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
