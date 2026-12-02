/**
 * Invariantes do planejamento §7.2 sobre a base gerada e sobre sequências aleatórias de comandos.
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { generateDataSet } from "@/data/seed";
import { cancelSale, registerSale, reserveVehicle, DomainError } from "@/domain/commands";
import { cashBalance, dre } from "@/domain/metrics/finance";
import { costAdjustments, priorCancellations, reversalCost, saleCost, saleTax, sum, validSales } from "@/domain/metrics/core";
import { inventorySummary } from "@/domain/metrics/operations";
import { STOCK_STATUSES } from "@/domain/status";
import { lastMonths, monthPeriod } from "@/domain/dates";
import type { DataSet } from "@/domain/types";
import { users } from "../unit/fixtures";

const ds = generateDataSet();

function checkInvariants(d: DataSet) {
  const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
  const vehicles = ids(d.vehicles);
  const sales = ids(d.sales);
  const customers = ids(d.customers);
  const sellers = ids(d.sellers);
  // sem órfãos
  for (const m of d.movements) expect(vehicles.has(m.vehicleId), `movimento órfão ${m.id}`).toBe(true);
  for (const e of d.expenses) if (e.vehicleId) expect(vehicles.has(e.vehicleId), `despesa órfã ${e.id}`).toBe(true);
  for (const s of d.sales) {
    expect(vehicles.has(s.vehicleId)).toBe(true);
    expect(customers.has(s.customerId)).toBe(true);
    s.sellers.forEach((x) => expect(sellers.has(x.sellerId)).toBe(true));
    expect(Math.abs(sum(s.sellers.map((x) => x.share)) - 1)).toBeLessThan(1e-9);
    expect(sum(s.payments.map((p) => p.amount)), `pagamentos ≠ preço em ${s.id}`).toBe(s.price);
  }
  for (const c of d.commissions) expect(sales.has(c.saleId)).toBe(true);
  for (const r of d.receivables) if (r.saleId) expect(sales.has(r.saleId)).toBe(true);
  // despesa direta sempre com veículo
  for (const e of d.expenses) if (e.kind === "direta") expect(e.vehicleId, `despesa direta sem veículo ${e.id}`).toBeTruthy();
  // no máximo uma venda válida e uma reserva ativa por veículo
  const validByVehicle = new Map<string, number>();
  for (const s of d.sales) if (s.status === "valida") validByVehicle.set(s.vehicleId, (validByVehicle.get(s.vehicleId) ?? 0) + 1);
  for (const [v, n] of validByVehicle) expect(n, `venda dupla ${v}`).toBe(1);
  const activeRes = new Map<string, number>();
  for (const r of d.reservations) if (r.status === "ativa") activeRes.set(r.vehicleId, (activeRes.get(r.vehicleId) ?? 0) + 1);
  for (const [v, n] of activeRes) expect(n, `reserva dupla ${v}`).toBe(1);
  // status atual = último status das movimentações
  const last = new Map<string, { at: string; st: string }>();
  for (const m of d.movements) {
    if (!m.toStatus) continue;
    const cur = last.get(m.vehicleId);
    if (!cur || m.at >= cur.at) last.set(m.vehicleId, { at: m.at, st: m.toStatus });
  }
  for (const v of d.vehicles) expect(last.get(v.id)?.st, `status divergente ${v.id}`).toBe(v.status);
  // veículo vendido/entregue tem venda válida; venda válida aponta para veículo vendido/entregue
  for (const s of d.sales.filter((x) => x.status === "valida")) {
    const v = d.vehicles.find((x) => x.id === s.vehicleId)!;
    expect(["vendido", "entregue"], `venda válida com veículo ${v.status}`).toContain(v.status);
  }
  // recebido ≤ parcela; pago ≤ conta
  const recByParcel = new Map<string, number>();
  for (const r of d.receipts) recByParcel.set(r.receivableId, (recByParcel.get(r.receivableId) ?? 0) + r.amount);
  for (const r of d.receivables) expect(recByParcel.get(r.id) ?? 0, `recebido > parcela ${r.id}`).toBeLessThanOrEqual(r.amount);
  const paidBy = new Map<string, number>();
  for (const p of d.payments) paidBy.set(p.payableId, (paidBy.get(p.payableId) ?? 0) + p.amount);
  for (const p of d.payables) expect(paidBy.get(p.id) ?? 0, `pago > conta ${p.id}`).toBeLessThanOrEqual(p.amount);
  // estornos de comissão referenciam o original e têm valor oposto
  for (const c of d.commissions.filter((x) => x.reversalOf)) {
    const orig = d.commissions.find((x) => x.id === c.reversalOf);
    expect(orig).toBeTruthy();
    expect(c.amount).toBe(-orig!.amount);
  }
  // ids únicos
  for (const coll of [d.vehicles, d.sales, d.expenses, d.movements, d.receivables, d.payables, d.commissions, d.leads, d.customers]) {
    expect(ids(coll as { id: string }[]).size).toBe(coll.length);
  }
  // placas e chassis fictícios e únicos
  expect(new Set(d.vehicles.map((v) => v.plate)).size).toBe(d.vehicles.length);
  for (const v of d.vehicles) {
    expect(v.plate.startsWith("TST")).toBe(true);
    expect(v.chassis.startsWith("FICT")).toBe(true);
  }
  for (const c of d.customers) expect(c.email.endsWith("@exemplo.test") || c.email === "").toBe(true);
  // dinheiro sempre inteiro
  for (const e of d.expenses) expect(Number.isInteger(e.amount)).toBe(true);
  for (const s of d.sales) expect(Number.isInteger(s.price)).toBe(true);
}

describe("integridade da base de demonstração", () => {
  it("cumpre todos os invariantes de §7.2", () => {
    checkInvariants(ds);
  });

  it("é determinística (mesma semente ⇒ mesma base)", () => {
    const again = generateDataSet();
    expect(again.sales.length).toBe(ds.sales.length);
    expect(sum(again.sales.map((s) => s.price))).toBe(sum(ds.sales.map((s) => s.price)));
  });

  it("tem volume coerente com o planejamento §11", () => {
    const inv = inventorySummary(ds);
    expect(inv.count).toBeGreaterThanOrEqual(38);
    expect(inv.count).toBeLessThanOrEqual(60);
    expect(ds.sellers).toHaveLength(10);
    const valid = ds.sales.filter((s) => s.status === "valida").length;
    expect(valid).toBeGreaterThan(300);
    expect(ds.sales.some((s) => s.status === "cancelada")).toBe(true);
    expect(ds.reservations.some((r) => r.status === "ativa")).toBe(true);
    expect(inv.rows.every((r) => STOCK_STATUSES.includes(r.vehicle.status))).toBe(true);
    expect(ds.sales.filter((s) => s.status !== "valida").length).toBeGreaterThanOrEqual(8);
    // RN-09: nenhuma reserva ativa com validade vencida na data de referência
    expect(ds.reservations.some((r) => r.status === "ativa" && r.validUntil < ds.params.referenceDate)).toBe(false);
  });

  it("caixa nunca fica negativo no fim de cada mês (coerência financeira da base)", () => {
    for (const m of lastMonths(ds.params.referenceDate, 16)) {
      const end = monthPeriod(m).end > ds.params.referenceDate ? ds.params.referenceDate : monthPeriod(m).end;
      expect(cashBalance(ds, end), `saldo em ${m}`).toBeGreaterThan(0);
    }
  });

  it("troca não gera caixa: contas de aquisição de veículos de troca estão canceladas e sem pagamento", () => {
    const trades = new Set(ds.vehicles.filter((v) => v.acquisitionOrigin === "troca").map((v) => v.id));
    const pays = ds.payables.filter((p) => p.origin === "aquisicao" && trades.has(p.refId));
    for (const p of pays) {
      expect(p.canceled).toBe(true);
      expect(ds.payments.some((x) => x.payableId === p.id)).toBe(false);
    }
  });
});

describe("reconciliação (§13.7): DRE = soma dos lançamentos de origem", () => {
  it("lucro bruto de cada mês fecha com vendas, reversões, ajustes e receitas adicionais", () => {
    for (const m of lastMonths(ds.params.referenceDate, 13)) {
      const p = monthPeriod(m);
      const d = dre(ds, p);
      const fromSales = sum(validSales(ds, p).map((s) => s.price - saleTax(ds, s) - saleCost(ds, s)));
      const reversals = sum(priorCancellations(ds, p).map((s) => s.price - saleTax(ds, s) - reversalCost(ds, s, p)));
      const adj = sum(costAdjustments(ds, p).map((e) => e.amount));
      const extra = d.additionalRevenue - Math.round(d.additionalRevenue * ds.params.additionalRevenueTaxRate);
      expect(d.grossProfit, `mês ${m}`).toBe(fromSales - reversals - adj + extra);
    }
  });

  it("a soma dos meses é igual ao período inteiro (aditividade)", () => {
    const months = lastMonths(ds.params.referenceDate, 13);
    const total = dre(ds, { start: `${months[0]}-01`, end: ds.params.referenceDate });
    const parts = months.map((m) => dre(ds, monthPeriod(m)));
    // FB isolado não é aditivo por definição (§6.2): uma venda cancelada dentro do período longo não entra no FB dele,
    // mas entra no FB do mês da venda e sai como cancelamento no mês seguinte. O líquido (FB − cancelamentos) é aditivo.
    expect(sum(parts.map((x) => x.grossRevenue - x.cancellations))).toBe(total.grossRevenue - total.cancellations);
    expect(sum(parts.map((x) => x.netRevenue))).toBe(total.netRevenue);
    expect(sum(parts.map((x) => x.grossProfit))).toBe(total.grossProfit);
    expect(sum(parts.map((x) => x.operatingExpenses))).toBe(total.operatingExpenses);
    expect(sum(parts.map((x) => x.unitsSold))).toBe(total.unitsSold);
    expect(sum(parts.map((x) => x.commissions))).toBe(total.commissions);
  });
});

describe("propriedade: sequências aleatórias de comandos mantêm os invariantes", () => {
  it("vender, reservar e cancelar em qualquer ordem nunca quebra a integridade", () => {
    const available = ds.vehicles.filter((v) => v.status === "disponivel").map((v) => v.id);
    const customerIds = ds.customers.slice(0, 20).map((c) => c.id);
    const op = fc.oneof(
      fc.record({ kind: fc.constant("sell" as const), v: fc.constantFrom(...available), c: fc.constantFrom(...customerIds), disc: fc.integer({ min: 0, max: 4 }) }),
      fc.record({ kind: fc.constant("reserve" as const), v: fc.constantFrom(...available), c: fc.constantFrom(...customerIds) }),
      fc.record({ kind: fc.constant("cancel" as const), i: fc.nat() }),
    );
    fc.assert(
      fc.property(fc.array(op, { minLength: 1, maxLength: 12 }), (ops) => {
        let cur = ds;
        let minute = 0;
        for (const o of ops) {
          minute += 1;
          const at = `2026-11-30T15:${String(minute).padStart(2, "0")}`;
          try {
            if (o.kind === "sell") {
              const v = cur.vehicles.find((x) => x.id === o.v)!;
              const price = Math.round((v.listPrice * (100 - o.disc)) / 100);
              cur = registerSale(cur, { user: users.ges, at }, { vehicleId: o.v, customerId: o.c, sellers: [{ sellerId: "VND-1", share: 1 }], price, payments: [{ method: "avista", amount: price }] });
            } else if (o.kind === "reserve") {
              cur = reserveVehicle(cur, { user: users.ges, at }, { vehicleId: o.v, customerId: o.c, sellerId: "VND-1", deposit: 100_000 });
            } else {
              const open = cur.sales.filter((s) => s.status === "valida" && !s.deliveredAt && !s.tradeInVehicleId);
              if (open.length) cur = cancelSale(cur, { user: users.ges, at }, open[o.i % open.length].id, { reason: "teste", returnTo: "disponivel" });
            }
          } catch (e) {
            if (!(e instanceof DomainError)) throw e; // regra de negócio recusou: esperado
          }
        }
        checkInvariants(cur);
      }),
      { numRuns: 25 },
    );
  }, 90_000);
});
