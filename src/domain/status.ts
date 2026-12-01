import type { VehicleStatus } from "./types";

/** Máquina de status do veículo (planejamento §5.2). Qualquer transição fora desta tabela é proibida. */
export const TRANSITIONS: Record<VehicleStatus, VehicleStatus[]> = {
  negociacao_compra: ["aguardando_documentacao", "compra_nao_concluida"],
  aguardando_documentacao: ["em_preparacao", "em_manutencao", "compra_desfeita"],
  em_preparacao: ["em_manutencao", "disponivel", "compra_desfeita", "reservado", "vendido"],
  em_manutencao: ["em_preparacao", "disponivel", "compra_desfeita", "reservado", "vendido"],
  disponivel: ["em_preparacao", "em_manutencao", "reservado", "vendido"],
  reservado: ["disponivel", "vendido"],
  vendido: ["entregue", "disponivel", "em_preparacao"],
  entregue: ["devolvido"],
  devolvido: ["em_preparacao", "aguardando_documentacao"],
  compra_nao_concluida: [],
  compra_desfeita: [],
};

export const STATUS_LABEL: Record<VehicleStatus, string> = {
  negociacao_compra: "Em negociação de compra",
  aguardando_documentacao: "Aguardando documentação",
  em_preparacao: "Em preparação",
  em_manutencao: "Em manutenção",
  disponivel: "Disponível",
  reservado: "Reservado",
  vendido: "Vendido",
  entregue: "Entregue",
  devolvido: "Devolvido",
  compra_nao_concluida: "Compra não concluída",
  compra_desfeita: "Compra desfeita",
};

/** Status que contam como estoque (§6.4). Vendido não entregue NÃO conta. */
export const STOCK_STATUSES: VehicleStatus[] = [
  "aguardando_documentacao",
  "em_preparacao",
  "em_manutencao",
  "disponivel",
  "reservado",
];

export function isStock(s: VehicleStatus): boolean {
  return STOCK_STATUSES.includes(s);
}

/** Transições que exigem aprovação de gestor/administrador. */
export const NEEDS_MANAGER: Array<[VehicleStatus, VehicleStatus]> = [
  ["aguardando_documentacao", "compra_desfeita"],
  ["em_preparacao", "compra_desfeita"],
  ["em_manutencao", "compra_desfeita"],
  ["em_preparacao", "reservado"],
  ["em_manutencao", "reservado"],
  ["em_preparacao", "vendido"],
  ["em_manutencao", "vendido"],
  ["vendido", "disponivel"],
  ["vendido", "em_preparacao"],
  ["entregue", "devolvido"],
];

export function canTransition(from: VehicleStatus, to: VehicleStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function needsManager(from: VehicleStatus, to: VehicleStatus): boolean {
  return NEEDS_MANAGER.some(([a, b]) => a === from && b === to);
}
