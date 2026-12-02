/**
 * Gerador determinístico da base de demonstração (DT-02).
 * Simula a operação dia a dia (compra → preparação → liberação → reserva/venda → entrega,
 * com cancelamentos, devoluções, leads, contas e metas). Mesma semente ⇒ mesma base.
 * Todos os dados são FICTÍCIOS: placas TST…, chassis FICT…, contatos em exemplo.test.
 */
import { addDays, addMonths, daysBetween, monthEnd, monthKey } from "@/domain/dates";
import type {
  AcquisitionOrigin,
  Cents,
  Commission,
  Customer,
  DataSet,
  Expense,
  ExpenseCategory,
  Fuel,
  ID,
  Interaction,
  Lead,
  LeadOrigin,
  LeadStage,
  LostReason,
  Movement,
  MovementType,
  Params,
  Payable,
  Payment,
  Receipt,
  Receivable,
  Reservation,
  Sale,
  Seller,
  Task,
  TaskStage,
  Transmission,
  User,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from "@/domain/types";

// ---------- PRNG determinístico (mulberry32) ----------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const REFERENCE_DATE = "2026-11-30";
export const HISTORY_START = "2025-11-01";

export const DEFAULT_PARAMS: Params = {
  referenceDate: REFERENCE_DATE,
  initialCash: 420_000_000,
  initialCashDate: "2025-07-01",
  saleTaxRate: 0.1,
  additionalRevenueTaxRate: 0.1133,
  incomeTaxRate: 0.24,
  commissionRate: 0.12,
  commissionMin: 30_000,
  carryingRateMonthly: 0.012,
  daysSupplyTarget: 45,
  ttlTargetDays: 5,
  ageWarnDays: 60,
  ageCriticalDays: 90,
  lowMarginThreshold: 0.06,
  inventoryCapCents: 420_000_000,
  reservationValidityDays: 3,
  purchaseApprovalLimit: 25_000_000,
  allocation: "por_veiculo",
};

interface ModelDef {
  brand: string;
  model: string;
  versions: string[];
  category: VehicleCategory;
  newPrice: number; // R$
  fuel: Fuel;
  doors: number;
  weight: number;
}

const CATALOG: ModelDef[] = [
  { brand: "Chevrolet", model: "Onix", versions: ["1.0 LT", "1.0 Turbo LTZ", "1.0 Turbo Premier"], category: "Hatch", newPrice: 98_000, fuel: "Flex", doors: 4, weight: 9 },
  { brand: "Chevrolet", model: "Onix Plus", versions: ["1.0 Turbo LT", "1.0 Turbo Premier"], category: "Sedã", newPrice: 104_000, fuel: "Flex", doors: 4, weight: 5 },
  { brand: "Chevrolet", model: "Tracker", versions: ["1.0 Turbo LT", "1.2 Turbo Premier"], category: "SUV", newPrice: 142_000, fuel: "Flex", doors: 4, weight: 6 },
  { brand: "Chevrolet", model: "S10", versions: ["2.8 LT Diesel 4x4", "2.8 High Country"], category: "Picape", newPrice: 255_000, fuel: "Diesel", doors: 4, weight: 2 },
  { brand: "Chevrolet", model: "Spin", versions: ["1.8 LT 7L", "1.8 Premier"], category: "Utilitário", newPrice: 118_000, fuel: "Flex", doors: 4, weight: 2 },
  { brand: "Fiat", model: "Argo", versions: ["1.0 Drive", "1.3 Trekking"], category: "Hatch", newPrice: 88_000, fuel: "Flex", doors: 4, weight: 7 },
  { brand: "Fiat", model: "Cronos", versions: ["1.3 Drive", "1.3 Precision CVT"], category: "Sedã", newPrice: 99_000, fuel: "Flex", doors: 4, weight: 3 },
  { brand: "Fiat", model: "Pulse", versions: ["1.3 Drive", "1.0 Turbo Impetus"], category: "SUV", newPrice: 122_000, fuel: "Flex", doors: 4, weight: 4 },
  { brand: "Fiat", model: "Strada", versions: ["1.3 Freedom CD", "1.3 Volcano CD"], category: "Picape", newPrice: 112_000, fuel: "Flex", doors: 4, weight: 6 },
  { brand: "Fiat", model: "Toro", versions: ["1.3 Turbo Freedom", "2.2 Diesel Ultra"], category: "Picape", newPrice: 175_000, fuel: "Flex", doors: 4, weight: 3 },
  { brand: "Fiat", model: "Mobi", versions: ["1.0 Like", "1.0 Trekking"], category: "Hatch", newPrice: 74_000, fuel: "Flex", doors: 4, weight: 4 },
  { brand: "Volkswagen", model: "Polo", versions: ["1.0 TSI Comfortline", "1.0 TSI Highline"], category: "Hatch", newPrice: 104_000, fuel: "Flex", doors: 4, weight: 6 },
  { brand: "Volkswagen", model: "Virtus", versions: ["1.0 TSI Comfortline", "1.4 TSI Exclusive"], category: "Sedã", newPrice: 125_000, fuel: "Flex", doors: 4, weight: 3 },
  { brand: "Volkswagen", model: "T-Cross", versions: ["1.0 TSI Comfortline", "1.4 TSI Highline"], category: "SUV", newPrice: 152_000, fuel: "Flex", doors: 4, weight: 6 },
  { brand: "Volkswagen", model: "Nivus", versions: ["1.0 TSI Comfortline", "1.0 TSI Highline"], category: "SUV", newPrice: 138_000, fuel: "Flex", doors: 4, weight: 4 },
  { brand: "Volkswagen", model: "Saveiro", versions: ["1.6 Robust CS", "1.6 Extreme CD"], category: "Picape", newPrice: 108_000, fuel: "Flex", doors: 2, weight: 2 },
  { brand: "Volkswagen", model: "Amarok", versions: ["3.0 V6 Highline", "2.0 Comfortline"], category: "Picape", newPrice: 295_000, fuel: "Diesel", doors: 4, weight: 1 },
  { brand: "Hyundai", model: "HB20", versions: ["1.0 Comfort", "1.0 Turbo Platinum"], category: "Hatch", newPrice: 94_000, fuel: "Flex", doors: 4, weight: 8 },
  { brand: "Hyundai", model: "HB20S", versions: ["1.0 Comfort Plus", "1.0 Turbo Platinum"], category: "Sedã", newPrice: 102_000, fuel: "Flex", doors: 4, weight: 3 },
  { brand: "Hyundai", model: "Creta", versions: ["1.0 Turbo Comfort", "2.0 Ultimate"], category: "SUV", newPrice: 158_000, fuel: "Flex", doors: 4, weight: 5 },
  { brand: "Toyota", model: "Corolla", versions: ["2.0 GLi", "2.0 XEi", "1.8 Altis Hybrid"], category: "Sedã", newPrice: 178_000, fuel: "Flex", doors: 4, weight: 6 },
  { brand: "Toyota", model: "Corolla Cross", versions: ["2.0 XR", "1.8 XRX Hybrid"], category: "SUV", newPrice: 198_000, fuel: "Híbrido", doors: 4, weight: 4 },
  { brand: "Toyota", model: "Hilux", versions: ["2.8 SRV 4x4", "2.8 SRX Plus"], category: "Picape", newPrice: 305_000, fuel: "Diesel", doors: 4, weight: 2 },
  { brand: "Toyota", model: "Yaris", versions: ["1.5 XL", "1.5 XLS"], category: "Hatch", newPrice: 110_000, fuel: "Flex", doors: 4, weight: 2 },
  { brand: "Honda", model: "City", versions: ["1.5 EXL", "1.5 Touring"], category: "Sedã", newPrice: 134_000, fuel: "Flex", doors: 4, weight: 3 },
  { brand: "Honda", model: "HR-V", versions: ["1.5 EXL", "1.5 Turbo Touring"], category: "SUV", newPrice: 172_000, fuel: "Flex", doors: 4, weight: 4 },
  { brand: "Honda", model: "Civic", versions: ["2.0 EXL", "2.0 Touring Hybrid"], category: "Sedã", newPrice: 190_000, fuel: "Flex", doors: 4, weight: 2 },
  { brand: "Jeep", model: "Renegade", versions: ["1.3 Turbo Longitude", "1.3 Turbo Trailhawk"], category: "SUV", newPrice: 142_000, fuel: "Flex", doors: 4, weight: 5 },
  { brand: "Jeep", model: "Compass", versions: ["1.3 Turbo Longitude", "2.0 Diesel Limited"], category: "SUV", newPrice: 198_000, fuel: "Flex", doors: 4, weight: 5 },
  { brand: "Renault", model: "Kwid", versions: ["1.0 Zen", "1.0 Intense"], category: "Hatch", newPrice: 72_000, fuel: "Flex", doors: 4, weight: 3 },
  { brand: "Renault", model: "Duster", versions: ["1.6 Zen CVT", "1.3 Turbo Iconic"], category: "SUV", newPrice: 128_000, fuel: "Flex", doors: 4, weight: 3 },
  { brand: "Nissan", model: "Kicks", versions: ["1.6 Advance", "1.6 Exclusive"], category: "SUV", newPrice: 138_000, fuel: "Flex", doors: 4, weight: 4 },
  { brand: "Nissan", model: "Versa", versions: ["1.6 Advance", "1.6 Exclusive"], category: "Sedã", newPrice: 118_000, fuel: "Flex", doors: 4, weight: 2 },
  { brand: "BMW", model: "320i", versions: ["2.0 GP", "2.0 M Sport"], category: "Sedã", newPrice: 310_000, fuel: "Gasolina", doors: 4, weight: 1 },
  { brand: "Audi", model: "A3 Sedan", versions: ["2.0 Performance", "1.4 TFSI Prestige"], category: "Sedã", newPrice: 235_000, fuel: "Gasolina", doors: 4, weight: 1 },
  { brand: "Ford", model: "Mustang", versions: ["5.0 V8 GT Performance"], category: "Esportivo", newPrice: 520_000, fuel: "Gasolina", doors: 2, weight: 0.4 },
  { brand: "Ford", model: "Ranger", versions: ["3.0 V6 Limited", "2.0 XLS Diesel"], category: "Picape", newPrice: 280_000, fuel: "Diesel", doors: 4, weight: 2 },
];

const COLORS = ["Branco", "Prata", "Preto", "Cinza", "Vermelho", "Azul", "Bege", "Verde"];
const FIRST = ["Ana", "Bruno", "Carla", "Daniel", "Eduarda", "Felipe", "Gabriela", "Henrique", "Isabela", "João", "Karina", "Lucas", "Mariana", "Nicolas", "Olívia", "Paulo", "Rafaela", "Samuel", "Tatiana", "Vinícius", "Yasmin", "Arthur", "Beatriz", "Caio", "Débora", "Enzo", "Fernanda", "Gustavo", "Helena", "Igor", "Júlia", "Leonardo", "Marcela", "Otávio", "Priscila", "Renato", "Sofia", "Thiago", "Valéria", "Wesley"];
const LAST = ["Almeida", "Barbosa", "Cardoso", "Duarte", "Esteves", "Ferraz", "Gomes", "Holanda", "Ibrahim", "Jardim", "Lacerda", "Moraes", "Nogueira", "Oliveira", "Pacheco", "Queiroz", "Rezende", "Sampaio", "Teixeira", "Uchoa", "Vasconcelos", "Xavier", "Azevedo", "Brandão", "Coutinho", "Dantas", "Freitas", "Guimarães", "Leal", "Machado", "Pires", "Rocha", "Siqueira", "Toledo", "Viana"];
const CITIES = ["Campinas", "Valinhos", "Vinhedo", "Sumaré", "Hortolândia", "Paulínia", "Indaiatuba", "Americana", "Jundiaí"];
const ORIGINS: LeadOrigin[] = ["Instagram", "WhatsApp", "Site", "Indicação", "Portais", "Loja física"];
const ORIGIN_W = [0.22, 0.26, 0.14, 0.12, 0.18, 0.08];
const LOST_REASONS: LostReason[] = ["Preço", "Financiamento negado", "Comprou em outra loja", "Desistiu", "Veículo vendido a outro cliente", "Sem contato", "Outro"];
const LOST_W = [0.27, 0.16, 0.2, 0.13, 0.06, 0.14, 0.04];
const FINANCERS = ["Banco Alfa Financiamentos", "Financeira Beta", "Crédito Gama Auto"];
const SEASON: Record<string, number> = { "01": 0.9, "02": 0.74, "03": 1.15, "04": 1.0, "05": 1.02, "06": 0.95, "07": 1.0, "08": 1.05, "09": 0.98, "10": 1.04, "11": 1.0, "12": 1.18 };

const round100 = (reais: number) => Math.round(reais / 100) * 100;
const toCents = (reais: number): Cents => Math.round(reais * 100);
const listPriceFrom = (reais: number) => Math.max(100, round100(reais) - 100); // xx.900

export interface SeedOptions {
  seed?: number;
  /** multiplicador de volume (teste de desempenho: 10) */
  scale?: number;
}

export function generateDataSet(opts: SeedOptions = {}): DataSet {
  const rand = mulberry32(opts.seed ?? 20261130);
  const scale = opts.scale ?? 1;
  const r = (a: number, b: number) => a + (b - a) * rand();
  const ri = (a: number, b: number) => Math.floor(r(a, b + 1));
  const chance = (p: number) => rand() < p;
  const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
  const pickW = <T,>(xs: T[], ws: number[]): T => {
    const tot = ws.reduce((a, b) => a + b, 0);
    let x = rand() * tot;
    for (let i = 0; i < xs.length; i++) {
      x -= ws[i];
      if (x <= 0) return xs[i];
    }
    return xs[xs.length - 1];
  };
  const poisson = (lambda: number) => {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= rand();
    } while (p > L);
    return k - 1;
  };

  let seq = 0;
  const nid = (prefix: string) => `${prefix}-${String(++seq).padStart(5, "0")}`;
  const REF = REFERENCE_DATE;

  // ---------- Cadastros ----------
  const locations = [
    { id: "LOC-1", name: "Pátio principal" },
    { id: "LOC-2", name: "Showroom" },
    { id: "LOC-3", name: "Oficina parceira" },
    { id: "LOC-4", name: "Estética terceirizada" },
  ];
  const suppliers = [
    { id: "FOR-1", name: "Repasse Norte Veículos (fictício)", type: "loja" as const },
    { id: "FOR-2", name: "Leilões Demonstração (fictício)", type: "leilao" as const },
    { id: "FOR-3", name: "Concessionária Exemplo (fictícia)", type: "concessionaria" as const },
    { id: "FOR-4", name: "Parceiro Seminovos Sul (fictício)", type: "loja" as const },
  ];

  const sellerDefs: Array<[string, string, string?]> = [
    ["Rafaela Moraes", "2021-03-08"],
    ["Bruno Teixeira", "2019-07-15"],
    ["Camila Duarte", "2022-01-10"],
    ["Diego Sampaio", "2020-05-04"],
    ["Fernanda Lacerda", "2023-02-13"],
    ["Gustavo Pacheco", "2018-09-03"],
    ["Helena Coutinho", "2022-08-22"],
    ["Igor Nogueira", "2024-04-01"],
    ["Juliana Freitas", "2026-03-02"],
    ["Marcos Viana", "2020-11-16", "2026-07-31"],
  ];
  const sellers: Seller[] = sellerDefs.map(([name, hiredAt, terminatedAt], i) => ({ id: `VND-${i + 1}`, name, hiredAt, terminatedAt, hue: (i * 37) % 360 }));
  const sellerSkill = sellers.map(() => r(0.75, 1.3));
  const users: User[] = [
    { id: "USR-ADM", name: "Patrícia Andrade (proprietária)", role: "administrador" },
    { id: "USR-GES", name: "Ricardo Lemos (gerente)", role: "gestor" },
    { id: "USR-FIN", name: "Sônia Reis (financeiro)", role: "financeiro" },
    { id: "USR-PRE", name: "Edson Prado (preparação)", role: "preparacao" },
    ...sellers.map((s, i) => ({ id: `USR-V${i + 1}`, name: s.name, role: "vendedor" as const, sellerId: s.id })),
  ];
  const activeSellers = (d: string) => sellers.filter((s, i) => s.hiredAt <= d && (!s.terminatedAt || s.terminatedAt >= d) && i >= 0);
  const userOfSeller = (sid: ID) => users.find((u) => u.sellerId === sid)!.id;

  const vehicles: Vehicle[] = [];
  const movements: Movement[] = [];
  const expenses: Expense[] = [];
  const sales: Sale[] = [];
  const revenues: DataSet["revenues"] = [];
  const receivables: Receivable[] = [];
  const receipts: Receipt[] = [];
  const payables: Payable[] = [];
  const payments: Payment[] = [];
  const commissions: Commission[] = [];
  const customers: Customer[] = [];
  const leads: Lead[] = [];
  const interactions: Interaction[] = [];
  const reservations: Reservation[] = [];
  const tasks: Task[] = [];
  const audit: DataSet["audit"] = [];

  // relógio por veículo para manter a ordem das movimentações no mesmo dia
  const clock = new Map<ID, { day: string; minute: number }>();
  const stamp = (vid: ID, day: string) => {
    const c = clock.get(vid);
    const minute = c && c.day === day ? c.minute + 7 : 8 * 60 + ri(0, 90);
    clock.set(vid, { day, minute });
    return `${day}T${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  };
  const move = (v: Vehicle, type: MovementType, day: string, to: VehicleStatus | undefined, userId: ID, extra: Partial<Movement> = {}) => {
    movements.push({ id: nid("MOV"), vehicleId: v.id, type, at: stamp(v.id, day), userId, fromStatus: movements.length && v.status ? v.status : undefined, toStatus: to, ...extra });
    if (to) v.status = to;
    v.rev += 1;
  };

  // contas a pagar com pagamento simulado
  const payable = (origin: Payable["origin"], refId: ID, counterparty: string, due: string, amount: Cents, description: string, payLag = 0, unpaidProb = 0) => {
    const p: Payable = { id: nid("PAG"), origin, refId, counterparty, dueDate: due, amount, canceled: false, description };
    payables.push(p);
    const payDay = addDays(due, payLag);
    if (payDay <= REF && !(due > addDays(REF, -25) && chance(unpaidProb))) payments.push({ id: nid("PGT"), payableId: p.id, date: payDay, amount });
    return p;
  };

  const customerFor = (day: string, sellerId: ID, origin: LeadOrigin): Customer => {
    if (customers.length > 40 && chance(0.06)) return pick(customers); // cliente recorrente
    const name = `${pick(FIRST)} ${pick(LAST)} ${pick(LAST)}`;
    const n = customers.length + 1;
    const c: Customer = {
      id: nid("CLI"),
      name,
      phone: `(00) 9${String(1000 + (n % 9000)).padStart(4, "0")}-${String((n * 37) % 10000).padStart(4, "0")}`,
      email: `${name.split(" ")[0].normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase()}.${n}@exemplo.test`,
      city: pick(CITIES),
      origin,
      priceRange: pick(["Até R$ 80 mil", "R$ 80–120 mil", "R$ 120–180 mil", "Acima de R$ 180 mil"]),
      ownerSellerId: sellerId,
      createdAt: day,
      consentMarketing: chance(0.62),
    };
    customers.push(c);
    return c;
  };

  // ---------- Aquisição ----------
  let plateN = 0;
  const newVehicle = (day: string, origin: AcquisitionOrigin, opts: { forcedModel?: ModelDef; status?: VehicleStatus } = {}): Vehicle => {
    const m = opts.forcedModel ?? pickW(CATALOG, CATALOG.map((c) => c.weight));
    const yearModel = ri(2018, 2025);
    const age = 2026 - yearModel;
    const km = Math.max(3_000, Math.round((age * r(9_000, 17_000) + r(0, 9_000)) / 100) * 100);
    const market = m.newPrice * Math.pow(0.9, age) * (1 - Math.min(0.12, km / 1_500_000)) * r(0.97, 1.03);
    const acqFactor = origin === "leilao" ? r(0.79, 0.85) : origin === "troca" ? r(0.86, 0.91) : r(0.85, 0.905);
    const n = plateN++;
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const supplierId = origin === "fornecedor" ? pick(["FOR-1", "FOR-3", "FOR-4"]) : origin === "leilao" ? "FOR-2" : origin === "repasse" ? "FOR-3" : undefined;
    const v: Vehicle = {
      id: `VEI-${String(n + 1).padStart(4, "0")}`,
      stockCode: `E${String(n + 1).padStart(4, "0")}`,
      brand: m.brand,
      model: m.model,
      version: pick(m.versions),
      yearMfg: chance(0.3) ? yearModel - 1 : yearModel,
      yearModel,
      color: pick(COLORS),
      km,
      transmission: (m.category === "Picape" || m.newPrice > 130_000 ? pick(["Automático", "Automático", "CVT"]) : pick(["Manual", "Automático", "CVT"])) as Transmission,
      fuel: m.fuel,
      doors: m.doors,
      category: m.category,
      plate: `TST${Math.floor(n / 100) % 10}${letters[Math.floor(n / 10) % 26]}${String(n % 100).padStart(2, "0")}`,
      chassis: `FICT${String(n + 1).padStart(13, "0")}`,
      status: opts.status ?? "aguardando_documentacao",
      locationId: "LOC-1",
      acquisitionDate: day,
      acquisitionOrigin: origin,
      supplierId,
      buyerSellerId: pick(activeSellers(day)).id,
      acquisitionCost: toCents(round100(market * acqFactor)),
      listPrice: toCents(listPriceFrom(market * r(1.025, 1.075))),
      minPrice: 0,
      marketValue: toCents(round100(market)),
      notes: "",
      rev: 0,
      docs: { regular: true, lien: false, inspection: chance(0.85) ? "aprovado" : "apontamento", pendingDebts: 0 },
    };
    v.minPrice = toCents(round100((v.listPrice / 100) * r(0.94, 0.965)));
    vehicles.push(v);
    return v;
  };

  const directExpense = (v: Vehicle, day: string, category: ExpenseCategory, amount: Cents, description: string, supplier: string, taskId?: ID, capitalized = true, saleId?: ID) => {
    const e: Expense = { id: nid("DSP"), category, kind: "direta", nature: "variavel", capitalized, vehicleId: v.id, taskId, saleId, competence: day, amount, description, supplier, status: "ativa" };
    expenses.push(e);
    payable("despesa", e.id, supplier, addDays(day, 15), amount, `${description} — ${v.plate}`, ri(0, 3), 0.25);
    return e;
  };

  /** Plano de preparação: cria tarefas e despesas; retorna data de liberação. */
  const prepare = (v: Vehicle, day: string, slow = false): string => {
    const steps: Array<[TaskStage, string, ExpenseCategory, number, number, number, string]> = [
      ["inspecao", "Inspeção de entrada e checklist", "higienizacao", 1, 0, 0, "Equipe interna"],
      ["mecanica", "Revisão mecânica e reparos", "manutencao", 0.62, 300, 3_600, "Oficina parceira"],
      ["funilaria", "Funilaria e pintura", "funilaria", 0.3, 600, 4_800, "Funilaria Exemplo"],
      ["estetica", "Polimento e higienização", "estetica", 1, 350, 1_300, "Estética terceirizada"],
      ["documentacao", "Vistoria, transferência e regularização", "documentacao", 1, 250, 780, "Despachante Exemplo"],
      ["fotos", "Fotos para anúncio", "higienizacao", 1, 0, 0, "Equipe interna"],
    ];
    let cursor = day;
    let maintenance = false;
    for (const [stage, title, cat, prob, min, max, who] of steps) {
      if (!chance(prob)) continue;
      const dur = stage === "documentacao" ? ri(1, slow ? 9 : 4) : ri(0, slow ? 5 : 2);
      const start = cursor;
      const due = addDays(start, Math.max(1, dur));
      const done = addDays(start, dur + (chance(0.12) ? ri(1, 3) : 0));
      const planned = min ? toCents(round100(r(min, max))) : 0;
      const actual = planned ? Math.round(planned * r(0.85, 1.25) / 100) * 100 : 0;
      const t: Task = { id: nid("TAR"), vehicleId: v.id, stage, title, assignee: who, createdAt: day, dueDate: due, plannedCost: planned, status: "pendente", mandatory: true };
      tasks.push(t);
      if (done <= REF) {
        t.status = "concluida";
        t.completedAt = done;
        t.actualCost = actual;
        if (actual > 0) directExpense(v, done, cat, actual, title, who, t.id);
      } else if (start <= REF) {
        t.status = "andamento";
      }
      if (stage === "mecanica" && dur >= 2 && !maintenance) {
        maintenance = true;
        if (start <= REF) move(v, "envio_manutencao", start, "em_manutencao", "USR-PRE", { toLocationId: "LOC-3", fromLocationId: "LOC-1" });
        if (done <= REF) move(v, "envio_preparacao", done, "em_preparacao", "USR-PRE", { toLocationId: "LOC-1", fromLocationId: "LOC-3" });
      }
      cursor = stage === "documentacao" ? cursor : done;
      if (stage === "documentacao") cursor = done > cursor ? done : cursor;
    }
    if (chance(0.35)) {
      const amount = toCents(round100(r(200, 850)));
      if (day <= REF) directExpense(v, day, "transporte", amount, "Transporte do veículo até a loja", "Transportadora Exemplo");
    }
    return addDays(cursor, 1);
  };

  const pending = new Map<ID, string>(); // veículo → data de liberação
  const acquire = (day: string, origin: AcquisitionOrigin, slow = false, forcedModel?: ModelDef) => {
    const v = newVehicle(day, origin, { forcedModel });
    move(v, origin === "troca" ? "troca_recebida" : "compra", day, "aguardando_documentacao", "USR-GES", { refType: "purchase" });
    payable("aquisicao", v.id, origin === "troca" ? "Cliente (troca — compensação)" : v.supplierId ? suppliers.find((s) => s.id === v.supplierId)!.name : "Particular (vendedor do veículo)", addDays(day, 2), v.acquisitionCost, `Aquisição ${v.brand} ${v.model} ${v.plate}`, 0);
    if (origin === "troca") {
      // compensação: não há saída de caixa — remove o pagamento gerado e cancela a conta
      const p = payables[payables.length - 1];
      p.canceled = true;
      p.description += " (quitada por compensação na venda)";
      const i = payments.findIndex((x) => x.payableId === p.id);
      if (i >= 0) payments.splice(i, 1);
    }
    const d1 = addDays(day, ri(1, 4));
    if (d1 <= REF) move(v, "envio_preparacao", d1, "em_preparacao", "USR-PRE");
    const release = prepare(v, d1, slow);
    pending.set(v.id, release);
    return v;
  };

  // ---------- Estoque inicial (adquirido antes do início do histórico) ----------
  const simStart = HISTORY_START;
  const initialCount = Math.round(46 * scale);
  for (let i = 0; i < initialCount; i++) {
    const day = addDays(simStart, -ri(5, 120));
    acquire(day, pickW(["particular", "fornecedor", "leilao", "repasse"] as AcquisitionOrigin[], [0.45, 0.3, 0.15, 0.1]));
  }

  // ---------- Simulação dia a dia ----------
  const reservedFor = new Map<ID, { resId: ID; saleDay: string; customer: Customer; sellerId: ID; lead: Lead; willCancel: boolean }>();
  const scheduledDelivery = new Map<ID, string>(); // saleId → dia
  const scheduledCancel = new Map<ID, { day: string; afterDelivery: boolean }>();
  const slowSellers = new Set<ID>(); // encalhados

  const leadFor = (saleDay: string, sellerId: ID, won: boolean): { lead: Lead; customer: Customer } => {
    const origin = pickW(ORIGINS, ORIGIN_W);
    const created = addDays(saleDay, -ri(2, 38));
    const customer = customerFor(created, sellerId, origin);
    const lead: Lead = { id: nid("LEAD"), customerId: customer.id, sellerId, origin, stage: won ? "negociacao" : "novo", createdAt: created, lastContactAt: saleDay, interestVehicleIds: [] };
    leads.push(lead);
    const steps: Interaction["type"][] = ["mensagem", "ligação", "visita", "test-drive", "proposta"];
    const n = ri(2, 5);
    for (let k = 0; k < n; k++) {
      const at = addDays(created, Math.round(((daysBetween(created, saleDay) || 1) * k) / n));
      interactions.push({ id: nid("INT"), leadId: lead.id, at: `${at}T${String(9 + k).padStart(2, "0")}:15`, type: steps[Math.min(k, steps.length - 1)], note: ["Primeiro contato pelo canal de origem", "Cliente pediu fotos e laudo", "Visita à loja", "Test-drive realizado", "Proposta enviada"][Math.min(k, 4)], userId: userOfSeller(sellerId) });
    }
    return { lead, customer };
  };

  const doSale = (day: string, v: Vehicle, sellerId: ID, customer: Customer, lead: Lead | undefined, resId?: ID) => {
    const age = daysBetween(v.acquisitionDate, day);
    const discRate = Math.min(0.09, r(0, 0.035) + (age > 60 ? r(0.01, 0.03) : 0) + (age > 90 ? r(0.01, 0.025) : 0));
    let price = toCents(round100((v.listPrice / 100) * (1 - discRate)));
    if (price < v.minPrice && chance(0.8)) price = v.minPrice;
    const shared = chance(0.09) ? pick(activeSellers(day).filter((s) => s.id !== sellerId)) : undefined;
    const sellersSplit = shared ? [{ sellerId, share: 0.5 }, { sellerId: shared.id, share: 0.5 }] : [{ sellerId, share: 1 }];
    const saleId = nid("VEN");
    const mode = pickW(["avista", "financiamento", "parcelado"], [0.36, 0.52, 0.12]);
    const withTrade = chance(0.2);
    const pays: Sale["payments"] = [];
    let remaining = price;
    const res = resId ? reservations.find((x) => x.id === resId) : undefined;
    if (res && res.deposit > 0) {
      pays.push({ method: "sinal", amount: res.deposit });
      remaining -= res.deposit;
    }
    let tradeVehicle: Vehicle | undefined;
    if (withTrade && day <= REF) {
      tradeVehicle = acquire(day, "troca");
      // carro de troca mais caro que 60% do saldo: representa uma unidade mais simples (preços coerentes entre si)
      const cap = Math.round(remaining * 0.6);
      if (tradeVehicle.acquisitionCost > cap) {
        const f = cap / tradeVehicle.acquisitionCost;
        tradeVehicle.acquisitionCost = Math.round((tradeVehicle.acquisitionCost * f) / 10_000) * 10_000;
        tradeVehicle.marketValue = Math.round((tradeVehicle.marketValue * f) / 10_000) * 10_000;
        tradeVehicle.listPrice = Math.round((tradeVehicle.listPrice * f) / 10_000) * 10_000 - 10_000;
        tradeVehicle.minPrice = Math.round((tradeVehicle.listPrice * 0.955) / 10_000) * 10_000;
        tradeVehicle.km += 25_000;
      }
      const tradeValue = tradeVehicle.acquisitionCost;
      // ajusta a conta compensada criada em acquire
      const comp = payables.filter((p) => p.refId === tradeVehicle!.id && p.origin === "aquisicao");
      comp.forEach((p) => (p.amount = tradeValue));
      pays.push({ method: "troca", amount: tradeValue });
      remaining -= tradeValue;
    }
    let financeFee = 0;
    let institution: string | undefined;
    if (mode === "financiamento" && remaining > 2_000_000) {
      const entry = Math.round((remaining * r(0.2, 0.4)) / 10_000) * 10_000;
      if (entry > 0) pays.push({ method: "avista", amount: entry });
      pays.push({ method: "financiamento", amount: remaining - entry });
      institution = pick(FINANCERS);
      financeFee = chance(0.3) ? toCents(round100(r(150, 600))) : 0;
    } else if (mode === "parcelado" && remaining > 1_000_000) {
      const entry = Math.round((remaining * 0.4) / 10_000) * 10_000;
      pays.push({ method: "avista", amount: entry });
      pays.push({ method: "parcelado", amount: remaining - entry });
    } else {
      pays.push({ method: "avista", amount: remaining });
    }
    const merged: Sale["payments"] = [];
    for (const p of pays) {
      const m = merged.find((x) => x.method === p.method);
      if (m) m.amount += p.amount;
      else merged.push({ ...p });
    }
    const sale: Sale = {
      id: saleId, vehicleId: v.id, customerId: customer.id, leadId: lead?.id, sellers: sellersSplit, date: day,
      listPriceAtSale: v.listPrice, price, payments: merged, tradeInVehicleId: tradeVehicle?.id, financeInstitution: institution,
      financeFee, status: "valida", deliveryBlockers: [],
      belowMinApprovedBy: price < v.minPrice ? "USR-GES" : undefined,
    };
    sales.push(sale);
    if (lead) {
      lead.stage = "ganho";
      lead.closedAt = day;
      lead.saleId = saleId;
      lead.interestVehicleIds = [v.id];
    }
    move(v, "venda", day, "vendido", userOfSeller(sellerId), { refType: "sale", refId: saleId });
    // custo no momento da venda
    const ctv = v.acquisitionCost + expenses.filter((e) => e.vehicleId === v.id && e.capitalized && e.status === "ativa" && e.competence <= day).reduce((a, e) => a + e.amount, 0);
    const gain = price - ctv;
    const total = gain > 0 ? Math.max(DEFAULT_PARAMS.commissionMin, Math.round(gain * DEFAULT_PARAMS.commissionRate)) : 0;
    let alloc = 0;
    sellersSplit.forEach((sp, i) => {
      const amount = i === sellersSplit.length - 1 ? total - alloc : Math.round(total * sp.share);
      alloc += amount;
      if (amount <= 0) return;
      const c: Commission = { id: nid("COM"), saleId, sellerId: sp.sellerId, competence: day, base: gain, amount, state: "provisionada", ruleVersion: 1 };
      commissions.push(c);
    });
    if (financeFee > 0) payable("despesa", saleId, institution ?? "Instituição financeira", addDays(day, 7), financeFee, `Taxa financeira — venda ${saleId}`, 0);
    if (institution && chance(0.55)) revenues.push({ id: nid("RAD"), category: "retorno_financiamento", saleId, competence: day, amount: toCents(round100(r(300, 1_400))), description: `Retorno ${institution}` });
    // recebíveis
    for (const p of merged) {
      if (p.method === "avista") {
        const rec: Receivable = { id: nid("REC"), saleId, kind: "venda", counterparty: customer.name, number: 1, of: 1, dueDate: day, amount: p.amount, canceled: false };
        receivables.push(rec);
        const lag = ri(0, 2);
        if (addDays(day, lag) <= REF) receipts.push({ id: nid("RCB"), receivableId: rec.id, date: addDays(day, lag), amount: p.amount, method: pick(["PIX", "TED", "Cartão de débito"]) });
      } else if (p.method === "financiamento") {
        const rec: Receivable = { id: nid("REC"), saleId, kind: "financiamento", counterparty: institution!, number: 1, of: 1, dueDate: addDays(day, 7), amount: p.amount, canceled: false };
        receivables.push(rec);
        const lag = ri(2, 9);
        if (addDays(day, lag) <= REF) receipts.push({ id: nid("RCB"), receivableId: rec.id, date: addDays(day, lag), amount: p.amount, method: "TED" });
      } else if (p.method === "parcelado") {
        const n = pick([4, 6, 8, 10]);
        const each = Math.floor(p.amount / n);
        const lateCustomer = chance(0.22);
        for (let i = 1; i <= n; i++) {
          const due = addMonths(day, i);
          const rec: Receivable = { id: nid("REC"), saleId, kind: "parcela", counterparty: customer.name, number: i, of: n, dueDate: due, amount: i === n ? p.amount - each * (n - 1) : each, canceled: false };
          receivables.push(rec);
          const lag = lateCustomer ? ri(5, 40) : ri(-2, 3);
          const payDay = addDays(due, lag);
          if (payDay <= REF) receipts.push({ id: nid("RCB"), receivableId: rec.id, date: payDay < day ? day : payDay, amount: rec.amount, method: "Boleto" });
        }
      }
    }
    // entrega
    const blockersFree = addDays(day, mode === "financiamento" ? ri(3, 12) : ri(1, 5));
    scheduledDelivery.set(saleId, blockersFree);
    return sale;
  };

  let day = simStart;
  const daily: Record<string, number> = {};
  const lostLeadQueue: string[] = [];
  while (day <= REF) {
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    const open = dow !== 0;
    // liberações agendadas
    for (const [vid, rel] of pending) {
      if (rel > day) continue;
      const v = vehicles.find((x) => x.id === vid)!;
      pending.delete(vid);
      if (!["em_preparacao", "em_manutencao", "aguardando_documentacao"].includes(v.status)) continue;
      v.releasedAt = rel;
      move(v, "liberacao", rel, "disponivel", "USR-GES", { toLocationId: chance(0.4) ? "LOC-2" : "LOC-1" });
      v.locationId = chance(0.4) ? "LOC-2" : "LOC-1";
      if (chance(0.05)) slowSellers.add(v.id);
    }
    // entregas
    for (const [sid, dd] of scheduledDelivery) {
      if (dd > day) continue;
      const s = sales.find((x) => x.id === sid)!;
      scheduledDelivery.delete(sid);
      if (s.status !== "valida") continue;
      const v = vehicles.find((x) => x.id === s.vehicleId)!;
      // tarefa de entrega (preparação de entrega, despesa variável)
      if (chance(0.25)) {
        const t: Task = { id: nid("TAR"), vehicleId: v.id, stage: "entrega", title: "Revisão e higienização de entrega", assignee: "Equipe interna", createdAt: s.date, dueDate: dd, plannedCost: 25_000, status: "concluida", completedAt: dd, actualCost: toCents(round100(r(150, 450))), mandatory: true };
        tasks.push(t);
        directExpense(v, dd, "preparacao_entrega", t.actualCost!, t.title, t.assignee, t.id, false, s.id);
      }
      s.deliveredAt = dd;
      move(v, "entrega", dd, "entregue", "USR-GES", { refType: "sale", refId: s.id });
    }
    // cancelamentos agendados
    for (const [sid, c] of scheduledCancel) {
      if (c.day > day) continue;
      scheduledCancel.delete(sid);
      const s = sales.find((x) => x.id === sid)!;
      if (s.status !== "valida") continue;
      if (!c.afterDelivery && s.deliveredAt) continue;
      if (c.afterDelivery && !s.deliveredAt) continue;
      if (s.tradeInVehicleId) continue; // simplificação da base: não cancela vendas com troca
      const v = vehicles.find((x) => x.id === s.vehicleId)!;
      s.status = c.afterDelivery ? "devolvida" : "cancelada";
      s.canceledAt = day;
      s.cancelReason = c.afterDelivery ? pick(["Cliente desistiu dentro do prazo de devolução", "Defeito apontado pelo cliente"]) : pick(["Financiamento recusado após contrato", "Cliente desistiu antes da entrega", "Divergência documental"]);
      for (const cm of commissions.filter((x) => x.saleId === s.id && !x.reversalOf && x.amount > 0)) {
        cm.state = "estornada";
        commissions.push({ ...cm, id: nid("COM"), competence: day, amount: -cm.amount, state: "estornada", reversalOf: cm.id });
      }
      let got = 0;
      for (const rec of receivables.filter((x) => x.saleId === s.id && !x.canceled)) {
        got += receipts.filter((x) => x.receivableId === rec.id && x.date <= day).reduce((a, b) => a + b.amount, 0);
        // remove recebimentos futuros que a simulação havia previsto
        for (let i = receipts.length - 1; i >= 0; i--) if (receipts[i].receivableId === rec.id && receipts[i].date > day) receipts.splice(i, 1);
        rec.canceled = true;
      }
      const retained = c.afterDelivery ? Math.round(got * 0.03) : 0;
      if (got - retained > 0) payable("devolucao_cliente", s.id, "Cliente (devolução)", addDays(day, 3), got - retained, `Devolução de valores — ${s.id}`, 0);
      if (retained > 0) revenues.push({ id: nid("RAD"), category: "retencao_devolucao", saleId: s.id, competence: day, amount: retained, description: "Retenção contratual na devolução" });
      const lead = leads.find((l) => l.id === s.leadId);
      if (lead) {
        lead.stage = "perdido";
        lead.lostReason = c.afterDelivery ? "Desistiu" : pick(["Financiamento negado", "Desistiu"] as LostReason[]);
        lead.closedAt = day;
      }
      if (c.afterDelivery) {
        move(v, "devolucao", day, "devolvido", "USR-GES", { refType: "sale", refId: s.id, note: s.cancelReason });
        directExpense(v, day, "perda_devolucao", toCents(round100(r(600, 1_500))), "Custos de devolução (perda)", "Diversos", undefined, false, s.id);
        move(v, "envio_preparacao", addDays(day, 1) <= REF ? addDays(day, 1) : day, "em_preparacao", "USR-PRE");
        pending.set(v.id, addDays(day, ri(4, 8)));
      } else {
        move(v, "cancelamento_venda", day, "disponivel", "USR-GES", { refType: "sale", refId: s.id, note: s.cancelReason });
      }
    }
    // reservas que viram venda hoje
    for (const [vid, rs] of reservedFor) {
      if (rs.saleDay > day) continue;
      reservedFor.delete(vid);
      const v = vehicles.find((x) => x.id === vid)!;
      const res = reservations.find((x) => x.id === rs.resId)!;
      if (rs.willCancel) {
        res.status = "cancelada";
        res.depositOutcome = res.deposit > 0 ? pick(["devolvido", "retido", "credito"]) : undefined;
        if (res.depositOutcome === "devolvido") payable("devolucao_cliente", res.id, rs.customer.name, addDays(day, 2), res.deposit, "Devolução de sinal", 0);
        if (res.depositOutcome === "retido") revenues.push({ id: nid("RAD"), category: "sinal_retido", competence: day, amount: res.deposit, description: `Sinal retido — ${res.id}` });
        move(v, "cancelamento_reserva", day, "disponivel", userOfSeller(rs.sellerId), { refType: "reservation", refId: res.id });
        rs.lead.stage = "perdido";
        rs.lead.lostReason = "Desistiu";
        rs.lead.closedAt = day;
        continue;
      }
      res.status = "convertida";
      res.depositOutcome = res.deposit > 0 ? "abatido" : undefined;
      const s = doSale(day, v, rs.sellerId, rs.customer, rs.lead, res.id);
      if (chance(0.045)) scheduledCancel.set(s.id, { day: addDays(day, ri(1, 4)), afterDelivery: false });
    }
    if (open) {
      // compras para manter o estoque-alvo
      const stockNow = vehicles.filter((v) => ["aguardando_documentacao", "em_preparacao", "em_manutencao", "disponivel", "reservado"].includes(v.status)).length;
      const target = 48 * scale;
      const buys = stockNow < target ? Math.min(Math.round(3 * scale), poisson(1.2 * scale) + (stockNow < target - 6 * scale ? 1 : 0)) : poisson(0.25 * scale);
      for (let i = 0; i < buys; i++) acquire(day, pickW(["particular", "fornecedor", "leilao", "repasse"] as AcquisitionOrigin[], [0.48, 0.3, 0.14, 0.08]), chance(0.12));
      // vendas
      const season = SEASON[day.slice(5, 7)] ?? 1;
      const rate = (dow === 6 ? 1.45 : 1.0) * season * 1.1 * scale;
      const n = poisson(rate);
      daily[day] = n;
      for (let i = 0; i < n; i++) {
        const avail = vehicles.filter((v) => v.status === "disponivel" && (v.releasedAt ?? "9999") <= day && !reservedFor.has(v.id));
        if (!avail.length) break;
        const v = pickW(avail, avail.map((x) => (slowSellers.has(x.id) ? 0.12 : 1) * (1 + daysBetween(x.acquisitionDate, day) / 160)));
        const team = activeSellers(day);
        const seller = pickW(team, team.map((s) => sellerSkill[sellers.indexOf(s)]));
        const { lead, customer } = leadFor(day, seller.id, true);
        if (chance(0.24)) {
          // reserva antes da venda
          const resId = nid("RES");
          const deposit = chance(0.75) ? toCents(pick([1_000, 2_000, 3_000, 5_000])) : 0;
          reservations.push({ id: resId, vehicleId: v.id, customerId: customer.id, sellerId: seller.id, createdAt: day, validUntil: addDays(day, DEFAULT_PARAMS.reservationValidityDays), deposit, status: "ativa" });
          if (deposit > 0) {
            const rec: Receivable = { id: nid("REC"), reservationId: resId, kind: "sinal", counterparty: customer.name, number: 1, of: 1, dueDate: day, amount: deposit, canceled: false };
            receivables.push(rec);
            receipts.push({ id: nid("RCB"), receivableId: rec.id, date: day, amount: deposit, method: "PIX" });
          }
          move(v, "reserva", day, "reservado", userOfSeller(seller.id), { refType: "reservation", refId: resId });
          reservedFor.set(v.id, { resId, saleDay: addDays(day, ri(1, 3)), customer, sellerId: seller.id, lead, willCancel: chance(0.12) });
        } else {
          const s = doSale(day, v, seller.id, customer, lead);
          if (chance(0.05)) scheduledCancel.set(s.id, { day: addDays(day, ri(1, 3)), afterDelivery: false });
          else if (chance(0.016)) scheduledCancel.set(s.id, { day: addDays(day, ri(12, 20)), afterDelivery: true });
        }
      }
      // leads que não convertem
      const lostToday = poisson(2.1 * scale * season);
      for (let i = 0; i < lostToday; i++) lostLeadQueue.push(day);
    }
    day = addDays(day, 1);
  }

  // ---------- Leads perdidos e abertos ----------
  for (const created of lostLeadQueue) {
    const team = activeSellers(created);
    const seller = pick(team);
    const origin = pickW(ORIGINS, ORIGIN_W);
    const customer = customerFor(created, seller.id, origin);
    const closeDay = addDays(created, ri(2, 35));
    const lead: Lead = { id: nid("LEAD"), customerId: customer.id, sellerId: seller.id, origin, stage: "novo", createdAt: created, lastContactAt: created, interestVehicleIds: [] };
    if (closeDay <= REF && created < addDays(REF, -26)) {
      lead.stage = "perdido";
      lead.closedAt = closeDay;
      lead.lastContactAt = closeDay;
      lead.lostReason = pickW(LOST_REASONS, LOST_W);
    } else {
      const stages: LeadStage[] = ["novo", "primeiro_contato", "atendimento", "interesse", "visita_agendada", "proposta", "negociacao"];
      lead.stage = pickW(stages, [0.2, 0.2, 0.16, 0.14, 0.12, 0.1, 0.08]);
      lead.lastContactAt = addDays(created, ri(0, Math.max(0, daysBetween(created, REF))));
      const avail = vehicles.filter((v) => v.status === "disponivel");
      if (avail.length) lead.interestVehicleIds = [pick(avail).id];
    }
    leads.push(lead);
    interactions.push({ id: nid("INT"), leadId: lead.id, at: `${created}T10:30`, type: "mensagem", note: `Contato recebido via ${origin}`, userId: userOfSeller(seller.id) });
  }

  // ---------- Situação na data de referência ----------
  // reservas ainda ativas ficam como reservado; pendentes de liberação continuam em preparação.
  for (const [, rs] of reservedFor) {
    const res = reservations.find((x) => x.id === rs.resId)!;
    res.validUntil = addDays(res.createdAt, DEFAULT_PARAMS.reservationValidityDays);
  }
  // vendas não entregues: pendências coerentes com recebimentos
  for (const s of sales) {
    if (s.status !== "valida" || s.deliveredAt) continue;
    const recs = receivables.filter((x) => x.saleId === s.id && !x.canceled);
    const open = (k: Receivable["kind"]) => recs.filter((x) => x.kind === k).some((x) => receipts.filter((y) => y.receivableId === x.id).reduce((a, b) => a + b.amount, 0) < x.amount);
    const b: Sale["deliveryBlockers"] = [];
    if (open("financiamento")) b.push("financiamento");
    if (open("venda")) b.push("pagamento");
    b.push("documentacao");
    s.deliveryBlockers = b;
  }

  // ---------- Compras em negociação, não concluídas e desfeitas ----------
  for (let i = 0; i < 2; i++) {
    const v = newVehicle(addDays(REF, -ri(0, 3)), "particular", { status: "negociacao_compra" });
    v.docs = { regular: false, lien: chance(0.5), inspection: i === 0 ? "pendente" : "apontamento", pendingDebts: toCents(round100(r(300, 1900))) };
    movements.push({ id: nid("MOV"), vehicleId: v.id, type: "ajuste_status", at: `${v.acquisitionDate}T11:00`, userId: userOfSeller(v.buyerSellerId), toStatus: "negociacao_compra", note: "Avaliação registrada" });
  }
  for (let i = 0; i < 3; i++) {
    const d = addDays(REF, -ri(20, 200));
    const v = newVehicle(d, "particular", { status: "negociacao_compra" });
    movements.push({ id: nid("MOV"), vehicleId: v.id, type: "ajuste_status", at: `${d}T11:00`, userId: userOfSeller(v.buyerSellerId), toStatus: "negociacao_compra", note: "Avaliação registrada" });
    move(v, "compra_nao_concluida", addDays(d, ri(1, 6)), "compra_nao_concluida", "USR-GES", { note: pick(["Proprietário recusou a proposta", "Laudo cautelar reprovado", "Valor pedido acima da margem-alvo"]) });
    v.docs.inspection = i === 1 ? "reprovado" : "aprovado";
  }
  {
    const d = addDays(REF, -74);
    const v = acquire(d, "particular");
    pending.delete(v.id);
    v.docs = { regular: false, lien: true, inspection: "apontamento", pendingDebts: 0 };
    const spent = expenses.filter((e) => e.vehicleId === v.id && e.capitalized).reduce((a, e) => a + e.amount, 0);
    expenses.filter((e) => e.vehicleId === v.id && e.capitalized).forEach((e) => (e.status = "estornada"));
    const day2 = addDays(d, 6);
    tasks.filter((t) => t.vehicleId === v.id && t.status !== "concluida").forEach((t) => (t.status = "cancelada"));
    move(v, "compra_desfeita", day2, "compra_desfeita", "USR-GES", { note: "Gravame não informado pelo vendedor" });
    if (spent > 0) expenses.push({ id: nid("DSP"), category: "perda_compra_desfeita", kind: "direta", nature: "variavel", capitalized: false, vehicleId: v.id, competence: day2, amount: spent, description: "Perda com compra desfeita (despesas incorridas)", supplier: "—", status: "ativa" });
    const rec: Receivable = { id: nid("REC"), kind: "fornecedor", counterparty: "Vendedor particular (estorno da compra)", number: 1, of: 1, dueDate: addDays(day2, 10), amount: v.acquisitionCost, canceled: false };
    receivables.push(rec);
    receipts.push({ id: nid("RCB"), receivableId: rec.id, date: addDays(day2, 12), amount: v.acquisitionCost, method: "TED" });
  }

  // ---------- Retrato final: reservas ativas e manutenção em andamento ----------
  {
    const avail = vehicles.filter((v) => v.status === "disponivel").sort((a, b) => (a.acquisitionDate < b.acquisitionDate ? 1 : -1));
    avail.slice(3, 7).forEach((v, i) => {
      const wanted = addDays(REF, -[0, 1, 2, 2][i]);
      const created = v.releasedAt && v.releasedAt > wanted ? v.releasedAt : wanted;
      const seller = pick(activeSellers(created));
      const { lead, customer } = leadFor(addDays(created, 1), seller.id, true);
      const resId = nid("RES");
      const deposit = toCents([2_000, 1_000, 3_000, 0][i]);
      reservations.push({ id: resId, vehicleId: v.id, customerId: customer.id, sellerId: seller.id, createdAt: created, validUntil: addDays(created, DEFAULT_PARAMS.reservationValidityDays), deposit, status: "ativa" });
      lead.interestVehicleIds = [v.id];
      if (deposit > 0) {
        const rec: Receivable = { id: nid("REC"), reservationId: resId, kind: "sinal", counterparty: customer.name, number: 1, of: 1, dueDate: created, amount: deposit, canceled: false };
        receivables.push(rec);
        receipts.push({ id: nid("RCB"), receivableId: rec.id, date: created, amount: deposit, method: "PIX" });
      }
      move(v, "reserva", created, "reservado", userOfSeller(seller.id), { refType: "reservation", refId: resId });
    });
    vehicles
      .filter((v) => v.status === "em_preparacao")
      .slice(0, 3)
      .forEach((v) => {
        move(v, "envio_manutencao", REF, "em_manutencao", "USR-PRE", { toLocationId: "LOC-3", fromLocationId: "LOC-1", note: "Ruído na suspensão identificado na inspeção" });
        tasks.push({ id: nid("TAR"), vehicleId: v.id, stage: "mecanica", title: "Reparo de suspensão dianteira", assignee: "Oficina parceira", createdAt: REF, dueDate: addDays(REF, 3), plannedCost: toCents(round100(r(700, 2_400))), status: "andamento", mandatory: true });
      });
  }

  // ---------- Despesas fixas mensais ----------
  const monthsAll: string[] = [];
  for (let m = "2025-08"; m <= monthKey(REF); m = monthKey(addMonths(`${m}-01`, 1))) monthsAll.push(m);
  for (const m of monthsAll) {
    const comp = monthEnd(`${m}-01`) > REF ? REF : monthEnd(`${m}-01`);
    const fixed: Array<[ExpenseCategory, number, number, string, "fixa" | "variavel"]> = [
      ["aluguel", 38_000, 38_000, "Aluguel do galpão e showroom", "fixa"],
      ["folha", 70_000, 76_000, "Folha de pagamento e encargos", "fixa"],
      ["energia", 3_600, 5_400, "Energia elétrica", "fixa"],
      ["marketing", 9_000, 16_000, "Anúncios em portais e redes sociais", "variavel"],
      ["administrativa", 7_500, 11_000, "Sistemas, contabilidade e administrativo", "fixa"],
      ["outras", 1_200, 3_800, "Outras despesas operacionais", "variavel"],
    ];
    for (const [cat, a, b, desc, nature] of fixed) {
      const amount = toCents(round100(r(a, b) * scale));
      const e: Expense = { id: nid("DSP"), category: cat, kind: "indireta", nature, capitalized: false, competence: comp, amount, description: `${desc} — ${m}`, supplier: "Diversos", status: "ativa" };
      expenses.push(e);
      const due = addDays(monthEnd(`${m}-01`), 5);
      payable("despesa", e.id, desc, due, amount, `${desc} — ${m}`, ri(-2, 1), 0.3);
    }
  }

  // anomalias plantadas (alerta de despesa fora do padrão)
  {
    const sold = vehicles.filter((v) => v.status === "disponivel").slice(0, 3);
    sold.forEach((v, i) => directExpense(v, addDays(REF, -[5, 12, 26][i]), i === 0 ? "funilaria" : i === 1 ? "manutencao" : "estetica", toCents([14_800, 12_600, 4_900][i]), ["Reparo estrutural de funilaria", "Retífica parcial do motor", "Vitrificação completa"][i], "Fornecedor Exemplo"));
  }

  // ---------- Comissões: pagamento no dia 10 do mês seguinte ----------
  for (const c of commissions.filter((x) => x.amount > 0)) {
    const due = addDays(monthEnd(c.competence), 10);
    const reversal = commissions.find((x) => x.reversalOf === c.id);
    if (reversal && reversal.competence <= due) continue; // estornada antes do pagamento
    const p: Payable = { id: nid("PAG"), origin: "comissao", refId: c.id, counterparty: sellers.find((s) => s.id === c.sellerId)!.name, dueDate: due, amount: c.amount, canceled: false, description: `Comissão ${c.saleId}` };
    payables.push(p);
    if (due <= REF) {
      payments.push({ id: nid("PGT"), payableId: p.id, date: due, amount: c.amount });
      if (!reversal) c.state = "paga";
    } else if (due <= addDays(REF, 15) && !reversal) c.state = "aprovada";
  }

  // ---------- Metas ----------
  const goals: DataSet["goals"] = [];
  for (const m of monthsAll.filter((x) => x >= monthKey(HISTORY_START))) {
    const season = SEASON[m.slice(5, 7)] ?? 1;
    let totU = 0;
    let totG = 0;
    for (const s of sellers) {
      if (s.hiredAt > monthEnd(`${m}-01`) || (s.terminatedAt && s.terminatedAt < `${m}-01`)) continue;
      const units = Math.max(2, Math.round(3.3 * season * (s.hiredAt > "2026-01-01" ? 0.7 : 1) * scale));
      const gp = toCents(units * 8_200);
      totU += units;
      totG += gp;
      goals.push({ id: nid("META"), month: m, sellerId: s.id, units, grossProfit: gp, rev: 1 });
    }
    goals.push({ id: nid("META"), month: m, units: totU, grossProfit: totG, rev: 1 });
  }
  const changed = goals.find((g) => g.month === "2026-06" && g.sellerId === "VND-3");
  if (changed) {
    changed.units += 1;
    changed.grossProfit += 820_000;
    changed.rev = 2;
    changed.changedBy = "USR-GES";
    changed.changeReason = "Ajuste após campanha de feirão";
  }

  // ---------- Auditoria inicial ----------
  audit.push({ id: nid("AUD"), at: `${REF}T07:00`, userId: "USR-ADM", action: "seed", entity: "sistema", entityId: "base", summary: "Base de demonstração gerada (dados fictícios)" });

  // ---------- Normalização ----------
  for (const v of vehicles) {
    const last = movements.filter((m) => m.vehicleId === v.id && m.toStatus).sort((a, b) => (a.at < b.at ? -1 : 1)).pop();
    if (last?.toStatus) v.status = last.toStatus;
    if (v.status === "em_manutencao") v.locationId = "LOC-3";
  }
  // fromStatus coerente com a sequência
  const byV = new Map<ID, Movement[]>();
  for (const m of movements) byV.set(m.vehicleId, [...(byV.get(m.vehicleId) ?? []), m]);
  for (const list of byV.values()) {
    list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    let prev: VehicleStatus | undefined;
    for (const m of list) {
      m.fromStatus = prev;
      if (m.toStatus) prev = m.toStatus;
    }
  }

  return {
    params: { ...DEFAULT_PARAMS },
    vehicles,
    movements,
    expenses,
    sales,
    revenues,
    receivables,
    receipts: receipts.filter((x) => x.date <= REF),
    payables,
    payments: payments.filter((x) => x.date <= REF),
    commissions,
    sellers,
    goals,
    customers,
    leads,
    interactions,
    reservations,
    tasks,
    suppliers,
    locations,
    users,
    audit,
    seq,
  };
}
