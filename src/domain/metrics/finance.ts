/**
 * DRE gerencial por competência, fluxo de caixa e contas — docs/planejamento.md §6.2 e §6.4.
 */
import { addDays, inPeriod, monthEnd, monthPeriod } from "../dates";
import type { Cents, DataSet, Expense, ExpenseCategory, ISODate, Payable, Period, Receivable } from "../types";
import {
  costAdjustments,
  idx,
  priorCancellations,
  reversalCost,
  saleCost,
  saleTax,
  sum,
  validSales,
} from "./core";

/** Despesas variáveis de venda não capitalizadas. */
const VARIABLE_SALE_CATEGORIES: ExpenseCategory[] = ["preparacao_entrega", "garantia", "taxas_financeiras"];

export function isVariableSaleExpense(e: Expense): boolean {
  return !e.capitalized && VARIABLE_SALE_CATEGORIES.includes(e.category);
}

/** Despesas operacionais (fixas/indiretas e perdas), excluindo capitalizadas e variáveis de venda. */
export function isOperatingExpense(e: Expense): boolean {
  return !e.capitalized && !isVariableSaleExpense(e);
}

export interface Dre {
  period: Period;
  grossSales: Cents;
  additionalRevenue: Cents;
  grossRevenue: Cents; // FB
  cancellations: Cents;
  taxes: Cents;
  netRevenue: Cents; // RL
  cogs: Cents; // CVV (inclui ajustes, deduz reversões)
  cogsAdjustments: Cents;
  grossProfit: Cents; // LB
  commissions: Cents;
  financeFees: Cents;
  otherVariable: Cents;
  variableExpenses: Cents;
  contribution: Cents; // MC
  operatingExpenses: Cents;
  operatingProfit: Cents; // LO
  incomeTax: Cents;
  result: Cents; // RLGE
  grossMargin: number | null;
  resultMargin: number | null;
  unitsSold: number;
  unitsCanceledPrior: number;
}

export function dre(ds: DataSet, p: Period): Dre {
  const valid = validSales(ds, p);
  const prior = priorCancellations(ds, p);
  const grossSales = sum(valid.map((s) => s.price));
  const revenues = ds.revenues.filter((r) => inPeriod(r.competence, p));
  const additionalRevenue = sum(revenues.map((r) => r.amount));
  const grossRevenue = grossSales + additionalRevenue;
  const cancellations = sum(prior.map((s) => s.price));
  const taxes =
    sum(valid.map((s) => saleTax(ds, s))) -
    sum(prior.map((s) => saleTax(ds, s))) +
    Math.round(additionalRevenue * ds.params.additionalRevenueTaxRate);
  const netRevenue = grossRevenue - cancellations - taxes;
  const adjustments = sum(costAdjustments(ds, p).map((e) => e.amount));
  const cogs = sum(valid.map((s) => saleCost(ds, s))) + adjustments - sum(prior.map((s) => reversalCost(ds, s, p)));
  const grossProfit = netRevenue - cogs;
  const commissions = sum(ds.commissions.filter((c) => inPeriod(c.competence, p)).map((c) => c.amount));
  const financeFees = sum(valid.map((s) => s.financeFee)) - sum(prior.map((s) => s.financeFee));
  const expensesInP = ds.expenses.filter((e) => e.status === "ativa" && inPeriod(e.competence, p));
  const otherVariable = sum(expensesInP.filter(isVariableSaleExpense).map((e) => e.amount));
  const variableExpenses = commissions + financeFees + otherVariable;
  const contribution = grossProfit - variableExpenses;
  const operatingExpenses = sum(expensesInP.filter(isOperatingExpense).map((e) => e.amount));
  const operatingProfit = contribution - operatingExpenses;
  const incomeTax = Math.round(Math.max(0, operatingProfit) * ds.params.incomeTaxRate);
  const result = operatingProfit - incomeTax;
  return {
    period: p,
    grossSales,
    additionalRevenue,
    grossRevenue,
    cancellations,
    taxes,
    netRevenue,
    cogs,
    cogsAdjustments: adjustments,
    grossProfit,
    commissions,
    financeFees,
    otherVariable,
    variableExpenses,
    contribution,
    operatingExpenses,
    operatingProfit,
    incomeTax,
    result,
    grossMargin: grossRevenue ? grossProfit / grossRevenue : null,
    resultMargin: grossRevenue ? result / grossRevenue : null,
    unitsSold: valid.length - prior.length,
    unitsCanceledPrior: prior.length,
  };
}

/** DRE mês a mês (série para gráficos). */
export function dreByMonth(ds: DataSet, months: string[]): Dre[] {
  return months.map((m) => {
    const p = monthPeriod(m);
    return dre(ds, { start: p.start, end: p.end > ds.params.referenceDate ? ds.params.referenceDate : p.end });
  });
}

/** Despesas por categoria em P (competência), todas as ativas. */
export function expensesByCategory(ds: DataSet, p: Period): { category: ExpenseCategory; amount: Cents; count: number }[] {
  const map = new Map<ExpenseCategory, { amount: number; count: number }>();
  for (const e of ds.expenses) {
    if (e.status !== "ativa" || !inPeriod(e.competence, p)) continue;
    const cur = map.get(e.category) ?? { amount: 0, count: 0 };
    cur.amount += e.amount;
    cur.count += 1;
    map.set(e.category, cur);
  }
  return [...map.entries()].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.amount - a.amount);
}

/** Rateio de despesas operacionais do mês por veículo vendido (critério padrão §6.3). */
export function allocationPerVehicle(ds: DataSet, month: string): Cents {
  const p = monthPeriod(month);
  const d = dre(ds, p);
  return d.unitsSold > 0 ? Math.round(d.operatingExpenses / d.unitsSold) : 0;
}

// ---------- Contas a receber / pagar ----------

export function receivedOf(ds: DataSet, r: Receivable, upTo?: ISODate): Cents {
  return sum(ds.receipts.filter((x) => x.receivableId === r.id && (!upTo || x.date <= upTo)).map((x) => x.amount));
}

export function paidOf(ds: DataSet, p: Payable, upTo?: ISODate): Cents {
  return sum(ds.payments.filter((x) => x.payableId === p.id && (!upTo || x.date <= upTo)).map((x) => x.amount));
}

export type OpenState = "quitada" | "aberta" | "parcial" | "vencida" | "cancelada";

export function receivableState(ds: DataSet, r: Receivable, at: ISODate): { open: Cents; state: OpenState; daysLate: number } {
  if (r.canceled) return { open: 0, state: "cancelada", daysLate: 0 };
  const got = receivedOf(ds, r, at);
  const open = Math.max(0, r.amount - got);
  if (open === 0) return { open, state: "quitada", daysLate: 0 };
  const late = r.dueDate < at ? Math.round((Date.parse(at) - Date.parse(r.dueDate)) / 86_400_000) : 0;
  return { open, state: late > 0 ? "vencida" : got > 0 ? "parcial" : "aberta", daysLate: late };
}

export function payableState(ds: DataSet, p: Payable, at: ISODate): { open: Cents; state: OpenState; daysLate: number } {
  if (p.canceled) return { open: 0, state: "cancelada", daysLate: 0 };
  const paid = paidOf(ds, p, at);
  const open = Math.max(0, p.amount - paid);
  if (open === 0) return { open, state: "quitada", daysLate: 0 };
  const late = p.dueDate < at ? Math.round((Date.parse(at) - Date.parse(p.dueDate)) / 86_400_000) : 0;
  return { open, state: late > 0 ? "vencida" : paid > 0 ? "parcial" : "aberta", daysLate: late };
}

export function receivablesSummary(ds: DataSet, at: ISODate) {
  let open = 0;
  let overdue = 0;
  let overdue15 = 0;
  let countOverdue = 0;
  for (const r of ds.receivables) {
    const st = receivableState(ds, r, at);
    open += st.open;
    if (st.state === "vencida") {
      overdue += st.open;
      countOverdue += 1;
      if (st.daysLate > 15) overdue15 += st.open;
    }
  }
  return { open, overdue, overdue15, countOverdue };
}

export function payablesSummary(ds: DataSet, at: ISODate) {
  let open = 0;
  let overdue = 0;
  let countOverdue = 0;
  for (const p of ds.payables) {
    const st = payableState(ds, p, at);
    open += st.open;
    if (st.state === "vencida") {
      overdue += st.open;
      countOverdue += 1;
    }
  }
  return { open, overdue, countOverdue };
}

// ---------- Caixa ----------

export function cashBalance(ds: DataSet, at: ISODate): Cents {
  const inflow = sum(ds.receipts.filter((r) => r.date <= at && r.date >= ds.params.initialCashDate).map((r) => r.amount));
  const outflow = sum(ds.payments.filter((p) => p.date <= at && p.date >= ds.params.initialCashDate).map((p) => p.amount));
  return ds.params.initialCash + inflow - outflow;
}

export function cashFlow(ds: DataSet, p: Period) {
  const inflow = sum(ds.receipts.filter((r) => inPeriod(r.date, p)).map((r) => r.amount));
  const outflow = sum(ds.payments.filter((x) => inPeriod(x.date, p)).map((x) => x.amount));
  return { inflow, outflow, net: inflow - outflow, opening: cashBalance(ds, addDays(p.start, -1)), closing: cashBalance(ds, p.end) };
}

/** Fluxo realizado mês a mês. */
export function cashFlowByMonth(ds: DataSet, months: string[]) {
  return months.map((m) => {
    const p = monthPeriod(m);
    const end = p.end > ds.params.referenceDate ? ds.params.referenceDate : p.end;
    return { month: m, ...cashFlow(ds, { start: p.start, end }) };
  });
}

/** Fluxo projetado: saldo atual + a receber − a pagar, por semana de vencimento (vencidos entram na 1ª semana). */
export function projectedCash(ds: DataSet, from: ISODate, weeks = 8) {
  const buckets = Array.from({ length: weeks }, (_, i) => ({
    start: addDays(from, i * 7 + 1),
    end: addDays(from, i * 7 + 7),
    inflow: 0,
    outflow: 0,
    balance: 0,
  }));
  for (const r of ds.receivables) {
    const st = receivableState(ds, r, from);
    if (st.open <= 0) continue;
    const b = buckets.find((x) => r.dueDate <= x.end) ;
    if (b) b.inflow += st.open;
  }
  for (const p of ds.payables) {
    const st = payableState(ds, p, from);
    if (st.open <= 0) continue;
    const b = buckets.find((x) => p.dueDate <= x.end);
    if (b) b.outflow += st.open;
  }
  let bal = cashBalance(ds, from);
  for (const b of buckets) {
    bal += b.inflow - b.outflow;
    b.balance = bal;
  }
  return { opening: cashBalance(ds, from), buckets };
}

/** Rentabilidade por dimensão (marca, modelo, categoria, vendedor) sobre vendas válidas. */
export function profitabilityBy(ds: DataSet, p: Period, dim: "brand" | "model" | "category" | "origin") {
  const ix = idx(ds);
  const map = new Map<string, { key: string; units: number; revenue: number; grossProfit: number; cost: number }>();
  for (const s of validSales(ds, p)) {
    const v = ix.vehicle.get(s.vehicleId);
    if (!v) continue;
    const key =
      dim === "brand" ? v.brand : dim === "model" ? `${v.brand} ${v.model}` : dim === "category" ? v.category : v.acquisitionOrigin;
    const cur = map.get(key) ?? { key, units: 0, revenue: 0, grossProfit: 0, cost: 0 };
    const cost = saleCost(ds, s);
    cur.units += 1;
    cur.revenue += s.price;
    cur.cost += cost;
    cur.grossProfit += s.price - saleTax(ds, s) - cost;
    map.set(key, cur);
  }
  return [...map.values()]
    .map((r) => ({ ...r, margin: r.revenue ? r.grossProfit / r.revenue : null, avgProfit: r.units ? r.grossProfit / r.units : 0 }))
    .sort((a, b) => b.grossProfit - a.grossProfit);
}

export function monthEndOf(month: string): ISODate {
  return monthEnd(`${month}-01`);
}
