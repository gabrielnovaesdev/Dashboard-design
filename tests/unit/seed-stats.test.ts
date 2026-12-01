import { describe, it, expect } from "vitest";
import { generateDataSet } from "@/data/seed";
import { dre } from "@/domain/metrics/finance";
import { inventorySummary, daysSupply, salesSummary, crmSummary } from "@/domain/metrics/operations";

describe("estatísticas da base (diagnóstico)", () => {
  it("imprime números principais", () => {
    const t0 = Date.now();
    const ds = generateDataSet();
    const t1 = Date.now();
    const inv = inventorySummary(ds);
    const p = { start: "2025-11-01", end: "2026-11-30" };
    const s = salesSummary(ds, p);
    const d = dre(ds, { start: "2026-11-01", end: "2026-11-30" });
    const y = dre(ds, p);
    const c = crmSummary(ds, p);
    console.log(JSON.stringify({
      genMs: t1 - t0, vehicles: ds.vehicles.length, sales: ds.sales.length, canceled: ds.sales.filter(x=>x.status!=="valida").length,
      stock: inv.count, byStatus: Object.fromEntries(inv.byStatus), bands: inv.bands, invested: inv.invested/100, potential: inv.potential/100,
      daysSupply: daysSupply(ds), units13m: s.units, revenue13m: s.revenue/100, avgGP: s.avgGrossProfit/100, ticket: s.ticket/100,
      novDre: { fb: d.grossRevenue/100, lb: d.grossProfit/100, mc: d.contribution/100, opex: d.operatingExpenses/100, lo: d.operatingProfit/100, rlge: d.result/100, units: d.unitsSold },
      yearDre: { fb: y.grossRevenue/100, lb: y.grossProfit/100, lo: y.operatingProfit/100, rlge: y.result/100, margin: y.grossMargin },
      customers: ds.customers.length, leads: ds.leads.length, crm: { conv: c.conversion, open: c.open, won: c.won, lost: c.lost },
      reservationsActive: ds.reservations.filter(r=>r.status==="ativa").length,
      soldNotDelivered: ds.sales.filter(x=>x.status==="valida"&&!x.deliveredAt).length,
    }, null, 1));
    expect(ds.vehicles.length).toBeGreaterThan(100);
  });
});
