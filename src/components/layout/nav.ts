import {
  BadgeDollarSign,
  CarFront,
  FileBarChart2,
  HandCoins,
  Landmark,
  LayoutDashboard,
  Settings,
  Trophy,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/domain/types";

export interface NavItem {
  to: string;
  label: string;
  short: string;
  icon: LucideIcon;
  description: string;
  roles: Role[];
  mobile?: boolean;
}

const all: Role[] = ["administrador", "gestor", "financeiro", "vendedor", "preparacao"];

export const NAV: NavItem[] = [
  { to: "/", label: "Visão geral", short: "Início", icon: LayoutDashboard, description: "Resultado, estoque, caixa e alertas da revenda.", roles: all, mobile: true },
  { to: "/estoque", label: "Estoque", short: "Estoque", icon: CarFront, description: "Veículos, idade, custos e movimentações.", roles: all, mobile: true },
  { to: "/compras", label: "Compras", short: "Compras", icon: HandCoins, description: "Avaliações, propostas e aprovações de aquisição.", roles: ["administrador", "gestor", "vendedor"] },
  { to: "/preparacao", label: "Preparação", short: "Preparo", icon: Wrench, description: "Tarefas, oficina, documentação e TTL.", roles: ["administrador", "gestor", "preparacao"] },
  { to: "/vendas", label: "Vendas", short: "Vendas", icon: BadgeDollarSign, description: "Reservas, vendas, entregas e cancelamentos.", roles: ["administrador", "gestor", "vendedor", "financeiro"], mobile: true },
  { to: "/crm", label: "CRM", short: "CRM", icon: Users, description: "Leads, funil, clientes e motivos de perda.", roles: ["administrador", "gestor", "vendedor"] },
  { to: "/equipe", label: "Equipe", short: "Equipe", icon: Trophy, description: "Ranking, metas e comissões dos vendedores.", roles: ["administrador", "gestor", "vendedor", "financeiro"] },
  { to: "/financeiro", label: "Financeiro", short: "Financeiro", icon: Landmark, description: "DRE gerencial, rentabilidade, caixa e contas.", roles: ["administrador", "gestor", "financeiro"], mobile: true },
  { to: "/relatorios", label: "Relatórios", short: "Relatórios", icon: FileBarChart2, description: "Central de relatórios com exportação.", roles: ["administrador", "gestor", "financeiro"] },
  { to: "/configuracoes", label: "Configurações", short: "Ajustes", icon: Settings, description: "Perfil da demonstração, parâmetros e auditoria.", roles: all },
];

export function navFor(role: Role) {
  return NAV.filter((n) => n.roles.includes(role));
}
