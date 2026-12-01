/**
 * Tipos do domínio. Valores monetários são SEMPRE inteiros em centavos (DT-06).
 * Datas: ISODate = "AAAA-MM-DD"; ISODateTime = "AAAA-MM-DDTHH:mm".
 */
export type ID = string;
export type Cents = number;
export type ISODate = string;
export type ISODateTime = string;

export type VehicleStatus =
  | "negociacao_compra"
  | "aguardando_documentacao"
  | "em_preparacao"
  | "em_manutencao"
  | "disponivel"
  | "reservado"
  | "vendido"
  | "entregue"
  | "devolvido"
  | "compra_nao_concluida"
  | "compra_desfeita";

export type VehicleCategory = "Hatch" | "Sedã" | "SUV" | "Picape" | "Utilitário" | "Esportivo";
export type AcquisitionOrigin = "particular" | "troca" | "fornecedor" | "leilao" | "repasse";
export type Transmission = "Manual" | "Automático" | "CVT";
export type Fuel = "Flex" | "Gasolina" | "Diesel" | "Híbrido" | "Elétrico";

export interface Vehicle {
  id: ID;
  stockCode: string;
  brand: string;
  model: string;
  version: string;
  yearMfg: number;
  yearModel: number;
  color: string;
  km: number;
  transmission: Transmission;
  fuel: Fuel;
  doors: number;
  category: VehicleCategory;
  plate: string;
  chassis: string;
  status: VehicleStatus;
  locationId: ID;
  acquisitionDate: ISODate;
  acquisitionOrigin: AcquisitionOrigin;
  supplierId?: ID;
  /** vendedor que negociou a compra */
  buyerSellerId: ID;
  acquisitionCost: Cents;
  listPrice: Cents;
  minPrice: Cents;
  marketValue: Cents;
  releasedAt?: ISODate;
  notes: string;
  /** concorrência otimista (RN-01) */
  rev: number;
  /** documentação: CRV/ATPV, gravame, restrições, laudo */
  docs: { regular: boolean; lien: boolean; inspection: "aprovado" | "apontamento" | "reprovado" | "pendente"; pendingDebts: Cents };
}

export type MovementType =
  | "compra"
  | "troca_recebida"
  | "envio_preparacao"
  | "envio_manutencao"
  | "liberacao"
  | "transferencia_local"
  | "saida_temporaria"
  | "retorno"
  | "reserva"
  | "cancelamento_reserva"
  | "venda"
  | "entrega"
  | "cancelamento_venda"
  | "devolucao"
  | "compra_desfeita"
  | "compra_nao_concluida"
  | "ajuste_status";

export interface Movement {
  id: ID;
  vehicleId: ID;
  type: MovementType;
  at: ISODateTime;
  userId: ID;
  fromStatus?: VehicleStatus;
  toStatus?: VehicleStatus;
  fromLocationId?: ID;
  toLocationId?: ID;
  refType?: "sale" | "reservation" | "task" | "purchase";
  refId?: ID;
  note?: string;
}

export type ExpenseCategory =
  | "manutencao"
  | "funilaria"
  | "higienizacao"
  | "estetica"
  | "transporte"
  | "documentacao"
  | "taxa_transferencia"
  | "taxas_financeiras"
  | "garantia"
  | "perda_devolucao"
  | "perda_compra_desfeita"
  | "preparacao_entrega"
  | "administrativa"
  | "marketing"
  | "aluguel"
  | "energia"
  | "folha"
  | "impostos"
  | "outras";

export interface Expense {
  id: ID;
  category: ExpenseCategory;
  /** direta = vinculada a veículo (RN-07) */
  kind: "direta" | "indireta";
  nature: "fixa" | "variavel";
  /** true = compõe o custo total do veículo (CTV) */
  capitalized: boolean;
  vehicleId?: ID;
  taskId?: ID;
  saleId?: ID;
  competence: ISODate;
  amount: Cents;
  description: string;
  supplier: string;
  status: "ativa" | "estornada";
  reversalOf?: ID;
}

export type PaymentMethod = "avista" | "financiamento" | "parcelado" | "troca" | "sinal";

export interface SaleSeller { sellerId: ID; share: number }

export interface Sale {
  id: ID;
  vehicleId: ID;
  customerId: ID;
  leadId?: ID;
  sellers: SaleSeller[];
  date: ISODate;
  listPriceAtSale: Cents;
  price: Cents;
  payments: { method: PaymentMethod; amount: Cents }[];
  tradeInVehicleId?: ID;
  financeInstitution?: string;
  /** taxa financeira paga pela loja (despesa variável de venda) */
  financeFee: Cents;
  status: "valida" | "cancelada" | "devolvida";
  canceledAt?: ISODate;
  cancelReason?: string;
  deliveredAt?: ISODate;
  belowMinApprovedBy?: ID;
  /** pendências que impedem a entrega */
  deliveryBlockers: ("pagamento" | "financiamento" | "documentacao")[];
}

export interface AdditionalRevenue {
  id: ID;
  category: "retorno_financiamento" | "sinal_retido" | "retencao_devolucao" | "servicos" | "outras";
  saleId?: ID;
  competence: ISODate;
  amount: Cents;
  description: string;
}

export interface Receivable {
  id: ID;
  saleId?: ID;
  reservationId?: ID;
  kind: "venda" | "financiamento" | "parcela" | "sinal" | "fornecedor" | "outros";
  counterparty: string;
  number: number;
  of: number;
  dueDate: ISODate;
  amount: Cents;
  canceled: boolean;
}

export interface Receipt { id: ID; receivableId: ID; date: ISODate; amount: Cents; method: string; reversalOf?: ID }

export interface Payable {
  id: ID;
  origin: "aquisicao" | "despesa" | "comissao" | "quitacao_troca" | "devolucao_cliente";
  refId: ID;
  counterparty: string;
  dueDate: ISODate;
  amount: Cents;
  canceled: boolean;
  description: string;
}

export interface Payment { id: ID; payableId: ID; date: ISODate; amount: Cents; reversalOf?: ID }

export interface Commission {
  id: ID;
  saleId: ID;
  sellerId: ID;
  /** competência: data da venda, ou do cancelamento no caso de estorno */
  competence: ISODate;
  base: Cents;
  amount: Cents;
  state: "provisionada" | "aprovada" | "paga" | "estornada";
  reversalOf?: ID;
  ruleVersion: number;
}

export interface Seller {
  id: ID;
  name: string;
  hiredAt: ISODate;
  terminatedAt?: ISODate;
  hue: number;
}

export interface Goal {
  id: ID;
  month: string; // AAAA-MM
  sellerId?: ID; // ausente = meta coletiva
  units: number;
  grossProfit: Cents;
  rev: number;
  changedBy?: ID;
  changeReason?: string;
}

export type LeadOrigin = "Instagram" | "WhatsApp" | "Site" | "Indicação" | "Portais" | "Loja física";
export type LeadStage =
  | "novo"
  | "primeiro_contato"
  | "atendimento"
  | "interesse"
  | "visita_agendada"
  | "proposta"
  | "negociacao"
  | "ganho"
  | "perdido";

export type LostReason =
  | "Preço"
  | "Financiamento negado"
  | "Comprou em outra loja"
  | "Desistiu"
  | "Veículo vendido a outro cliente"
  | "Sem contato"
  | "Outro";

export interface Customer {
  id: ID;
  name: string;
  phone: string;
  email: string;
  city: string;
  origin: LeadOrigin;
  priceRange: string;
  ownerSellerId: ID;
  createdAt: ISODate;
  consentMarketing: boolean;
  anonymized?: boolean;
}

export interface Lead {
  id: ID;
  customerId: ID;
  sellerId: ID;
  origin: LeadOrigin;
  stage: LeadStage;
  createdAt: ISODate;
  lastContactAt: ISODate;
  closedAt?: ISODate;
  lostReason?: LostReason;
  saleId?: ID;
  interestVehicleIds: ID[];
}

export interface Interaction {
  id: ID;
  leadId: ID;
  at: ISODateTime;
  type: "ligação" | "mensagem" | "visita" | "test-drive" | "proposta";
  note: string;
  userId: ID;
}

export interface Reservation {
  id: ID;
  vehicleId: ID;
  customerId: ID;
  sellerId: ID;
  createdAt: ISODate;
  validUntil: ISODate;
  deposit: Cents;
  status: "ativa" | "convertida" | "cancelada" | "expirada";
  depositOutcome?: "abatido" | "devolvido" | "credito" | "retido";
}

export type TaskStage = "inspecao" | "mecanica" | "funilaria" | "estetica" | "documentacao" | "fotos" | "entrega";

export interface Task {
  id: ID;
  vehicleId: ID;
  stage: TaskStage;
  title: string;
  assignee: string;
  createdAt: ISODate;
  dueDate: ISODate;
  plannedCost: Cents;
  actualCost?: Cents;
  status: "pendente" | "andamento" | "concluida" | "cancelada";
  completedAt?: ISODate;
  mandatory: boolean;
}

export interface Supplier { id: ID; name: string; type: "particular" | "loja" | "leilao" | "concessionaria" }
export interface Location { id: ID; name: string }

export type Role = "administrador" | "gestor" | "financeiro" | "vendedor" | "preparacao";
export interface User { id: ID; name: string; role: Role; sellerId?: ID }

export interface AuditEntry {
  id: ID;
  at: ISODateTime;
  userId: ID;
  action: string;
  entity: string;
  entityId: ID;
  summary: string;
  reason?: string;
}

export interface Params {
  referenceDate: ISODate;
  initialCash: Cents;
  initialCashDate: ISODate;
  /** alíquota estimada sobre (preço − custo de aquisição) — DT-08 */
  saleTaxRate: number;
  additionalRevenueTaxRate: number;
  incomeTaxRate: number;
  commissionRate: number;
  commissionMin: Cents;
  carryingRateMonthly: number;
  daysSupplyTarget: number;
  ttlTargetDays: number;
  ageWarnDays: number;
  ageCriticalDays: number;
  lowMarginThreshold: number;
  inventoryCapCents: Cents;
  reservationValidityDays: number;
  purchaseApprovalLimit: Cents;
  allocation: "por_veiculo" | "por_receita";
}

export interface DataSet {
  params: Params;
  vehicles: Vehicle[];
  movements: Movement[];
  expenses: Expense[];
  sales: Sale[];
  revenues: AdditionalRevenue[];
  receivables: Receivable[];
  receipts: Receipt[];
  payables: Payable[];
  payments: Payment[];
  commissions: Commission[];
  sellers: Seller[];
  goals: Goal[];
  customers: Customer[];
  leads: Lead[];
  interactions: Interaction[];
  reservations: Reservation[];
  tasks: Task[];
  suppliers: Supplier[];
  locations: Location[];
  users: User[];
  audit: AuditEntry[];
  seq: number;
}

export interface Period { start: ISODate; end: ISODate }
