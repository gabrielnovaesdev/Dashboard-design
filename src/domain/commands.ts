/**
 * Comandos: toda alteração de estado passa por aqui (CLAUDE.md, regra 3).
 * Cada comando: verifica permissão → valida regra/transição → aplica (imutável) → registra movimentação e auditoria.
 * Retorna um novo DataSet ou lança DomainError com mensagem em português.
 */
import { addDays, addMonths } from "./dates";
import { commissionForGain, idx, saleCost, sum } from "./metrics/core";
import { receivableState, receivedOf } from "./metrics/finance";
import { can, type Action } from "./permissions";
import { canTransition, needsManager, STATUS_LABEL } from "./status";
import type {
  Cents,
  Commission,
  DataSet,
  Expense,
  ExpenseCategory,
  ID,
  Lead,
  LeadStage,
  LostReason,
  Movement,
  MovementType,
  PaymentMethod,
  Receivable,
  Sale,
  SaleSeller,
  Task,
  TaskStage,
  User,
  Vehicle,
  VehicleStatus,
} from "./types";

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface Ctx {
  user: User;
  /** data/hora do comando (padrão: data de referência + hora atual simulada) */
  at?: string;
}

type Coll = Exclude<keyof DataSet, "params" | "seq">;

class Tx {
  ds: DataSet;
  private touched = new Set<Coll>();
  constructor(base: DataSet, readonly ctx: Ctx) {
    this.ds = { ...base };
  }
  get at(): string {
    return this.ctx.at ?? `${this.ds.params.referenceDate}T12:00`;
  }
  get day(): string {
    return this.at.slice(0, 10);
  }
  private arr<K extends Coll>(k: K): DataSet[K] {
    if (!this.touched.has(k)) {
      (this.ds as unknown as Record<string, unknown[]>)[k] = [...(this.ds[k] as unknown[])];
      this.touched.add(k);
    }
    return this.ds[k];
  }
  id(prefix: string): ID {
    this.ds.seq += 1;
    return `${prefix}-${String(this.ds.seq).padStart(5, "0")}`;
  }
  add<K extends Coll>(k: K, item: DataSet[K][number]): void {
    (this.arr(k) as unknown[]).push(item);
  }
  update<K extends Coll>(k: K, id: ID, patch: Partial<DataSet[K][number]>): DataSet[K][number] {
    const list = this.arr(k) as unknown as { id: ID }[];
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) throw new DomainError("Registro não encontrado.");
    const next = { ...list[i], ...patch };
    list[i] = next;
    return next as DataSet[K][number];
  }
  /** Nova identidade de objeto: invalida caches de índice (idx) por instância. */
  done(): DataSet {
    return { ...this.ds };
  }
  audit(action: string, entity: string, entityId: ID, summary: string, reason?: string): void {
    this.add("audit", { id: this.id("AUD"), at: this.at, userId: this.ctx.user.id, action, entity, entityId, summary, reason });
  }
  move(v: Vehicle, type: MovementType, to: VehicleStatus | undefined, extra: Partial<Movement> = {}): void {
    const m: Movement = {
      id: this.id("MOV"),
      vehicleId: v.id,
      type,
      at: this.at,
      userId: this.ctx.user.id,
      fromStatus: v.status,
      toStatus: to,
      ...extra,
    };
    this.add("movements", m);
    if (to && to !== v.status) this.update("vehicles", v.id, { status: to, rev: v.rev + 1 } as Partial<Vehicle>);
    else this.update("vehicles", v.id, { rev: v.rev + 1 } as Partial<Vehicle>);
  }
}

function need(ctx: Ctx, action: Action): void {
  if (!can(ctx.user.role, action)) throw new DomainError("Seu perfil não tem permissão para esta ação.");
}

function vehicleOf(ds: DataSet, id: ID): Vehicle {
  const v = ds.vehicles.find((x) => x.id === id);
  if (!v) throw new DomainError("Veículo não encontrado.");
  return v;
}

/** Garante que a referência existe (planejamento §7.2: sem registros órfãos). */
function requireCustomer(ds: DataSet, id: ID): void {
  if (!ds.customers.some((c) => c.id === id)) throw new DomainError("Cliente não encontrado.");
}

function requireSeller(ds: DataSet, id: ID, at: string): void {
  const s = ds.sellers.find((x) => x.id === id);
  if (!s) throw new DomainError("Vendedor não encontrado.");
  if (s.hiredAt > at.slice(0, 10) || (s.terminatedAt && s.terminatedAt < at.slice(0, 10)))
    throw new DomainError(`${s.name} não está ativo nesta data.`);
}

function requireLead(ds: DataSet, id: ID | undefined): void {
  if (id && !ds.leads.some((l) => l.id === id)) throw new DomainError("Lead não encontrado.");
}

function checkRev(v: Vehicle, rev?: number): void {
  if (rev !== undefined && rev !== v.rev)
    throw new DomainError("O veículo foi alterado por outro usuário. Atualize a tela e tente novamente.");
}

function transition(tx: Tx, v: Vehicle, to: VehicleStatus): void {
  if (!canTransition(v.status, to))
    throw new DomainError(`Transição inválida: ${STATUS_LABEL[v.status]} → ${STATUS_LABEL[to]}.`);
  if (needsManager(v.status, to) && !["administrador", "gestor"].includes(tx.ctx.user.role))
    throw new DomainError("Esta transição exige aprovação do gestor.");
}

const positive = (n: number, what: string) => {
  if (!Number.isInteger(n) || n <= 0) throw new DomainError(`${what} deve ser um valor positivo.`);
};

// ---------------- Compras ----------------

export function approvePurchase(ds: DataSet, ctx: Ctx, vehicleId: ID): DataSet {
  need(ctx, "aprovar_compra");
  const tx = new Tx(ds, ctx);
  const v = vehicleOf(tx.ds, vehicleId);
  transition(tx, v, "aguardando_documentacao");
  if (v.docs.inspection === "reprovado" && ctx.user.role !== "administrador")
    throw new DomainError("Laudo cautelar reprovado: somente o administrador pode aprovar, com motivo.");
  if (v.acquisitionCost > tx.ds.params.purchaseApprovalLimit && ctx.user.role !== "administrador")
    throw new DomainError("Valor acima da alçada do gestor: requer administrador.");
  tx.update("vehicles", v.id, { acquisitionDate: tx.day } as Partial<Vehicle>);
  tx.move(vehicleOf(tx.ds, v.id), v.acquisitionOrigin === "troca" ? "troca_recebida" : "compra", "aguardando_documentacao", { refType: "purchase" });
  // RN-15: veículo de troca é quitado por compensação na venda — sem conta a pagar e sem caixa.
  if (v.acquisitionOrigin === "troca") throw new DomainError("Veículo de troca entra pelo fluxo da venda, não pela aprovação de compra.");
  tx.add("payables", {
    id: tx.id("PAG"),
    origin: "aquisicao",
    refId: v.id,
    counterparty: "Fornecedor do veículo",
    dueDate: addDays(tx.day, 2),
    amount: v.acquisitionCost,
    canceled: false,
    description: `Aquisição ${v.brand} ${v.model} (${v.plate})`,
  });
  tx.audit("aprovar_compra", "veiculo", v.id, `Compra aprovada: ${v.brand} ${v.model} ${v.plate}`);
  return tx.done();
}

export function changeVehicleStatus(ds: DataSet, ctx: Ctx, vehicleId: ID, to: VehicleStatus, reason: string, rev?: number): DataSet {
  const tx = new Tx(ds, ctx);
  const v = vehicleOf(tx.ds, vehicleId);
  checkRev(v, rev);
  if (to === "compra_desfeita") need(ctx, "desfazer_compra");
  else need(ctx, "movimentar_veiculo");
  if (to === "disponivel") throw new DomainError("Use a liberação para venda, que verifica os requisitos.");
  if (to === "vendido" || to === "reservado" || to === "entregue") throw new DomainError("Use o fluxo de vendas para esta operação.");
  transition(tx, v, to);
  if (v.status === "disponivel" && !reason.trim()) throw new DomainError("Informe o motivo para retirar o veículo da venda.");
  if (to === "compra_desfeita" && !reason.trim()) throw new DomainError("Informe o motivo para desfazer a compra.");
  const type: MovementType = to === "em_manutencao" ? "envio_manutencao" : to === "em_preparacao" ? "envio_preparacao" : to === "compra_desfeita" ? "compra_desfeita" : "ajuste_status";
  tx.move(v, type, to, { note: reason });
  if (to === "compra_desfeita") {
    const spent = sum((idx(ds).expensesByVehicle.get(v.id) ?? []).filter((e) => e.status === "ativa" && e.capitalized).map((e) => e.amount));
    for (const e of (idx(ds).expensesByVehicle.get(v.id) ?? []).filter((x) => x.status === "ativa" && x.capitalized))
      tx.update("expenses", e.id, { status: "estornada" } as Partial<Expense>);
    if (spent > 0)
      tx.add("expenses", {
        id: tx.id("DSP"), category: "perda_compra_desfeita", kind: "direta", nature: "variavel", capitalized: false, vehicleId: v.id,
        competence: tx.day, amount: spent, description: "Perda com compra desfeita (despesas incorridas)", supplier: "—", status: "ativa",
      });
    // tarefas abertas são canceladas
    for (const t of tx.ds.tasks.filter((x) => x.vehicleId === v.id && (x.status === "pendente" || x.status === "andamento")))
      tx.update("tasks", t.id, { status: "cancelada" } as Partial<Task>);
    // conta de aquisição: cancela o que não foi pago; o que já foi pago vira recebível do fornecedor
    let paidToSupplier = 0;
    for (const p of tx.ds.payables.filter((x) => x.origin === "aquisicao" && x.refId === v.id && !x.canceled)) {
      const paid = sum(tx.ds.payments.filter((x) => x.payableId === p.id).map((x) => x.amount));
      paidToSupplier += paid;
      if (paid < p.amount) tx.update("payables", p.id, { canceled: true, amount: paid, description: `${p.description} (compra desfeita)` });
    }
    if (paidToSupplier > 0)
      tx.add("receivables", {
        id: tx.id("REC"), kind: "fornecedor", counterparty: "Fornecedor (estorno da compra)", number: 1, of: 1,
        dueDate: addDays(tx.day, 10), amount: paidToSupplier, canceled: false,
      });
  }
  tx.audit("status", "veiculo", v.id, `${STATUS_LABEL[v.status]} → ${STATUS_LABEL[to]}`, reason);
  return tx.done();
}

export function releaseForSale(ds: DataSet, ctx: Ctx, vehicleId: ID, listPrice: Cents, minPrice: Cents, rev?: number): DataSet {
  need(ctx, "liberar_venda");
  positive(listPrice, "Preço anunciado");
  positive(minPrice, "Preço mínimo");
  if (minPrice > listPrice) throw new DomainError("O preço mínimo não pode ser maior que o anunciado.");
  const tx = new Tx(ds, ctx);
  const v = vehicleOf(tx.ds, vehicleId);
  checkRev(v, rev);
  transition(tx, v, "disponivel");
  const pending = tx.ds.tasks.filter((t) => t.vehicleId === v.id && t.mandatory && t.stage !== "entrega" && (t.status === "pendente" || t.status === "andamento"));
  if (pending.length) throw new DomainError(`Há ${pending.length} tarefa(s) obrigatória(s) pendente(s).`);
  if (!v.docs.regular || v.docs.lien) throw new DomainError("Documentação irregular (gravame, restrição ou laudo pendente).");
  const cost = sum((idx(ds).expensesByVehicle.get(v.id) ?? []).filter((e) => e.status === "ativa" && e.capitalized).map((e) => e.amount)) + v.acquisitionCost;
  if (minPrice < cost && ctx.user.role !== "administrador")
    throw new DomainError("Preço mínimo abaixo do custo total: requer administrador.");
  tx.update("vehicles", v.id, { listPrice, minPrice, releasedAt: v.releasedAt ?? tx.day } as Partial<Vehicle>);
  tx.move(vehicleOf(tx.ds, v.id), "liberacao", "disponivel");
  tx.audit("liberar", "veiculo", v.id, `Liberado para venda por ${(listPrice / 100).toFixed(2)}`);
  return tx.done();
}

// ---------------- Despesas e tarefas ----------------

const CAPITALIZED: ExpenseCategory[] = ["manutencao", "funilaria", "higienizacao", "estetica", "transporte", "documentacao", "taxa_transferencia"];

export function addVehicleExpense(
  ds: DataSet,
  ctx: Ctx,
  input: { vehicleId: ID; category: ExpenseCategory; amount: Cents; description: string; supplier?: string; taskId?: ID },
): DataSet {
  if (input.taskId) need(ctx, "lancar_custo_tarefa");
  else need(ctx, "lancar_despesa");
  positive(input.amount, "Valor");
  if (!input.description.trim()) throw new DomainError("Descreva a despesa.");
  const tx = new Tx(ds, ctx);
  const v = vehicleOf(tx.ds, input.vehicleId);
  const sold = ["vendido", "entregue"].includes(v.status);
  const sale = sold ? tx.ds.sales.find((s) => s.vehicleId === v.id && s.status === "valida") : undefined;
  // RN-20: custo de tarefa aberta após a venda = preparação de entrega (variável, não capitalizada)
  const afterSaleTask = !!input.taskId && sold;
  const capitalized = CAPITALIZED.includes(input.category) && !afterSaleTask;
  const e: Expense = {
    id: tx.id("DSP"),
    category: afterSaleTask ? "preparacao_entrega" : input.category,
    kind: "direta",
    nature: "variavel",
    capitalized,
    vehicleId: v.id,
    taskId: input.taskId,
    saleId: afterSaleTask ? sale?.id : undefined,
    competence: tx.day,
    amount: input.amount,
    description: input.description.trim(),
    supplier: input.supplier?.trim() || "—",
    status: "ativa",
  };
  tx.add("expenses", e);
  tx.add("payables", { id: tx.id("PAG"), origin: "despesa", refId: e.id, counterparty: e.supplier, dueDate: addDays(tx.day, 15), amount: e.amount, canceled: false, description: e.description });
  tx.audit("lancar_despesa", "despesa", e.id, `${e.description} — ${v.plate}${sold && capitalized ? " (ajuste de custo pós-venda)" : ""}`);
  return tx.done();
}

export function reverseExpense(ds: DataSet, ctx: Ctx, expenseId: ID, reason: string): DataSet {
  need(ctx, "lancar_despesa");
  if (!reason.trim()) throw new DomainError("Informe o motivo do estorno.");
  const tx = new Tx(ds, ctx);
  const e = tx.ds.expenses.find((x) => x.id === expenseId);
  if (!e || e.status !== "ativa") throw new DomainError("Despesa não encontrada ou já estornada.");
  tx.update("expenses", e.id, { status: "estornada" } as Partial<Expense>);
  for (const p of tx.ds.payables.filter((x) => x.refId === e.id)) tx.update("payables", p.id, { canceled: true });
  tx.audit("estornar_despesa", "despesa", e.id, `Estorno: ${e.description}`, reason);
  return tx.done();
}

export function createTask(
  ds: DataSet,
  ctx: Ctx,
  input: { vehicleId: ID; stage: TaskStage; title: string; assignee: string; dueDate: string; plannedCost: Cents; mandatory?: boolean },
): DataSet {
  need(ctx, "gerir_tarefas");
  if (!input.title.trim()) throw new DomainError("Informe a tarefa.");
  if (input.plannedCost < 0) throw new DomainError("Custo previsto inválido.");
  const tx = new Tx(ds, ctx);
  const v = vehicleOf(tx.ds, input.vehicleId);
  if (["compra_desfeita", "compra_nao_concluida", "entregue"].includes(v.status)) throw new DomainError("Veículo não aceita novas tarefas.");
  const t: Task = {
    id: tx.id("TAR"), vehicleId: v.id, stage: input.stage, title: input.title.trim(), assignee: input.assignee.trim() || "Equipe",
    createdAt: tx.day, dueDate: input.dueDate, plannedCost: input.plannedCost, status: "pendente", mandatory: input.mandatory ?? true,
  };
  tx.add("tasks", t);
  tx.audit("criar_tarefa", "tarefa", t.id, `${t.title} — ${v.plate}`);
  return tx.done();
}

export function completeTask(ds: DataSet, ctx: Ctx, taskId: ID, actualCost: Cents): DataSet {
  need(ctx, "gerir_tarefas");
  if (!Number.isInteger(actualCost) || actualCost < 0) throw new DomainError("Custo realizado inválido.");
  const t = ds.tasks.find((x) => x.id === taskId);
  if (!t || t.status === "concluida" || t.status === "cancelada") throw new DomainError("Tarefa não encontrada ou já encerrada.");
  let next = ds;
  if (actualCost > 0) {
    const cat: ExpenseCategory =
      t.stage === "mecanica" ? "manutencao" : t.stage === "funilaria" ? "funilaria" : t.stage === "estetica" ? "estetica" : t.stage === "documentacao" ? "documentacao" : t.stage === "entrega" ? "preparacao_entrega" : "higienizacao";
    next = addVehicleExpense(next, { ...ctx, user: { ...ctx.user, role: ctx.user.role === "preparacao" ? "preparacao" : ctx.user.role } }, {
      vehicleId: t.vehicleId, category: cat, amount: actualCost, description: t.title, supplier: t.assignee, taskId: t.id,
    });
  }
  const tx = new Tx(next, ctx);
  tx.update("tasks", t.id, { status: "concluida", actualCost, completedAt: tx.day } as Partial<Task>);
  tx.audit("concluir_tarefa", "tarefa", t.id, `${t.title} concluída`);
  return tx.done();
}

// ---------------- Reservas ----------------

export function reserveVehicle(ds: DataSet, ctx: Ctx, input: { vehicleId: ID; customerId: ID; sellerId: ID; deposit: Cents; rev?: number }): DataSet {
  need(ctx, "reservar");
  if (input.deposit < 0) throw new DomainError("Sinal inválido.");
  const tx = new Tx(ds, ctx);
  const v = vehicleOf(tx.ds, input.vehicleId);
  checkRev(v, input.rev);
  if (tx.ds.reservations.some((r) => r.vehicleId === v.id && r.status === "ativa")) throw new DomainError("Este veículo já possui uma reserva ativa.");
  transition(tx, v, "reservado");
  requireCustomer(tx.ds, input.customerId);
  requireSeller(tx.ds, input.sellerId, tx.at);
  if (ctx.user.role === "vendedor" && ctx.user.sellerId !== input.sellerId) throw new DomainError("O vendedor só reserva em seu próprio nome.");
  const rid = tx.id("RES");
  tx.add("reservations", {
    id: rid, vehicleId: v.id, customerId: input.customerId, sellerId: input.sellerId, createdAt: tx.day,
    validUntil: addDays(tx.day, tx.ds.params.reservationValidityDays), deposit: input.deposit, status: "ativa",
  });
  if (input.deposit > 0) {
    const recId = tx.id("REC");
    tx.add("receivables", { id: recId, reservationId: rid, kind: "sinal", counterparty: "Cliente (sinal)", number: 1, of: 1, dueDate: tx.day, amount: input.deposit, canceled: false });
    tx.add("receipts", { id: tx.id("RCB"), receivableId: recId, date: tx.day, amount: input.deposit, method: "PIX" });
  }
  tx.move(v, "reserva", "reservado", { refType: "reservation", refId: rid });
  tx.audit("reservar", "reserva", rid, `Reserva de ${v.brand} ${v.model} ${v.plate}`);
  return tx.done();
}

export function cancelReservation(ds: DataSet, ctx: Ctx, reservationId: ID, outcome: "devolvido" | "credito" | "retido", reason: string): DataSet {
  need(ctx, "cancelar_reserva");
  if (!reason.trim()) throw new DomainError("Informe o motivo.");
  if (outcome === "retido" && !["administrador", "gestor"].includes(ctx.user.role)) throw new DomainError("Retenção do sinal exige aprovação do gestor (RN-09).");
  const tx = new Tx(ds, ctx);
  const r = tx.ds.reservations.find((x) => x.id === reservationId);
  if (!r || r.status !== "ativa") throw new DomainError("Reserva não encontrada ou não ativa.");
  if (ctx.user.role === "vendedor" && ctx.user.sellerId !== r.sellerId) throw new DomainError("Você só pode cancelar suas próprias reservas.");
  const v = vehicleOf(tx.ds, r.vehicleId);
  const expired = r.validUntil < tx.day;
  tx.update("reservations", r.id, { status: expired ? "expirada" : "cancelada", depositOutcome: r.deposit > 0 ? outcome : undefined });
  if (r.deposit > 0) {
    if (outcome === "devolvido")
      tx.add("payables", { id: tx.id("PAG"), origin: "devolucao_cliente", refId: r.id, counterparty: "Cliente (devolução de sinal)", dueDate: addDays(tx.day, 3), amount: r.deposit, canceled: false, description: "Devolução de sinal" });
    if (outcome === "retido")
      tx.add("revenues", { id: tx.id("RAD"), category: "sinal_retido", competence: tx.day, amount: r.deposit, description: `Sinal retido — reserva ${r.id}` });
  }
  if (v.status === "reservado") tx.move(v, "cancelamento_reserva", "disponivel", { refType: "reservation", refId: r.id, note: reason });
  tx.audit("cancelar_reserva", "reserva", r.id, `Reserva cancelada (${outcome})`, reason);
  return tx.done();
}

// ---------------- Vendas ----------------

export interface SaleInput {
  vehicleId: ID;
  customerId: ID;
  sellers: SaleSeller[];
  price: Cents;
  payments: { method: PaymentMethod; amount: Cents; installments?: number }[];
  financeInstitution?: string;
  financeFee?: Cents;
  financeReturn?: Cents;
  leadId?: ID;
  rev?: number;
}

export function registerSale(ds: DataSet, ctx: Ctx, input: SaleInput): DataSet {
  need(ctx, "registrar_venda");
  positive(input.price, "Preço");
  if (!input.sellers.length) throw new DomainError("Informe o vendedor.");
  if (input.sellers.some((s) => !(s.share > 0 && s.share <= 1))) throw new DomainError("Percentual de vendedor inválido.");
  if (new Set(input.sellers.map((s) => s.sellerId)).size !== input.sellers.length) throw new DomainError("Vendedor repetido na venda.");
  // Troca ainda sem fluxo próprio na interface (cria veículo, aquisição e compensação): bloqueada até existir.
  if (input.payments.some((p) => p.method === "troca")) throw new DomainError("Pagamento com veículo na troca ainda não está disponível nesta versão.");
  if (input.payments.some((p) => p.method === "sinal")) throw new DomainError("O sinal é abatido automaticamente a partir da reserva.");
  requireCustomer(ds, input.customerId);
  for (const s of input.sellers) requireSeller(ds, s.sellerId, ctx.at ?? `${ds.params.referenceDate}T12:00`);
  requireLead(ds, input.leadId);
  const shares = sum(input.sellers.map((s) => s.share));
  if (Math.abs(shares - 1) > 1e-9) throw new DomainError("A soma dos percentuais dos vendedores deve ser 100%.");
  if (ctx.user.role === "vendedor" && !input.sellers.some((s) => s.sellerId === ctx.user.sellerId))
    throw new DomainError("O vendedor só registra vendas em que participa.");
  if (input.payments.some((p) => p.amount <= 0)) throw new DomainError("Formas de pagamento com valor inválido.");
  const tx = new Tx(ds, ctx);
  const v = vehicleOf(tx.ds, input.vehicleId);
  checkRev(v, input.rev);
  // RN-01: nunca duas vendas válidas
  if (tx.ds.sales.some((s) => s.vehicleId === v.id && s.status === "valida")) throw new DomainError("Este veículo já possui uma venda válida.");
  const reservation = tx.ds.reservations.find((r) => r.vehicleId === v.id && r.status === "ativa");
  if (reservation && reservation.customerId !== input.customerId)
    throw new DomainError("Veículo reservado para outro cliente. Cancele a reserva antes.");
  // O sinal da reserva (adiantamento) abate o saldo: formas informadas + sinal = preço (§6.2)
  const deposit = reservation?.deposit ?? 0;
  const paid = sum(input.payments.map((p) => p.amount));
  if (paid + deposit !== input.price)
    throw new DomainError(deposit ? "Formas de pagamento + sinal da reserva devem somar o preço." : "A soma das formas de pagamento deve ser igual ao preço.");
  transition(tx, v, "vendido");
  const below = input.price < v.minPrice;
  if (below) need(ctx, "aprovar_abaixo_minimo");
  const saleId = tx.id("VEN");
  const blockers: Sale["deliveryBlockers"] = [];
  if (input.payments.some((p) => p.method === "financiamento")) blockers.push("financiamento");
  if (input.payments.some((p) => p.method === "avista" || p.method === "parcelado")) blockers.push("pagamento");
  blockers.push("documentacao");
  const sale: Sale = {
    id: saleId, vehicleId: v.id, customerId: input.customerId, leadId: input.leadId, sellers: input.sellers, date: tx.day,
    listPriceAtSale: v.listPrice, price: input.price,
    payments: [...(deposit ? [{ method: "sinal" as const, amount: deposit }] : []), ...input.payments.map(({ method, amount }) => ({ method, amount }))],
    financeInstitution: input.financeInstitution, financeFee: input.financeFee ?? 0, status: "valida",
    belowMinApprovedBy: below ? ctx.user.id : undefined, deliveryBlockers: blockers,
  };
  tx.add("sales", sale);
  // Recebíveis por forma de pagamento (troca e sinal não geram caixa novo)
  for (const p of input.payments) {
    if (p.method === "avista")
      tx.add("receivables", { id: tx.id("REC"), saleId, kind: "venda", counterparty: "Cliente", number: 1, of: 1, dueDate: tx.day, amount: p.amount, canceled: false });
    if (p.method === "financiamento")
      tx.add("receivables", { id: tx.id("REC"), saleId, kind: "financiamento", counterparty: input.financeInstitution ?? "Instituição financeira", number: 1, of: 1, dueDate: addDays(tx.day, 7), amount: p.amount, canceled: false });
    if (p.method === "parcelado") {
      const n = Math.max(1, Math.min(24, p.installments ?? 6));
      const each = Math.floor(p.amount / n);
      for (let i = 1; i <= n; i++)
        tx.add("receivables", { id: tx.id("REC"), saleId, kind: "parcela", counterparty: "Cliente", number: i, of: n, dueDate: addMonths(tx.day, i), amount: i === n ? p.amount - each * (n - 1) : each, canceled: false });
    }
  }
  if (reservation) tx.update("reservations", reservation.id, { status: "convertida", depositOutcome: reservation.deposit > 0 ? "abatido" : undefined });
  // taxa financeira paga pela loja: conta a pagar vinculada à venda (sai do caixa)
  if (input.financeFee && input.financeFee > 0)
    tx.add("payables", { id: tx.id("PAG"), origin: "despesa", refId: saleId, counterparty: input.financeInstitution ?? "Instituição financeira", dueDate: addDays(tx.day, 7), amount: input.financeFee, canceled: false, description: `Taxa financeira — venda ${saleId}` });
  if (input.payments.some((p) => p.method === "financiamento") && !input.financeInstitution?.trim())
    throw new DomainError("Informe a instituição do financiamento aprovado (RN-19).");
  if (input.financeReturn && input.financeReturn > 0)
    tx.add("revenues", { id: tx.id("RAD"), category: "retorno_financiamento", saleId, competence: tx.day, amount: input.financeReturn, description: "Retorno da financeira" });
  // Comissão por venda, distribuída pelos percentuais (RN-10/RN-11)
  const gain = input.price - saleCost(tx.ds, sale);
  const total = commissionForGain(tx.ds, gain);
  let allocated = 0;
  input.sellers.forEach((sp, i) => {
    const amount = i === input.sellers.length - 1 ? total - allocated : Math.round(total * sp.share);
    allocated += amount;
    if (amount > 0)
      tx.add("commissions", { id: tx.id("COM"), saleId, sellerId: sp.sellerId, competence: tx.day, base: gain, amount, state: "provisionada", ruleVersion: 1 });
  });
  if (input.leadId) {
    const lead = tx.ds.leads.find((l) => l.id === input.leadId);
    if (lead && lead.stage !== "ganho" && lead.stage !== "perdido") tx.update("leads", lead.id, { stage: "ganho", closedAt: tx.day, saleId } as Partial<Lead>);
  }
  tx.move(v, "venda", "vendido", { refType: "sale", refId: saleId });
  tx.audit("registrar_venda", "venda", saleId, `Venda ${v.brand} ${v.model} ${v.plate}${below ? " (abaixo do mínimo, aprovada)" : ""}`);
  return tx.done();
}

/** Recebe valor de um recebível; atualiza pendências da venda (pagamento/financiamento). */
export function receivePayment(ds: DataSet, ctx: Ctx, receivableId: ID, amount: Cents, method = "PIX"): DataSet {
  need(ctx, "registrar_pagamento");
  positive(amount, "Valor recebido");
  const tx = new Tx(ds, ctx);
  const r = tx.ds.receivables.find((x) => x.id === receivableId);
  if (!r || r.canceled) throw new DomainError("Recebível não encontrado ou cancelado.");
  const open = r.amount - receivedOf(tx.ds, r);
  if (amount > open) throw new DomainError("Valor maior que o saldo em aberto.");
  tx.add("receipts", { id: tx.id("RCB"), receivableId: r.id, date: tx.day, amount, method });
  if (r.saleId) refreshBlockers(tx, r.saleId);
  tx.audit("receber", "recebivel", r.id, `Recebido ${(amount / 100).toFixed(2)} de ${r.counterparty}`);
  return tx.done();
}

function refreshBlockers(tx: Tx, saleId: ID): void {
  const s = tx.ds.sales.find((x) => x.id === saleId);
  if (!s) return;
  const recs = tx.ds.receivables.filter((r) => r.saleId === saleId && !r.canceled);
  const left = (kinds: Receivable["kind"][]) =>
    recs.filter((r) => kinds.includes(r.kind)).some((r) => receivableState(tx.ds, r, "9999-12-31").open > 0);
  const blockers = s.deliveryBlockers.filter((b) => {
    if (b === "financiamento") return left(["financiamento"]);
    if (b === "pagamento") return recs.filter((r) => r.kind === "venda").some((r) => receivableState(tx.ds, r, "9999-12-31").open > 0);
    return true;
  });
  tx.update("sales", s.id, { deliveryBlockers: blockers } as Partial<Sale>);
}

export function confirmDocumentation(ds: DataSet, ctx: Ctx, saleId: ID): DataSet {
  need(ctx, "confirmar_financeiro");
  const tx = new Tx(ds, ctx);
  const s = tx.ds.sales.find((x) => x.id === saleId);
  if (!s || s.status !== "valida") throw new DomainError("Venda não encontrada.");
  tx.update("sales", s.id, { deliveryBlockers: s.deliveryBlockers.filter((b) => b !== "documentacao") } as Partial<Sale>);
  tx.audit("documentacao", "venda", s.id, "ATPV-e assinado e comunicação de venda registrada");
  return tx.done();
}

export function deliverSale(ds: DataSet, ctx: Ctx, saleId: ID): DataSet {
  need(ctx, "registrar_entrega");
  const tx = new Tx(ds, ctx);
  const s = tx.ds.sales.find((x) => x.id === saleId);
  if (!s || s.status !== "valida") throw new DomainError("Venda não encontrada ou cancelada.");
  if (s.deliveredAt) throw new DomainError("Venda já entregue.");
  if (ctx.user.role === "vendedor" && !s.sellers.some((x) => x.sellerId === ctx.user.sellerId)) throw new DomainError("Você só pode entregar suas próprias vendas.");
  if (s.deliveryBlockers.length)
    throw new DomainError(`Entrega bloqueada: aguardando ${s.deliveryBlockers.join(", ")}.`);
  const pendingTasks = tx.ds.tasks.filter((t) => t.vehicleId === s.vehicleId && t.mandatory && (t.status === "pendente" || t.status === "andamento"));
  if (pendingTasks.length) throw new DomainError("Há tarefas obrigatórias pendentes para este veículo.");
  const v = vehicleOf(tx.ds, s.vehicleId);
  transition(tx, v, "entregue");
  tx.update("sales", s.id, { deliveredAt: tx.day } as Partial<Sale>);
  tx.move(v, "entrega", "entregue", { refType: "sale", refId: s.id });
  tx.audit("entregar", "venda", s.id, `Entrega de ${v.brand} ${v.model} ${v.plate}`);
  return tx.done();
}

/** Cancelamento (antes da entrega) ou devolução (após a entrega) — RN-02/03/04. */
export function cancelSale(
  ds: DataSet,
  ctx: Ctx,
  saleId: ID,
  input: { reason: string; returnTo?: "disponivel" | "em_preparacao"; refundAmount?: Cents },
): DataSet {
  need(ctx, "cancelar_venda");
  if (!input.reason.trim()) throw new DomainError("Informe o motivo do cancelamento.");
  const tx = new Tx(ds, ctx);
  const s = tx.ds.sales.find((x) => x.id === saleId);
  if (!s || s.status !== "valida") throw new DomainError("Venda não encontrada ou já cancelada.");
  if (s.tradeInVehicleId) {
    const t = tx.ds.vehicles.find((x) => x.id === s.tradeInVehicleId);
    if (t && ["vendido", "entregue"].includes(t.status))
      throw new DomainError("O veículo recebido na troca já foi vendido: converta-o em compra direta antes (RN-04).");
  }
  const v = vehicleOf(tx.ds, s.vehicleId);
  const delivered = !!s.deliveredAt;
  const to: VehicleStatus = delivered ? "devolvido" : input.returnTo ?? "disponivel";
  transition(tx, v, to);
  tx.update("sales", s.id, { status: delivered ? "devolvida" : "cancelada", canceledAt: tx.day, cancelReason: input.reason.trim() } as Partial<Sale>);
  // estorno de comissões (registro negativo vinculado)
  for (const c of tx.ds.commissions.filter((x) => x.saleId === s.id && !x.reversalOf && x.amount > 0)) {
    // conta a pagar da comissão: o que não foi pago é cancelado; o que já foi pago vira débito do vendedor
    let paidCommission = 0;
    for (const p of tx.ds.payables.filter((x) => x.origin === "comissao" && x.refId === c.id && !x.canceled)) {
      const paid = sum(tx.ds.payments.filter((x) => x.payableId === p.id).map((x) => x.amount));
      paidCommission += paid;
      if (paid < p.amount) tx.update("payables", p.id, { canceled: true, amount: paid, description: `${p.description} (venda cancelada)` });
    }
    if (paidCommission > 0)
      tx.add("receivables", { id: tx.id("REC"), saleId: undefined, kind: "outros", counterparty: `Vendedor ${c.sellerId} (estorno de comissão paga)`, number: 1, of: 1, dueDate: addDays(tx.day, 30), amount: paidCommission, canceled: false });
    tx.update("commissions", c.id, { state: c.state === "paga" ? "paga" : "estornada" } as Partial<Commission>);
    tx.add("commissions", { ...c, id: tx.id("COM"), competence: tx.day, amount: -c.amount, state: "estornada", reversalOf: c.id });
  }
  // recebíveis em aberto são cancelados; valores recebidos (inclusive o sinal da reserva) geram devolução rastreável
  let received = 0;
  const reservation = tx.ds.reservations.find((r) => r.vehicleId === s.vehicleId && r.status === "convertida" && r.customerId === s.customerId && s.payments.some((p) => p.method === "sinal"));
  const linked = tx.ds.receivables.filter((x) => !x.canceled && (x.saleId === s.id || (reservation && x.reservationId === reservation.id)));
  for (const r of linked) {
    received += receivedOf(tx.ds, r);
    if (r.saleId === s.id) tx.update("receivables", r.id, { canceled: true });
  }
  // taxa financeira da venda ainda não paga é cancelada
  for (const p of tx.ds.payables.filter((x) => x.origin === "despesa" && x.refId === s.id && !x.canceled)) tx.update("payables", p.id, { canceled: true });
  // RN-04 (b): veículo de troca ainda em estoque é convertido em compra direta — valor de avaliação vira conta a pagar ao cliente
  if (s.tradeInVehicleId) {
    const t = tx.ds.vehicles.find((x) => x.id === s.tradeInVehicleId);
    if (t)
      tx.add("payables", { id: tx.id("PAG"), origin: "aquisicao", refId: t.id, counterparty: "Cliente (troca convertida em compra direta)", dueDate: addDays(tx.day, 5), amount: t.acquisitionCost, canceled: false, description: `Troca convertida em compra — ${t.plate}` });
  }
  const refund = input.refundAmount ?? received;
  if (refund > received) throw new DomainError("Valor a devolver maior que o recebido.");
  if (refund > 0)
    tx.add("payables", { id: tx.id("PAG"), origin: "devolucao_cliente", refId: s.id, counterparty: "Cliente (devolução)", dueDate: addDays(tx.day, 5), amount: refund, canceled: false, description: `Devolução de valores — venda ${s.id}` });
  if (received - refund > 0)
    tx.add("revenues", { id: tx.id("RAD"), category: "retencao_devolucao", saleId: s.id, competence: tx.day, amount: received - refund, description: "Retenção na devolução" });
  tx.move(v, delivered ? "devolucao" : "cancelamento_venda", to, { refType: "sale", refId: s.id, note: input.reason });
  const lead = s.leadId ? tx.ds.leads.find((l) => l.id === s.leadId) : undefined;
  if (lead) tx.update("leads", lead.id, { stage: "perdido", lostReason: "Desistiu", closedAt: tx.day } as Partial<Lead>);
  tx.audit(delivered ? "devolucao" : "cancelar_venda", "venda", s.id, `${delivered ? "Devolução" : "Cancelamento"}: ${v.brand} ${v.model} ${v.plate}`, input.reason);
  return tx.done();
}

export function payPayable(ds: DataSet, ctx: Ctx, payableId: ID, amount?: Cents): DataSet {
  need(ctx, "registrar_pagamento");
  const tx = new Tx(ds, ctx);
  const p = tx.ds.payables.find((x) => x.id === payableId);
  if (!p || p.canceled) throw new DomainError("Conta não encontrada ou cancelada.");
  const open = p.amount - sum(tx.ds.payments.filter((x) => x.payableId === p.id).map((x) => x.amount));
  const value = amount ?? open;
  positive(value, "Valor pago");
  if (value > open) throw new DomainError("Valor maior que o saldo em aberto.");
  tx.add("payments", { id: tx.id("PGT"), payableId: p.id, date: tx.day, amount: value });
  if (p.origin === "comissao") {
    for (const c of tx.ds.commissions.filter((x) => x.id === p.refId)) tx.update("commissions", c.id, { state: "paga" } as Partial<Commission>);
  }
  tx.audit("pagar", "conta_pagar", p.id, `Pago ${(value / 100).toFixed(2)} — ${p.description}`);
  return tx.done();
}

// ---------------- CRM ----------------

export function moveLead(ds: DataSet, ctx: Ctx, leadId: ID, stage: Exclude<LeadStage, "ganho" | "perdido">): DataSet {
  need(ctx, "crm_proprios");
  const tx = new Tx(ds, ctx);
  const l = tx.ds.leads.find((x) => x.id === leadId);
  if (!l) throw new DomainError("Lead não encontrado.");
  if (ctx.user.role === "vendedor" && ctx.user.sellerId !== l.sellerId) throw new DomainError("Lead de outro vendedor.");
  if (l.stage === "ganho" || l.stage === "perdido") throw new DomainError("Lead encerrado.");
  tx.update("leads", l.id, { stage, lastContactAt: tx.day } as Partial<Lead>);
  tx.add("interactions", { id: tx.id("INT"), leadId: l.id, at: tx.at, type: "mensagem", note: `Etapa alterada para ${stage}`, userId: ctx.user.id });
  tx.audit("lead_etapa", "lead", l.id, `Lead → ${stage}`);
  return tx.done();
}

export function loseLead(ds: DataSet, ctx: Ctx, leadId: ID, reason: LostReason): DataSet {
  need(ctx, "crm_proprios");
  const tx = new Tx(ds, ctx);
  const l = tx.ds.leads.find((x) => x.id === leadId);
  if (!l) throw new DomainError("Lead não encontrado.");
  if (ctx.user.role === "vendedor" && ctx.user.sellerId !== l.sellerId) throw new DomainError("Lead de outro vendedor.");
  if (l.stage === "ganho" || l.stage === "perdido") throw new DomainError("Lead já encerrado.");
  tx.update("leads", l.id, { stage: "perdido", lostReason: reason, closedAt: tx.day } as Partial<Lead>);
  tx.audit("lead_perdido", "lead", l.id, `Lead perdido: ${reason}`);
  return tx.done();
}

export function createLead(
  ds: DataSet,
  ctx: Ctx,
  input: { name: string; phone: string; email: string; origin: Lead["origin"]; sellerId: ID; priceRange: string; consentMarketing: boolean },
): DataSet {
  need(ctx, "crm_proprios");
  const name = input.name.trim();
  if (name.length < 3) throw new DomainError("Informe o nome do cliente.");
  if (!/^\(\d{2}\) \d{4,5}-\d{4}$/.test(input.phone)) throw new DomainError("Telefone no formato (00) 00000-0000.");
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new DomainError("E-mail inválido.");
  requireSeller(ds, input.sellerId, ctx.at ?? `${ds.params.referenceDate}T12:00`);
  if (ctx.user.role === "vendedor" && ctx.user.sellerId !== input.sellerId) throw new DomainError("O vendedor só cria leads para a própria carteira.");
  const dup = ds.customers.find((c) => c.phone === input.phone || (input.email && c.email === input.email));
  const tx = new Tx(ds, ctx);
  const customerId = dup?.id ?? tx.id("CLI");
  if (!dup)
    tx.add("customers", { id: customerId, name, phone: input.phone, email: input.email, city: "—", origin: input.origin, priceRange: input.priceRange, ownerSellerId: input.sellerId, createdAt: tx.day, consentMarketing: input.consentMarketing });
  const leadId = tx.id("LEAD");
  tx.add("leads", { id: leadId, customerId, sellerId: input.sellerId, origin: input.origin, stage: "novo", createdAt: tx.day, lastContactAt: tx.day, interestVehicleIds: [] });
  tx.audit("criar_lead", "lead", leadId, `Novo lead${dup ? " (cliente já cadastrado — duplicidade evitada)" : ""}: ${name}`);
  return tx.done();
}

// ---------------- Metas e parâmetros ----------------

export function setGoal(ds: DataSet, ctx: Ctx, input: { month: string; sellerId?: ID; units: number; grossProfit: Cents; reason: string }): DataSet {
  need(ctx, "metas");
  if (input.units < 0 || input.grossProfit < 0) throw new DomainError("Meta inválida.");
  const tx = new Tx(ds, ctx);
  const cur = tx.ds.goals.find((g) => g.month === input.month && g.sellerId === input.sellerId);
  if (cur) {
    if (!input.reason.trim()) throw new DomainError("Informe o motivo da alteração da meta (RN-13).");
    tx.update("goals", cur.id, { units: input.units, grossProfit: input.grossProfit, rev: cur.rev + 1, changedBy: ctx.user.id, changeReason: input.reason });
    tx.audit("alterar_meta", "meta", cur.id, `Meta ${input.month}: ${cur.units}→${input.units} un.`, input.reason);
  } else {
    const id = tx.id("META");
    tx.add("goals", { id, month: input.month, sellerId: input.sellerId, units: input.units, grossProfit: input.grossProfit, rev: 1 });
    tx.audit("criar_meta", "meta", id, `Meta ${input.month}: ${input.units} un.`);
  }
  return tx.done();
}

export function updateParams(ds: DataSet, ctx: Ctx, patch: Partial<DataSet["params"]>): DataSet {
  need(ctx, "parametros");
  for (const [k, val] of Object.entries(patch)) {
    if (typeof val === "number" && (!Number.isFinite(val) || val < 0)) throw new DomainError(`Parâmetro inválido: ${k}.`);
  }
  const tx = new Tx(ds, ctx);
  tx.ds.params = { ...tx.ds.params, ...patch };
  tx.audit("parametros", "parametros", "params", `Parâmetros alterados: ${Object.keys(patch).join(", ")}`);
  return tx.done();
}
