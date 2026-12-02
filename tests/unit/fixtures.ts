import { DEFAULT_PARAMS } from "@/data/seed";
import type { DataSet, Expense, User, Vehicle } from "@/domain/types";

export const users: Record<string, User> = {
  adm: { id: "U-ADM", name: "Admin Teste", role: "administrador" },
  ges: { id: "U-GES", name: "Gestor Teste", role: "gestor" },
  fin: { id: "U-FIN", name: "Financeiro Teste", role: "financeiro" },
  ven: { id: "U-VEN", name: "Vendedor Teste", role: "vendedor", sellerId: "S1" },
  ven2: { id: "U-VEN2", name: "Vendedor Dois", role: "vendedor", sellerId: "S2" },
  pre: { id: "U-PRE", name: "Preparação Teste", role: "preparacao" },
};

export function vehicle(id: string, over: Partial<Vehicle> = {}): Vehicle {
  return {
    id,
    stockCode: id,
    brand: "Toyota",
    model: "Corolla",
    version: "2.0 XEi",
    yearMfg: 2022,
    yearModel: 2022,
    color: "Prata",
    km: 40_000,
    transmission: "Automático",
    fuel: "Flex",
    doors: 4,
    category: "Sedã",
    plate: `TST${id.slice(-4)}`,
    chassis: `FICT${id.padStart(13, "0")}`,
    status: "disponivel",
    locationId: "L1",
    acquisitionDate: "2026-10-01",
    acquisitionOrigin: "particular",
    buyerSellerId: "S1",
    acquisitionCost: 6_500_000,
    listPrice: 7_690_000,
    minPrice: 7_300_000,
    marketValue: 7_500_000,
    releasedAt: "2026-10-06",
    notes: "",
    rev: 0,
    docs: { regular: true, lien: false, inspection: "aprovado", pendingDebts: 0 },
    ...over,
  };
}

export function expense(id: string, vehicleId: string, amount: number, competence: string, category: Expense["category"] = "manutencao"): Expense {
  return {
    id,
    category,
    kind: "direta",
    nature: "variavel",
    capitalized: true,
    vehicleId,
    competence,
    amount,
    description: category,
    supplier: "Fornecedor",
    status: "ativa",
  };
}

/** DataSet mínimo com o caso dourado do planejamento §6.3 (aquisição 65.000 + 2.700 de preparação). */
export function goldenDataSet(): DataSet {
  return {
    params: { ...DEFAULT_PARAMS, referenceDate: "2026-11-30" },
    vehicles: [vehicle("V1")],
    movements: [
      { id: "M1", vehicleId: "V1", type: "compra", at: "2026-10-01T09:00", userId: "U-GES", toStatus: "aguardando_documentacao" },
      { id: "M2", vehicleId: "V1", type: "liberacao", at: "2026-10-06T09:00", userId: "U-GES", fromStatus: "aguardando_documentacao", toStatus: "disponivel" },
    ],
    expenses: [
      expense("E1", "V1", 150_000, "2026-10-02", "manutencao"),
      expense("E2", "V1", 50_000, "2026-10-03", "estetica"),
      expense("E3", "V1", 30_000, "2026-10-03", "documentacao"),
      expense("E4", "V1", 40_000, "2026-10-01", "transporte"),
    ],
    sales: [],
    revenues: [],
    receivables: [],
    receipts: [],
    payables: [],
    payments: [],
    commissions: [],
    sellers: [
      { id: "S1", name: "Vendedor Teste", hiredAt: "2020-01-01", hue: 10 },
      { id: "S2", name: "Vendedor Dois", hiredAt: "2020-01-01", hue: 80 },
    ],
    goals: [],
    customers: [
      { id: "C1", name: "Cliente Teste", phone: "(00) 90000-0001", email: "c1@exemplo.test", city: "—", origin: "Site", priceRange: "—", ownerSellerId: "S1", createdAt: "2026-10-01", consentMarketing: false },
      { id: "C2", name: "Cliente Dois", phone: "(00) 90000-0002", email: "c2@exemplo.test", city: "—", origin: "Site", priceRange: "—", ownerSellerId: "S2", createdAt: "2026-10-01", consentMarketing: false },
    ],
    leads: [],
    interactions: [],
    reservations: [],
    tasks: [],
    suppliers: [],
    locations: [{ id: "L1", name: "Pátio" }],
    users: Object.values(users),
    audit: [],
    seq: 0,
  };
}
