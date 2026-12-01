import type { Role } from "./types";

/** Matriz de permissões (planejamento §9). Verificada na camada de comandos, não só na UI. */
export type Action =
  | "ver_custos"
  | "ver_dashboard_completo"
  | "propor_compra"
  | "aprovar_compra"
  | "movimentar_veiculo"
  | "liberar_venda"
  | "desfazer_compra"
  | "gerir_tarefas"
  | "lancar_custo_tarefa"
  | "reservar"
  | "cancelar_reserva"
  | "registrar_venda"
  | "aprovar_abaixo_minimo"
  | "cancelar_venda"
  | "confirmar_financeiro"
  | "registrar_entrega"
  | "lancar_despesa"
  | "registrar_pagamento"
  | "crm_proprios"
  | "crm_todos"
  | "metas"
  | "parametros"
  | "ver_auditoria"
  | "ver_financeiro";

const ALL: Role[] = ["administrador", "gestor", "financeiro", "vendedor", "preparacao"];

export const PERMISSIONS: Record<Action, Role[]> = {
  ver_custos: ["administrador", "gestor", "financeiro"],
  ver_dashboard_completo: ["administrador", "gestor", "financeiro"],
  propor_compra: ["administrador", "gestor", "vendedor"],
  aprovar_compra: ["administrador", "gestor"],
  movimentar_veiculo: ["administrador", "gestor", "preparacao"],
  liberar_venda: ["administrador", "gestor"],
  desfazer_compra: ["administrador", "gestor"],
  gerir_tarefas: ["administrador", "gestor", "preparacao"],
  lancar_custo_tarefa: ["administrador", "gestor", "preparacao"],
  reservar: ["administrador", "gestor", "vendedor"],
  cancelar_reserva: ["administrador", "gestor", "vendedor"],
  registrar_venda: ["administrador", "gestor", "vendedor"],
  aprovar_abaixo_minimo: ["administrador", "gestor"],
  cancelar_venda: ["administrador", "gestor"],
  confirmar_financeiro: ["administrador", "gestor", "financeiro"],
  registrar_entrega: ["administrador", "gestor", "vendedor"],
  lancar_despesa: ["administrador", "gestor", "financeiro"],
  registrar_pagamento: ["administrador", "financeiro"],
  crm_proprios: ["administrador", "gestor", "vendedor"],
  crm_todos: ["administrador", "gestor"],
  metas: ["administrador", "gestor"],
  parametros: ["administrador"],
  ver_auditoria: ["administrador", "gestor", "financeiro"],
  ver_financeiro: ["administrador", "gestor", "financeiro"],
};

export const ROLE_LABEL: Record<Role, string> = {
  administrador: "Administrador",
  gestor: "Gestor",
  financeiro: "Financeiro",
  vendedor: "Vendedor",
  preparacao: "Preparação",
};

export function can(role: Role, action: Action): boolean {
  return PERMISSIONS[action].includes(role);
}

export { ALL as ALL_ROLES };
