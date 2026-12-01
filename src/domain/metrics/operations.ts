/**
 * Estoque, CRM, equipe e alertas — docs/planejamento.md §5 e §6.4.
 */
import { addDays, daysBetween, inPeriod, lastMonths, monthEnd, monthKey, monthPeriod } from "../dates";
import { STOCK_STATUSES } from "../status";
import type { Cents, DataSet, ID, ISODate, Lead, LeadOrigin, Period, Sale, Vehicle } from "../types";
import {
  commissionForGain,
  idx,
  isValidAt,
  priorCancellations,
  saleCost,
  saleGrossProfit,
  saleTax,
  statusAt,
  sum,
  validSales,
  vehicleCost,
} from "./core";
import { payablesSummary, receivablesSummary } from "./finance";

// ---------------- Estoque ----------------

/** Veículos em estoque na data (status reconstruído pelo log de movimentações). */
export function stockAt(ds: DataSet, d: ISODate): Vehicle[] {
  const ref = ds.params.referenceDate;
  if (d >= ref) return ds.vehicles.filter((v) => STOCK_STATUSES.includes(v.status));
  return ds.vehicles.filter((v) => {
    if (v.acquisitionDate > d) return false;
    const st = statusAt(ds, v.id, d);
    return !!st && STOCK_STATUSES.includes(st);
  });
}

export function ageDays(ds: DataSet, v: Vehicle, d?: ISODate): number {
  return daysBetween(v.acquisitionDate, d ?? ds.params.referenceDate);
}

export type AgeBand = "0-30" | "31-60" | "61-90" | ">90";
export function ageBand(days: number): AgeBand {
  return days <= 30 ? "0-30" : days <= 60 ? "31-60" : days <= 90 ? "61-90" : ">90";
}

export interface StockRow {
  vehicle: Vehicle;
  cost: Cents;
  age: number;
  band: AgeBand;
  projectedProfit: Cents;
  projectedMargin: number | null;
  pessimisticProfit: Cents;
  carryingCost: Cents;
}

export function stockRow(ds: DataSet, v: Vehicle, d?: ISODate): StockRow {
  const at = d ?? ds.params.referenceDate;
  const cost = vehicleCost(ds, v, at);
  const age = ageDays(ds, v, at);
  const tax = (price: number) => Math.round(ds.params.saleTaxRate * Math.max(0, price - v.acquisitionCost));
  const projectedProfit = v.listPrice - tax(v.listPrice) - cost;
  const pessimisticProfit = v.minPrice - tax(v.minPrice) - cost;
  const carryingCost = Math.round((cost * ds.params.carryingRateMonthly * age) / 30);
  return {
    vehicle: v,
    cost,
    age,
    band: ageBand(age),
    projectedProfit,
    projectedMargin: v.listPrice ? projectedProfit / v.listPrice : null,
    pessimisticProfit,
    carryingCost,
  };
}

export function inventorySummary(ds: DataSet, d?: ISODate) {
  const at = d ?? ds.params.referenceDate;
  const rows = stockAt(ds, at).map((v) => stockRow(ds, v, at));
  const invested = sum(rows.map((r) => r.cost));
  const potential = sum(rows.map((r) => r.vehicle.listPrice));
  const bands: Record<AgeBand, number> = { "0-30": 0, "31-60": 0, "61-90": 0, ">90": 0 };
  for (const r of rows) bands[r.band] += 1;
  const byStatus = new Map<string, number>();
  for (const r of rows) byStatus.set(r.vehicle.status, (byStatus.get(r.vehicle.status) ?? 0) + 1);
  return {
    rows,
    count: rows.length,
    available: rows.filter((r) => r.vehicle.status === "disponivel").length,
    reserved: rows.filter((r) => r.vehicle.status === "reservado").length,
    inPrep: rows.filter((r) => ["em_preparacao", "em_manutencao", "aguardando_documentacao"].includes(r.vehicle.status)).length,
    invested,
    potential,
    projectedProfit: sum(rows.map((r) => r.projectedProfit)),
    pessimisticProfit: sum(rows.map((r) => r.pessimisticProfit)),
    carryingCost: sum(rows.map((r) => r.carryingCost)),
    avgAge: rows.length ? sum(rows.map((r) => r.age)) / rows.length : 0,
    bands,
    byStatus,
  };
}

/** Dias de estoque = estoque ÷ (vendas válidas líquidas dos últimos 30 dias ÷ 30). */
export function daysSupply(ds: DataSet, d?: ISODate): number | null {
  const at = d ?? ds.params.referenceDate;
  const p = { start: addDays(at, -29), end: at };
  const sold = validSales(ds, p).length - priorCancellations(ds, p).length;
  if (sold <= 0) return null;
  return stockAt(ds, at).length / (sold / 30);
}

/** Valor investido no fim de cada mês (snapshot). */
export function investedByMonth(ds: DataSet, months: string[]) {
  return months.map((m) => {
    const end = monthEnd(`${m}-01`);
    const at = end > ds.params.referenceDate ? ds.params.referenceDate : end;
    const stock = stockAt(ds, at);
    return { month: m, count: stock.length, invested: sum(stock.map((v) => vehicleCost(ds, v, at))) };
  });
}

/** Giro anualizado = CVV dos últimos 12 meses ÷ valor investido médio (12 snapshots). */
export function inventoryTurnover(ds: DataSet, d?: ISODate): number | null {
  const at = d ?? ds.params.referenceDate;
  const months = lastMonths(at, 12);
  const p = { start: `${months[0]}-01`, end: at };
  const cogs = sum(validSales(ds, p).map((s) => saleCost(ds, s)));
  const snaps = investedByMonth(ds, months);
  const avg = sum(snaps.map((s) => s.invested)) / snaps.length;
  return avg ? cogs / avg : null;
}

/** Tempo médio de permanência dos vendidos no período (dias). */
export function avgDaysToSell(ds: DataSet, p: Period): number | null {
  const ix = idx(ds);
  const days = validSales(ds, p)
    .map((s) => {
      const v = ix.vehicle.get(s.vehicleId);
      return v ? daysBetween(v.acquisitionDate, s.date) : null;
    })
    .filter((x): x is number => x !== null);
  return days.length ? sum(days) / days.length : null;
}

/** TTL médio: aquisição → liberação, para veículos liberados no período. */
export function timeToLine(ds: DataSet, p: Period): { avg: number | null; count: number; overTarget: number } {
  const vals = ds.vehicles.filter((v) => v.releasedAt && inPeriod(v.releasedAt, p)).map((v) => daysBetween(v.acquisitionDate, v.releasedAt!));
  return {
    avg: vals.length ? sum(vals) / vals.length : null,
    count: vals.length,
    overTarget: vals.filter((x) => x > ds.params.ttlTargetDays).length,
  };
}

export function entriesAndExits(ds: DataSet, p: Period) {
  const entries = ds.vehicles.filter((v) => inPeriod(v.acquisitionDate, p) && !["negociacao_compra", "compra_nao_concluida"].includes(v.status)).length;
  const exits = validSales(ds, p).length - priorCancellations(ds, p).length;
  return { entries, exits };
}

// ---------------- Vendas ----------------

export function salesSummary(ds: DataSet, p: Period) {
  const valid = validSales(ds, p);
  const prior = priorCancellations(ds, p);
  const units = valid.length - prior.length;
  const revenue = sum(valid.map((s) => s.price));
  const gp = sum(valid.map((s) => saleGrossProfit(ds, s)));
  const listSum = sum(valid.map((s) => s.listPriceAtSale));
  const discount = listSum - revenue;
  const gps = valid.map((s) => saleGrossProfit(ds, s)).sort((a, b) => a - b);
  const median = gps.length ? (gps.length % 2 ? gps[(gps.length - 1) / 2] : (gps[gps.length / 2 - 1] + gps[gps.length / 2]) / 2) : 0;
  const ix = idx(ds);
  return {
    valid,
    prior,
    units,
    revenue,
    ticket: valid.length ? revenue / valid.length : 0,
    grossProfit: gp,
    avgGrossProfit: valid.length ? gp / valid.length : 0,
    medianGrossProfit: median,
    discount,
    discountRate: listSum ? discount / listSum : null,
    belowMin: valid.filter((s) => {
      const v = ix.vehicle.get(s.vehicleId);
      return v ? s.price < v.minPrice : false;
    }).length,
    delivered: ds.sales.filter((s) => s.deliveredAt && inPeriod(s.deliveredAt, p)).length,
  };
}

/** Vendidos não entregues na data de referência. */
export function soldNotDelivered(ds: DataSet): { sale: Sale; days: number }[] {
  const ref = ds.params.referenceDate;
  return ds.sales
    .filter((s) => s.status === "valida" && !s.deliveredAt && s.date <= ref)
    .map((s) => ({ sale: s, days: daysBetween(s.date, ref) }))
    .sort((a, b) => b.days - a.days);
}

// ---------------- CRM ----------------

export const LEAD_STAGES: { id: Lead["stage"]; label: string }[] = [
  { id: "novo", label: "Novo lead" },
  { id: "primeiro_contato", label: "Primeiro contato" },
  { id: "atendimento", label: "Atendimento realizado" },
  { id: "interesse", label: "Interesse identificado" },
  { id: "visita_agendada", label: "Visita/test-drive agendado" },
  { id: "proposta", label: "Proposta enviada" },
  { id: "negociacao", label: "Negociação" },
  { id: "ganho", label: "Venda fechada" },
  { id: "perdido", label: "Perdida/cancelada" },
];

export function crmSummary(ds: DataSet, p: Period) {
  const received = ds.leads.filter((l) => inPeriod(l.createdAt, p));
  const closed = ds.leads.filter((l) => (l.stage === "ganho" || l.stage === "perdido") && inPeriod(l.closedAt, p));
  const won = closed.filter((l) => l.stage === "ganho");
  const lost = closed.filter((l) => l.stage === "perdido");
  const open = ds.leads.filter((l) => l.stage !== "ganho" && l.stage !== "perdido");
  const ix = idx(ds);
  const closeDays = won
    .map((l) => {
      const s = l.saleId ? ix.sale.get(l.saleId) : undefined;
      return s ? daysBetween(l.createdAt, s.date) : null;
    })
    .filter((x): x is number => x !== null);
  const reasons = new Map<string, number>();
  for (const l of lost) reasons.set(l.lostReason ?? "Outro", (reasons.get(l.lostReason ?? "Outro") ?? 0) + 1);
  const byOrigin = new Map<LeadOrigin, { origin: LeadOrigin; received: number; won: number; closed: number }>();
  for (const l of received) {
    const cur = byOrigin.get(l.origin) ?? { origin: l.origin, received: 0, won: 0, closed: 0 };
    cur.received += 1;
    byOrigin.set(l.origin, cur);
  }
  for (const l of closed) {
    const cur = byOrigin.get(l.origin) ?? { origin: l.origin, received: 0, won: 0, closed: 0 };
    cur.closed += 1;
    if (l.stage === "ganho") cur.won += 1;
    byOrigin.set(l.origin, cur);
  }
  const funnel = LEAD_STAGES.map((st) => ({ ...st, count: open.filter((l) => l.stage === st.id).length }));
  return {
    received: received.length,
    closed: closed.length,
    won: won.length,
    lost: lost.length,
    open: open.length,
    conversion: closed.length ? won.length / closed.length : null,
    avgDaysToClose: closeDays.length ? sum(closeDays) / closeDays.length : null,
    lostReasons: [...reasons.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
    byOrigin: [...byOrigin.values()].map((o) => ({ ...o, conversion: o.closed ? o.won / o.closed : null })).sort((a, b) => b.received - a.received),
    funnel,
  };
}

// ---------------- Equipe ----------------

export interface SellerStats {
  sellerId: ID;
  name: string;
  active: boolean;
  units: number;
  revenue: Cents;
  grossProfit: Cents;
  margin: number | null;
  ticket: number;
  commissions: Cents;
  openLeads: number;
  customers: number;
  conversion: number | null;
  goalUnits: number;
  goalGrossProfit: Cents;
  goalAttainment: number | null;
}

export function goalsFor(ds: DataSet, p: Period, sellerId?: ID) {
  const months = new Set<string>();
  for (let d = p.start; d <= p.end; d = addDays(monthEnd(d), 1)) months.add(monthKey(d));
  const gs = ds.goals.filter((g) => months.has(g.month) && (sellerId ? g.sellerId === sellerId : !g.sellerId));
  return { units: sum(gs.map((g) => g.units)), grossProfit: sum(gs.map((g) => g.grossProfit)) };
}

export function sellerStats(ds: DataSet, p: Period): SellerStats[] {
  const valid = validSales(ds, p);
  const prior = priorCancellations(ds, p);
  return ds.sellers
    .map((sel) => {
      let units = 0;
      let revenue = 0;
      let gp = 0;
      let soldCount = 0;
      for (const s of valid) {
        const part = s.sellers.find((x) => x.sellerId === sel.id);
        if (!part) continue;
        units += part.share;
        soldCount += part.share;
        revenue += Math.round(s.price * part.share);
        gp += Math.round(saleGrossProfit(ds, s) * part.share);
      }
      for (const s of prior) {
        const part = s.sellers.find((x) => x.sellerId === sel.id);
        if (part) units -= part.share;
      }
      const commissions = sum(ds.commissions.filter((c) => c.sellerId === sel.id && inPeriod(c.competence, p)).map((c) => c.amount));
      const leads = ds.leads.filter((l) => l.sellerId === sel.id);
      const closed = leads.filter((l) => (l.stage === "ganho" || l.stage === "perdido") && inPeriod(l.closedAt, p));
      const goal = goalsFor(ds, p, sel.id);
      return {
        sellerId: sel.id,
        name: sel.name,
        active: !sel.terminatedAt || sel.terminatedAt > p.end,
        units,
        revenue,
        grossProfit: gp,
        margin: revenue ? gp / revenue : null,
        ticket: soldCount ? revenue / soldCount : 0,
        commissions,
        openLeads: leads.filter((l) => l.stage !== "ganho" && l.stage !== "perdido").length,
        customers: new Set(leads.filter((l) => inPeriod(l.createdAt, p)).map((l) => l.customerId)).size,
        conversion: closed.length ? closed.filter((l) => l.stage === "ganho").length / closed.length : null,
        goalUnits: goal.units,
        goalGrossProfit: goal.grossProfit,
        goalAttainment: goal.grossProfit ? gp / goal.grossProfit : null,
      };
    })
    .filter((s) => s.active || s.units !== 0 || s.revenue !== 0);
}

// ---------------- Alertas ----------------

export interface Alert {
  id: string;
  severity: "alta" | "media" | "baixa";
  title: string;
  detail: string;
  link: string;
  count: number;
}

export function alerts(ds: DataSet): Alert[] {
  const prm = ds.params;
  const ref = prm.referenceDate;
  const inv = inventorySummary(ds);
  const out: Alert[] = [];
  const avail = inv.rows.filter((r) => r.vehicle.status === "disponivel" || r.vehicle.status === "reservado");
  const critical = avail.filter((r) => r.age > prm.ageCriticalDays);
  const warn = avail.filter((r) => r.age > prm.ageWarnDays && r.age <= prm.ageCriticalDays);
  if (critical.length)
    out.push({ id: "parado-critico", severity: "alta", title: `${critical.length} veículos parados há mais de ${prm.ageCriticalDays} dias`, detail: `Custo de carregamento estimado: ${critical.length ? "ver estoque" : ""}`, link: "/estoque?idade=%3E90", count: critical.length });
  if (warn.length)
    out.push({ id: "parado-atencao", severity: "media", title: `${warn.length} veículos entre ${prm.ageWarnDays} e ${prm.ageCriticalDays} dias`, detail: "Revise preço ou ação comercial", link: "/estoque?idade=61-90", count: warn.length });
  const lowMargin = avail.filter((r) => (r.projectedMargin ?? 0) < prm.lowMarginThreshold);
  if (lowMargin.length)
    out.push({ id: "margem", severity: "media", title: `${lowMargin.length} veículos com margem projetada abaixo de ${(prm.lowMarginThreshold * 100).toFixed(0)}%`, detail: "A preço anunciado", link: "/estoque?margem=baixa", count: lowMargin.length });
  if (inv.invested > prm.inventoryCapCents)
    out.push({ id: "estoque-teto", severity: "media", title: "Capital em estoque acima do teto", detail: "Valor investido supera o limite configurado", link: "/estoque/analise", count: 1 });
  const rec = receivablesSummary(ds, ref);
  if (rec.countOverdue)
    out.push({ id: "recebiveis", severity: rec.overdue15 > 0 ? "alta" : "media", title: `${rec.countOverdue} recebíveis vencidos`, detail: "Contas a receber em atraso", link: "/financeiro/contas?tipo=receber&situacao=vencida", count: rec.countOverdue });
  const pay = payablesSummary(ds, ref);
  if (pay.countOverdue)
    out.push({ id: "pagar", severity: "media", title: `${pay.countOverdue} contas a pagar vencidas`, detail: "Pagamentos em atraso", link: "/financeiro/contas?tipo=pagar&situacao=vencida", count: pay.countOverdue });
  const lateTasks = ds.tasks.filter((t) => (t.status === "pendente" || t.status === "andamento") && t.dueDate < ref);
  if (lateTasks.length)
    out.push({ id: "tarefas", severity: "media", title: `${lateTasks.length} tarefas de preparação atrasadas`, detail: "Prazo vencido", link: "/preparacao?atrasadas=1", count: lateTasks.length });
  const expired = ds.reservations.filter((r) => r.status === "ativa" && r.validUntil < ref);
  if (expired.length)
    out.push({ id: "reservas", severity: "media", title: `${expired.length} reservas com validade vencida`, detail: "Liberar ou renovar", link: "/vendas?aba=reservas", count: expired.length });
  const snd = soldNotDelivered(ds).filter((x) => x.days > 7);
  if (snd.length)
    out.push({ id: "nao-entregues", severity: "media", title: `${snd.length} vendas sem entrega há mais de 7 dias`, detail: "Pagamento, financiamento ou documentação pendente", link: "/vendas?aba=entregas", count: snd.length });
  const month = monthPeriod(monthKey(ref));
  const goal = goalsFor(ds, month);
  const dayOfMonth = Number(ref.slice(8, 10));
  const daysInMonth = Number(monthEnd(ref).slice(8, 10));
  const unitsMonth = validSales(ds, { start: month.start, end: ref }).length;
  const projected = dayOfMonth >= 10 ? (unitsMonth / dayOfMonth) * daysInMonth : null;
  if (projected !== null && goal.units > 0 && projected < goal.units * 0.8)
    out.push({ id: "meta", severity: "media", title: "Meta coletiva do mês em risco", detail: `Projeção de ${projected.toFixed(0)} vendas para meta de ${goal.units}`, link: "/equipe", count: 1 });
  const anomalies = expenseAnomalies(ds, { start: addDays(ref, -60), end: ref });
  if (anomalies.length)
    out.push({ id: "despesas", severity: "baixa", title: `${anomalies.length} despesas fora do padrão`, detail: "Acima da média + 2 desvios da categoria", link: "/financeiro/despesas?anomalias=1", count: anomalies.length });
  const below = validSales(ds, { start: `${ref.slice(0, 7)}-01`, end: ref }).filter((s) => {
    const v = idx(ds).vehicle.get(s.vehicleId);
    return v && s.price < v.minPrice && !s.belowMinApprovedBy;
  });
  if (below.length)
    out.push({ id: "abaixo-minimo", severity: "alta", title: `${below.length} vendas abaixo do mínimo sem aprovação`, detail: "Exigem aprovação do gestor", link: "/vendas", count: below.length });
  const order = { alta: 0, media: 1, baixa: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}

/** Despesa fora do padrão: valor > média + 2σ da categoria nos 6 meses anteriores (mín. 5 amostras). */
export function expenseAnomalies(ds: DataSet, p: Period) {
  const out = [];
  const byCat = new Map<string, number[]>();
  const histStart = addDays(p.start, -180);
  for (const e of ds.expenses) {
    if (e.status !== "ativa" || e.competence < histStart || e.competence >= p.start) continue;
    const list = byCat.get(e.category) ?? [];
    list.push(e.amount);
    byCat.set(e.category, list);
  }
  for (const e of ds.expenses) {
    if (e.status !== "ativa" || !inPeriod(e.competence, p)) continue;
    const hist = byCat.get(e.category) ?? [];
    if (hist.length < 5) continue;
    const mean = sum(hist) / hist.length;
    const sd = Math.sqrt(sum(hist.map((x) => (x - mean) ** 2)) / hist.length);
    if (sd > 0 && e.amount > mean + 2 * sd) out.push({ expense: e, mean, sd });
  }
  return out;
}

/** Comissão estimada de uma proposta (sem revelar a base ao vendedor). */
export function estimatedCommission(ds: DataSet, vehicleId: ID, price: Cents): Cents {
  const v = idx(ds).vehicle.get(vehicleId);
  if (!v) return 0;
  return commissionForGain(ds, price - vehicleCost(ds, v));
}

export function saleProfitRows(ds: DataSet, p: Period) {
  const ix = idx(ds);
  return validSales(ds, p).map((s) => {
    const v = ix.vehicle.get(s.vehicleId)!;
    const cost = saleCost(ds, s);
    const tax = saleTax(ds, s);
    const gp = s.price - tax - cost;
    return { sale: s, vehicle: v, cost, tax, grossProfit: gp, margin: s.price ? gp / s.price : null, discount: s.listPriceAtSale - s.price };
  });
}

export function validAtRef(ds: DataSet, s: Sale): boolean {
  return isValidAt(s, ds.params.referenceDate);
}
