import { describe, expect, it } from "vitest";
import { canTransition, needsManager, STATUS_LABEL, TRANSITIONS } from "@/domain/status";
import { can, PERMISSIONS } from "@/domain/permissions";
import { changeVehicleStatus, completeTask, createTask, releaseForSale, updateParams } from "@/domain/commands";
import { addMonths, comparePeriod, monthEnd, presetPeriod } from "@/domain/dates";
import { commissionForGain } from "@/domain/metrics/core";
import { goldenDataSet, users } from "./fixtures";
import type { VehicleStatus } from "@/domain/types";

describe("máquina de status (§5.2)", () => {
  it("permite as transições documentadas", () => {
    expect(canTransition("disponivel", "reservado")).toBe(true);
    expect(canTransition("reservado", "vendido")).toBe(true);
    expect(canTransition("vendido", "entregue")).toBe(true);
    expect(canTransition("entregue", "devolvido")).toBe(true);
    expect(canTransition("aguardando_documentacao", "compra_desfeita")).toBe(true);
  });
  it("bloqueia transições incompatíveis", () => {
    expect(canTransition("disponivel", "entregue")).toBe(false);
    expect(canTransition("entregue", "disponivel")).toBe(false);
    expect(canTransition("negociacao_compra", "disponivel")).toBe(false);
    expect(canTransition("compra_desfeita", "disponivel")).toBe(false);
  });
  it("estados terminais não têm saída e todo status tem rótulo", () => {
    expect(TRANSITIONS.compra_desfeita).toEqual([]);
    expect(TRANSITIONS.compra_nao_concluida).toEqual([]);
    (Object.keys(TRANSITIONS) as VehicleStatus[]).forEach((s) => expect(STATUS_LABEL[s]).toBeTruthy());
  });
  it("transições sensíveis exigem gestor", () => {
    expect(needsManager("vendido", "disponivel")).toBe(true);
    expect(needsManager("disponivel", "reservado")).toBe(false);
  });
  it("comando recusa transição inválida e exige motivo para desfazer compra", () => {
    const ds = goldenDataSet();
    expect(() => changeVehicleStatus(ds, { user: users.ges }, "V1", "entregue", "x")).toThrow();
    const prep = changeVehicleStatus(ds, { user: users.pre }, "V1", "em_manutencao", "Ruído no motor");
    expect(prep.vehicles[0].status).toBe("em_manutencao");
    expect(() => changeVehicleStatus(prep, { user: users.ges }, "V1", "compra_desfeita", "  ")).toThrow(/motivo/);
  });
});

describe("permissões (§9) aplicadas nos comandos", () => {
  it("matriz básica", () => {
    expect(can("vendedor", "ver_custos")).toBe(false);
    expect(can("financeiro", "registrar_pagamento")).toBe(true);
    expect(can("preparacao", "registrar_venda")).toBe(false);
    expect(PERMISSIONS.parametros).toEqual(["administrador"]);
  });
  it("vendedor não altera parâmetros nem libera veículo", () => {
    const ds = goldenDataSet();
    expect(() => updateParams(ds, { user: users.ven }, { saleTaxRate: 0.2 })).toThrow(/permissão/);
    expect(() => releaseForSale(ds, { user: users.ven }, "V1", 100, 90)).toThrow(/permissão/);
  });
  it("preparação conclui tarefa e o custo vira despesa capitalizada (RN-07)", () => {
    let ds = changeVehicleStatus(goldenDataSet(), { user: users.pre }, "V1", "em_preparacao", "Retoque");
    ds = createTask(ds, { user: users.pre }, { vehicleId: "V1", stage: "estetica", title: "Polimento", assignee: "Estética", dueDate: "2026-12-02", plannedCost: 40_000 });
    ds = completeTask(ds, { user: users.pre }, ds.tasks[0].id, 45_000);
    const e = ds.expenses.at(-1)!;
    expect(e.capitalized).toBe(true);
    expect(e.vehicleId).toBe("V1");
    expect(e.amount).toBe(45_000);
    expect(ds.payables.some((p) => p.refId === e.id)).toBe(true);
  });
  it("liberação exige tarefas obrigatórias concluídas e mínimo ≤ anunciado", () => {
    let ds = changeVehicleStatus(goldenDataSet(), { user: users.pre }, "V1", "em_preparacao", "Retoque");
    ds = createTask(ds, { user: users.pre }, { vehicleId: "V1", stage: "fotos", title: "Fotos", assignee: "Equipe", dueDate: "2026-12-02", plannedCost: 0 });
    expect(() => releaseForSale(ds, { user: users.ges }, "V1", 7_690_000, 7_300_000)).toThrow(/tarefa/);
    expect(() => releaseForSale(ds, { user: users.ges }, "V1", 7_000_000, 7_300_000)).toThrow(/mínimo/);
  });
});

describe("regra de comissão (RN-11)", () => {
  const ds = goldenDataSet();
  it("12% do ganho, mínimo R$ 300, zero sem ganho", () => {
    expect(commissionForGain(ds, 730_000)).toBe(87_600);
    expect(commissionForGain(ds, 100_000)).toBe(30_000);
    expect(commissionForGain(ds, 0)).toBe(0);
    expect(commissionForGain(ds, -50_000)).toBe(0);
  });
});

describe("datas e períodos", () => {
  it("presets e comparação", () => {
    expect(presetPeriod("mes", "2026-11-30")).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(presetPeriod("trimestre", "2026-11-30")).toEqual({ start: "2026-10-01", end: "2026-11-30" });
    expect(presetPeriod("12m", "2026-11-30").start).toBe("2025-12-01");
    expect(comparePeriod({ start: "2026-11-01", end: "2026-11-30" }, "ano_anterior")).toEqual({ start: "2025-11-01", end: "2025-11-30" });
    expect(comparePeriod({ start: "2026-11-01", end: "2026-11-30" }, "anterior")?.start).toBe("2026-10-01");
    expect(monthEnd("2026-02-10")).toBe("2026-02-28");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
});
