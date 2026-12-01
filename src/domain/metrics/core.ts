/**
 * Núcleo das métricas: índices, custo do veículo, tributo estimado, validade de vendas
 * e demonstrativo por veículo. Fórmulas conforme docs/planejamento.md §6.
 */
import { addDays, inPeriod } from "../dates";
import type { Cents, DataSet, Expense, ID, ISODate, Movement, Period, Sale, Vehicle, VehicleStatus } from "../types";

export interface Index {
  vehicle: Map<ID, Vehicle>;
  expensesByVehicle: Map<ID, Expense[]>;
  movementsByVehicle: Map<ID, Movement[]>;
  salesByVehicle: Map<ID, Sale[]>;
  sale: Map<ID, Sale>;
}

const cache = new WeakMap<DataSet, Index>();

/** Índices memoizados por instância de DataSet (a store é imutável). */
export function idx(ds: DataSet): Index {
  const hit = cache.get(ds);
  if (hit) return hit;
  const vehicle = new Map(ds.vehicles.map((v) => [v.id, v]));
  const expensesByVehicle = new Map<ID, Expense[]>();
  for (const e of ds.expenses) {
    if (!e.vehicleId) continue;
    const list = expensesByVehicle.get(e.vehicleId) ?? [];
    list.push(e);
    expensesByVehicle.set(e.vehicleId, list);
  }
  const movementsByVehicle = new Map<ID, Movement[]>();
  for (const m of ds.movements) {
    const list = movementsByVehicle.get(m.vehicleId) ?? [];
    list.push(m);
    movementsByVehicle.set(m.vehicleId, list);
  }
  for (const list of movementsByVehicle.values()) list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const salesByVehicle = new Map<ID, Sale[]>();
  for (const s of ds.sales) {
    const list = salesByVehicle.get(s.vehicleId) ?? [];
    list.push(s);
    salesByVehicle.set(s.vehicleId, list);
  }
  const out: Index = { vehicle, expensesByVehicle, movementsByVehicle, salesByVehicle, sale: new Map(ds.sales.map((s) => [s.id, s])) };
  cache.set(ds, out);
  return out;
}

export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
export const pct = (num: number, den: number): number | null => (den === 0 ? null : num / den);

/** Despesas ativas capitalizadas (compõem o CTV) com competência até `upTo` (inclusive). */
export function capitalizedExpenses(ds: DataSet, vehicleId: ID, upTo?: ISODate): Expense[] {
  return (idx(ds).expensesByVehicle.get(vehicleId) ?? []).filter(
    (e) => e.status === "ativa" && e.capitalized && (!upTo || e.competence <= upTo),
  );
}

/** Custo total do veículo (CTV) = aquisição + despesas diretas capitalizadas até a data. */
export function vehicleCost(ds: DataSet, v: Vehicle, upTo?: ISODate): Cents {
  return v.acquisitionCost + sum(capitalizedExpenses(ds, v.id, upTo).map((e) => e.amount));
}

/** CTV na data da venda. */
export function saleCost(ds: DataSet, s: Sale): Cents {
  const v = idx(ds).vehicle.get(s.vehicleId);
  return v ? vehicleCost(ds, v, s.date) : 0;
}

/** Tributo estimado = alíquota × max(0, preço efetivo − custo de aquisição) — DT-08. */
export function saleTax(ds: DataSet, s: Sale): Cents {
  const v = idx(ds).vehicle.get(s.vehicleId);
  if (!v) return 0;
  return Math.round(ds.params.saleTaxRate * Math.max(0, s.price - v.acquisitionCost));
}

/** Ganho bruto antes de tributos (RB − CTV): base da comissão (RN-11). */
export function saleGainBeforeTax(ds: DataSet, s: Sale): Cents {
  return s.price - saleCost(ds, s);
}

/** Lucro bruto da venda (LB) = RL − CTV = preço − tributo − CTV. */
export function saleGrossProfit(ds: DataSet, s: Sale): Cents {
  return s.price - saleTax(ds, s) - saleCost(ds, s);
}

/** Comissão da venda inteira (RN-11): taxa × ganho, mínimo fixo, zero se ganho ≤ 0. */
export function commissionForGain(ds: DataSet, gain: Cents): Cents {
  if (gain <= 0) return 0;
  return Math.max(ds.params.commissionMin, Math.round(gain * ds.params.commissionRate));
}

/** Venda válida em P: data em P e (válida ou cancelada depois do fim de P) — §6.2. */
export function isValidIn(s: Sale, p: Period): boolean {
  return inPeriod(s.date, p) && (s.status === "valida" || (!!s.canceledAt && s.canceledAt > p.end));
}

/** A venda é válida (não cancelada) na data D. */
export function isValidAt(s: Sale, d: ISODate): boolean {
  return s.date <= d && (s.status === "valida" || (!!s.canceledAt && s.canceledAt > d));
}

export function validSales(ds: DataSet, p: Period): Sale[] {
  return ds.sales.filter((s) => isValidIn(s, p));
}

/** Cancelamentos/devoluções em P de vendas reconhecidas antes de P (geram reversão). */
export function priorCancellations(ds: DataSet, p: Period): Sale[] {
  return ds.sales.filter((s) => s.status !== "valida" && inPeriod(s.canceledAt, p) && s.date < p.start);
}

/** CTV revertido no cancelamento de período anterior: custo reconhecido até o dia anterior a P. */
export function reversalCost(ds: DataSet, s: Sale, p: Period): Cents {
  const v = idx(ds).vehicle.get(s.vehicleId);
  return v ? vehicleCost(ds, v, addDays(p.start, -1)) : 0;
}

/** Ajustes de custo de veículos vendidos (RN-07): despesas capitalizadas após a venda. */
export function costAdjustments(ds: DataSet, p: Period): Expense[] {
  const ix = idx(ds);
  return ds.expenses.filter((e) => {
    if (e.status !== "ativa" || !e.capitalized || !e.vehicleId || !inPeriod(e.competence, p)) return false;
    return (ix.salesByVehicle.get(e.vehicleId) ?? []).some(
      (s) => s.date < e.competence && (s.status === "valida" || (!!s.canceledAt && s.canceledAt > p.end)),
    );
  });
}

/** Status do veículo na data/hora (pelo log de movimentações). */
export function statusAt(ds: DataSet, vehicleId: ID, at: string): VehicleStatus | undefined {
  const list = idx(ds).movementsByVehicle.get(vehicleId) ?? [];
  let st: VehicleStatus | undefined;
  for (const m of list) {
    if (m.at.slice(0, at.length) > at) break;
    if (m.toStatus) st = m.toStatus;
  }
  return st;
}

export interface StatementLine {
  key: string;
  label: string;
  value: Cents;
  kind: "base" | "minus" | "total" | "info";
  note?: string;
}

/** Demonstrativo financeiro do veículo (§6.3). Para veículo não vendido, projeta a preço anunciado. */
export function vehicleStatement(ds: DataSet, vehicleId: ID, fixedAllocation?: Cents) {
  const ix = idx(ds);
  const v = ix.vehicle.get(vehicleId);
  if (!v) return null;
  const sale = (ix.salesByVehicle.get(vehicleId) ?? []).find((s) => s.status === "valida");
  const upTo = sale?.date;
  const expenses = capitalizedExpenses(ds, vehicleId, upTo);
  const ctv = v.acquisitionCost + sum(expenses.map((e) => e.amount));
  const projected = !sale;
  const price = sale ? sale.price : v.listPrice;
  const tax = Math.round(ds.params.saleTaxRate * Math.max(0, price - v.acquisitionCost));
  const rl = price - tax;
  const lb = rl - ctv;
  const gain = price - ctv;
  const commissions = sale
    ? sum(ds.commissions.filter((c) => c.saleId === sale.id).map((c) => c.amount))
    : commissionForGain(ds, gain);
  const fee = sale ? sale.financeFee : 0;
  const deliveryCosts = sale
    ? sum((ix.expensesByVehicle.get(vehicleId) ?? []).filter((e) => e.status === "ativa" && !e.capitalized && e.saleId === sale.id).map((e) => e.amount))
    : 0;
  const mc = lb - commissions - fee - deliveryCosts;
  const alloc = fixedAllocation ?? 0;
  const result = mc - alloc;
  const adjustments = sale ? capitalizedExpenses(ds, vehicleId).filter((e) => e.competence > sale.date) : [];
  const lines: StatementLine[] = [
    { key: "ca", label: "Custo de aquisição", value: v.acquisitionCost, kind: "base" },
    ...expenses.map((e) => ({ key: e.id, label: `+ ${e.description}`, value: e.amount, kind: "info" as const, note: e.competence })),
    { key: "ctv", label: "Custo total do veículo (CTV)", value: ctv, kind: "total" },
    { key: "rb", label: projected ? "Receita bruta projetada (preço anunciado)" : "Receita bruta da venda", value: price, kind: "base" },
    { key: "tax", label: "(−) Tributos estimados", value: tax, kind: "minus", note: `${(ds.params.saleTaxRate * 100).toFixed(0)}% × (preço − aquisição)` },
    { key: "rl", label: "Receita líquida", value: rl, kind: "total" },
    { key: "lb", label: "Lucro bruto comercial", value: lb, kind: "total", note: "RL − CTV" },
    { key: "com", label: projected ? "(−) Comissão estimada" : "(−) Comissão", value: commissions, kind: "minus" },
    { key: "fee", label: "(−) Taxas financeiras da venda", value: fee, kind: "minus" },
    { key: "del", label: "(−) Preparação de entrega", value: deliveryCosts, kind: "minus" },
    { key: "mc", label: "Resultado após despesas variáveis (MC)", value: mc, kind: "total" },
    { key: "alloc", label: "(−) Rateio de despesas indiretas", value: alloc, kind: "minus", note: "rateio explícito" },
    { key: "rlge", label: "Resultado líquido gerencial estimado", value: result, kind: "total", note: "estimativa gerencial, antes de IRPJ/CSLL" },
  ];
  return {
    vehicle: v,
    sale,
    projected,
    ctv,
    price,
    tax,
    rl,
    grossProfit: lb,
    gainBeforeTax: gain,
    grossMargin: price ? lb / price : null,
    markup: ctv ? gain / ctv : null,
    contribution: mc,
    result,
    resultMargin: price ? result / price : null,
    adjustments,
    lines,
  };
}
