import { describe, expect, it } from "vitest";
import { cancelSale, deliverSale, registerSale, reserveVehicle, DomainError } from "@/domain/commands";
import { dre } from "@/domain/metrics/finance";
import { isValidIn, saleCost, saleGrossProfit, saleTax, vehicleStatement } from "@/domain/metrics/core";
import { goldenDataSet, users } from "./fixtures";

let base0: ReturnType<typeof sold>;
const NOV = { start: "2026-11-01", end: "2026-11-30" };
const DEC = { start: "2026-12-01", end: "2026-12-31" };

function sold() {
  return registerSale(goldenDataSet(), { user: users.ven, at: "2026-11-20T10:00" }, {
    vehicleId: "V1",
    customerId: "C1",
    sellers: [{ sellerId: "S1", share: 1 }],
    price: 7_500_000,
    payments: [{ method: "avista", amount: 7_500_000 }],
  });
}

describe("caso dourado do planejamento §6.3", () => {
  it("calcula CTV, tributo, lucro bruto, comissão, MC e resultado conforme o documento", () => {
    const ds = sold();
    const sale = ds.sales[0];
    expect(saleCost(ds, sale)).toBe(6_770_000); // 67.700
    expect(saleTax(ds, sale)).toBe(100_000); // 10% × (75.000 − 65.000)
    expect(saleGrossProfit(ds, sale)).toBe(630_000); // 6.300
    const commission = ds.commissions.reduce((a, c) => a + c.amount, 0);
    expect(commission).toBe(87_600); // 12% × 7.300
    const st = vehicleStatement(ds, "V1", 185_000)!;
    expect(st.ctv).toBe(6_770_000);
    expect(st.rl).toBe(7_400_000);
    expect(st.grossProfit).toBe(630_000);
    expect(st.contribution).toBe(542_400); // 5.424
    expect(st.result).toBe(357_400); // 3.574
    expect(st.grossMargin).toBeCloseTo(0.084, 4);
    expect(st.markup).toBeCloseTo(7_300 / 67_700, 6);
    expect(st.resultMargin).toBeCloseTo(0.04765, 4);
  });

  it("DRE do mês reflete a venda (FB, tributo, CVV, LB e comissão)", () => {
    const d = dre(sold(), NOV);
    expect(d.grossRevenue).toBe(7_500_000);
    expect(d.taxes).toBe(100_000);
    expect(d.netRevenue).toBe(7_400_000);
    expect(d.cogs).toBe(6_770_000);
    expect(d.grossProfit).toBe(630_000);
    expect(d.commissions).toBe(87_600);
    expect(d.contribution).toBe(542_400);
    expect(d.unitsSold).toBe(1);
  });

  it("gera recebível à vista, provisiona comissão e registra movimentação e auditoria", () => {
    const ds = sold();
    expect(ds.vehicles[0].status).toBe("vendido");
    expect(ds.receivables).toHaveLength(1);
    expect(ds.commissions[0].state).toBe("provisionada");
    expect(ds.movements.at(-1)?.type).toBe("venda");
    expect(ds.audit.at(-1)?.action).toBe("registrar_venda");
  });
});

describe("vendas válidas e cancelamentos (§6.2, RN-02)", () => {
  it("cancelamento no mesmo mês remove a venda do faturamento e zera a comissão líquida", () => {
    const ds = cancelSale(base0 = sold(), { user: users.ges, at: "2026-11-25T10:00" }, base0.sales[0].id, { reason: "Cliente desistiu" });
    const d = dre(ds, NOV);
    expect(d.grossRevenue).toBe(0);
    expect(d.unitsSold).toBe(0);
    expect(d.commissions).toBe(0);
    expect(ds.sales[0].status).toBe("cancelada");
    expect(ds.vehicles[0].status).toBe("disponivel");
    expect(ds.sales).toHaveLength(1); // histórico preservado
  });

  it("cancelamento em período posterior preserva o mês original e reverte o resultado no mês do cancelamento", () => {
    const ds = cancelSale(base0 = sold(), { user: users.ges, at: "2026-12-03T10:00" }, base0.sales[0].id, { reason: "Financiamento recusado" });
    const nov = dre(ds, NOV);
    expect(nov.grossRevenue).toBe(7_500_000);
    expect(nov.grossProfit).toBe(630_000);
    const dec = dre(ds, DEC);
    expect(dec.cancellations).toBe(7_500_000);
    expect(dec.taxes).toBe(-100_000);
    expect(dec.cogs).toBe(-6_770_000);
    expect(dec.grossProfit).toBe(-630_000);
    expect(dec.commissions).toBe(-87_600);
    expect(dec.unitsSold).toBe(-1);
    expect(isValidIn(ds.sales[0], NOV)).toBe(true);
    expect(isValidIn(ds.sales[0], DEC)).toBe(false);
    // somando os dois meses, o efeito é nulo
    expect(nov.grossProfit + dec.grossProfit).toBe(0);
  });

  it("recebimento já feito vira conta a pagar de devolução rastreável", () => {
    let ds = sold();
    ds = { ...ds, receipts: [{ id: "R1", receivableId: ds.receivables[0].id, date: "2026-11-20", amount: 7_500_000, method: "PIX" }] };
    ds = cancelSale(ds, { user: users.ges, at: "2026-11-22T10:00" }, ds.sales[0].id, { reason: "Desistência" });
    expect(ds.payables.find((p) => p.origin === "devolucao_cliente")?.amount).toBe(7_500_000);
    expect(ds.receipts).toHaveLength(1);
    expect(ds.receivables[0].canceled).toBe(true);
  });
});

describe("regras de venda", () => {
  it("RN-01: não permite segunda venda válida do mesmo veículo", () => {
    const ds = sold();
    expect(() =>
      registerSale(ds, { user: users.ges }, { vehicleId: "V1", customerId: "C2", sellers: [{ sellerId: "S2", share: 1 }], price: 7_500_000, payments: [{ method: "avista", amount: 7_500_000 }] }),
    ).toThrow(DomainError);
  });

  it("RN-01: recusa operação com versão desatualizada do veículo (concorrência)", () => {
    const base = goldenDataSet();
    expect(() =>
      registerSale(base, { user: users.ges }, { vehicleId: "V1", customerId: "C1", sellers: [{ sellerId: "S1", share: 1 }], price: 7_500_000, payments: [{ method: "avista", amount: 7_500_000 }], rev: 99 }),
    ).toThrow(/alterado por outro usuário/);
  });

  it("RN-08: venda abaixo do mínimo exige gestor", () => {
    expect(() =>
      registerSale(goldenDataSet(), { user: users.ven }, { vehicleId: "V1", customerId: "C1", sellers: [{ sellerId: "S1", share: 1 }], price: 7_000_000, payments: [{ method: "avista", amount: 7_000_000 }] }),
    ).toThrow(/permissão/);
    const ok = registerSale(goldenDataSet(), { user: users.ges }, { vehicleId: "V1", customerId: "C1", sellers: [{ sellerId: "S1", share: 1 }], price: 7_000_000, payments: [{ method: "avista", amount: 7_000_000 }] });
    expect(ok.sales[0].belowMinApprovedBy).toBe("U-GES");
  });

  it("reserva para um cliente impede venda a outro cliente", () => {
    const ds = reserveVehicle(goldenDataSet(), { user: users.ven }, { vehicleId: "V1", customerId: "C1", sellerId: "S1", deposit: 200_000 });
    expect(ds.vehicles[0].status).toBe("reservado");
    expect(() =>
      registerSale(ds, { user: users.ges }, { vehicleId: "V1", customerId: "C2", sellers: [{ sellerId: "S2", share: 1 }], price: 7_500_000, payments: [{ method: "avista", amount: 7_500_000 }] }),
    ).toThrow(/reservado para outro cliente/);
  });

  it("RN-10/11: venda compartilhada distribui uma comissão calculada por venda", () => {
    const ds = registerSale(goldenDataSet(), { user: users.ges }, {
      vehicleId: "V1",
      customerId: "C1",
      sellers: [{ sellerId: "S1", share: 0.5 }, { sellerId: "S2", share: 0.5 }],
      price: 7_500_000,
      payments: [{ method: "avista", amount: 7_500_000 }],
    });
    expect(ds.commissions.map((c) => c.amount)).toEqual([43_800, 43_800]);
  });

  it("entrega bloqueada enquanto houver pendência de pagamento ou documentação", () => {
    expect(() => deliverSale(sold(), { user: users.ges }, sold().sales[0].id)).toThrow(/Entrega bloqueada/);
  });

  it("§7.2: recusa cliente, vendedor ou lead inexistentes e percentuais inválidos", () => {
    const base = { vehicleId: "V1", price: 7_500_000, payments: [{ method: "avista" as const, amount: 7_500_000 }] };
    const g = goldenDataSet();
    expect(() => registerSale(g, { user: users.ges }, { ...base, customerId: "NAO-EXISTE", sellers: [{ sellerId: "S1", share: 1 }] })).toThrow(/Cliente não encontrado/);
    expect(() => registerSale(g, { user: users.ges }, { ...base, customerId: "C1", sellers: [{ sellerId: "X9", share: 1 }] })).toThrow(/Vendedor não encontrado/);
    expect(() => registerSale(g, { user: users.ges }, { ...base, customerId: "C1", leadId: "L-X", sellers: [{ sellerId: "S1", share: 1 }] })).toThrow(/Lead não encontrado/);
    expect(() => registerSale(g, { user: users.ges }, { ...base, customerId: "C1", sellers: [{ sellerId: "S1", share: 1.5 }, { sellerId: "S2", share: -0.5 }] })).toThrow(/Percentual/);
    expect(() => registerSale(g, { user: users.ges }, { ...base, customerId: "C1", sellers: [{ sellerId: "S1", share: 1 }], payments: [{ method: "troca", amount: 7_500_000 }] })).toThrow(/troca/);
    expect(() => reserveVehicle(g, { user: users.ven }, { vehicleId: "V1", customerId: "C1", sellerId: "S2", deposit: 0 })).toThrow(/próprio nome/);
  });

  it("sinal da reserva abate o saldo da venda", () => {
    const r = reserveVehicle(goldenDataSet(), { user: users.ven }, { vehicleId: "V1", customerId: "C1", sellerId: "S1", deposit: 200_000 });
    const s = registerSale(r, { user: users.ven }, { vehicleId: "V1", customerId: "C1", sellers: [{ sellerId: "S1", share: 1 }], price: 7_500_000, payments: [{ method: "avista", amount: 7_300_000 }] });
    expect(s.sales[0].payments).toEqual([{ method: "sinal", amount: 200_000 }, { method: "avista", amount: 7_300_000 }]);
    expect(s.reservations[0].status).toBe("convertida");
  });

  it("soma das formas de pagamento precisa fechar com o preço", () => {
    expect(() =>
      registerSale(goldenDataSet(), { user: users.ges }, { vehicleId: "V1", customerId: "C1", sellers: [{ sellerId: "S1", share: 1 }], price: 7_500_000, payments: [{ method: "avista", amount: 7_000_000 }] }),
    ).toThrow(/formas de pagamento/);
  });
});
