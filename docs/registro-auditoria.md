# Registro de auditoria

Gravidade: **Crítico** · **Alto** · **Médio** · **Baixo**. Crítico e Alto bloqueiam a entrega.
Status: corrigido · pendente (fase indicada) · aceito (risco registrado).

## Fase 0 — Fundações (02/12/2026)

Auditores independentes (subagentes em contexto separado, sem permissão de edição): `arquiteto-software`, `analista-financeiro-bi`, `auditor-qualidade-visual`.
Pareceres iniciais: **arquitetura REPROVADO (1 Alto)** · **financeiro REPROVADO (5 Altos + suíte vermelha por timeout)** · **visual REPROVADO (1 Crítico, 3 Altos)**.

| ID | Módulo | Descrição | Gravidade | Status | Correção / reteste |
|---|---|---|---|---|---|
| F0-A01 | Domínio/comandos | Comandos aceitavam cliente, vendedor e lead inexistentes e percentuais fora de 0–1 (§7.2 "sem órfãos") | Alto | corrigido | `requireCustomer/Seller/Lead`, validação de `share`, vendedor só reserva/cria lead em nome próprio. Teste `golden.test.ts` "§7.2: recusa…" |
| F0-A02 | Vendas | Pagamento "troca" e "sinal" aceitos sem veículo/reserva | Médio | corrigido | "troca" bloqueada até existir o fluxo próprio; sinal abatido automaticamente da reserva ativa (teste "sinal da reserva abate o saldo") |
| F0-A03 | Domínio | Risco latente de índice `idx` desatualizado dentro da transação | Médio | pendente (Fase 1) | Regra: métricas só recebem a base `ds`; `Tx.done()` sempre gera nova identidade. Adicionar teste de invalidação |
| F0-A04 | Métricas | Fórmulas repetidas (tributo, CTV, lucro bruto) fora de função única; `delta` na UI | Médio | pendente (Fase 1) | Extrair `estimatedTax`, usar `vehicleCost`/`saleGrossProfit`; mover `delta` para o domínio |
| F0-A05 | Documentação | CLAUDE.md citava diretórios inexistentes | Médio | corrigido | CLAUDE.md atualizado e DT-13 registrada |
| F0-A06 | Dependências | `date-fns`, `@tanstack/*` instalados e não usados | Médio | corrigido | Removidos; DT-03/DT-04 atualizadas. `zod` mantido para a validação da carga (F0-A07) |
| F0-A07 | Store | Carga do localStorage sem validação de esquema; acessos fora de try | Médio | pendente (Fase 1) | Esquema Zod mínimo + `safeGet/safeSet` |
| F0-A08 | Auditoria | Entradas sem antes/depois por campo (§7.1) | Médio | pendente (Fase 1) | Acumular `changes` em `Tx.update` |
| F0-A09 | Compras | "Compra desfeita" não cancelava tarefas e gerava recebível mesmo sem pagamento; condição morta | Médio | corrigido | Cancela tarefas, cancela a conta não paga, recebível só do valor pago |
| F0-A10 | Código | Trechos sem efeito (seed, permissions, completeTask) | Baixo | pendente (Fase 1) | Limpeza |
| F0-A11 | UI | Páginas importam métricas direto; `alerts` calculado 2× | Baixo | pendente (Fase 1) | Hooks nomeados em `selectors.ts` + `no-restricted-imports` |
| F0-A12 | Testes | Invariantes faltantes (transições do log, comissão por venda, IDs inválidos) | Baixo | parcial | IDs inválidos cobertos; demais na Fase 1 |
| F0-F01 | Compras | Aprovação de compra de troca gerava conta a pagar (caixa indevido, RN-15) | Alto | corrigido | `approvePurchase` recusa origem "troca" (entra pelo fluxo da venda) |
| F0-F02 | Vendas | "troca"/"sinal" sem validação | Alto | corrigido | Ver F0-A02 |
| F0-F03 | Vendas | Cancelamento não devolvia sinal, não tratava a troca nem debitava comissão já paga (RN-04) | Alto | corrigido | Sinal incluído na devolução; troca em estoque convertida em compra direta (conta a pagar ao cliente); comissão paga vira recebível do vendedor |
| F0-F04 | Vendas | Conta a pagar de comissão permanecia aberta após cancelamento | Alto | corrigido | Cancelada no `cancelSale` (parte não paga) |
| F0-F05 | Base fictícia | Caixa negativo em quase todo o histórico | Alto | corrigido | Caixa inicial R$ 4,2 mi em 01/07/2025 (cobre o estoque inicial). Teste "caixa nunca fica negativo no fim de cada mês" |
| F0-F06 | Testes | Suíte vermelha por timeout do teste de propriedade | Médio | corrigido | Timeout explícito de 90 s |
| F0-F07 | Vendas | Taxa financeira não saía do caixa | Médio | corrigido | Conta a pagar da taxa no comando e na base |
| F0-F08 | Métricas | Demonstrativos × DRE sem conciliador; ajustes pós-venda fora das linhas | Médio | pendente (Fase 1) | Linhas datadas de ajuste + função de conciliação |
| F0-F09 | Base fictícia | Poucos cancelamentos/devoluções; reserva vencida ativa | Médio | parcial | Cancelamentos ≥ 8 garantidos por teste; reservas vencidas eliminadas (teste RN-09). Devoluções e ajustes pós-venda: Fase 1 |
| F0-F10 | Despesas | RN-20 usa status atual em vez da data da tarefa | Baixo | pendente (Fase 1) | Comparar `task.createdAt` × `sale.date` |
| F0-F11 | Métricas | Comissões provisionadas/pagas inexistentes; giro, meta e rateio parcialmente divergentes de §6.4 | Baixo | pendente (Fase 1) | Alinhar à tabela §6.4 |
| F0-F12 | Vendas | RN-19 sem instituição; crédito de sinal sem passivo | Baixo | parcial | Instituição obrigatória no financiamento; crédito do sinal: Fase 2 |
| F0-V01 | Visual | Diálogos presos no canto superior esquerdo | Crítico | corrigido | `margin: auto` no `.gd-dialog` (reteste visual em 1440: centralizado) |
| F0-V02 | Visual | Paleta grafite + cobre diverge da referência sem decisão registrada | Alto | corrigido (decisão) | Adaptação autorizada pelo usuário em 01/12/2026 ("adaptar as cores corretas para que fique bonito"); registrada em DT-14 e §10.1 |
| F0-V03 | Visual | Lucro bruto ilegível no gráfico de linha; eixo com marcas quebradas | Alto | corrigido | Barras empilhadas (custos e deduções + lucro bruto hachurado em teal); eixo com passos 1–2–2,5–5 |
| F0-V04 | Visual | Cores sem significado na rosca (cobre ≈ coral) | Alto | corrigido | Disponível teal, reservado ink, preparação ocre, manutenção cobre, documentação neutro; coral mais vermelho (#b3261e) para distinguir |
| F0-V05 | Visual | KPI de destaque grafite/cobre em vez de teal | Médio | aceito | Coerente com DT-14 (destaque em grafite com brilho cobre) |
| F0-V06 | Visual | Espaço morto no palco e rodapé cortado em 900 px | Médio | corrigido parcial | Altura do palco limitada; revisar com o dashboard completo na Fase 1 |
| F0-V07 | Visual | Quebra de "d" e rótulos de KPI em 390 px | Médio | corrigido | Espaço não separável, rótulo curto, altura mínima de 2 linhas no título |
| F0-V08 | Visual | Foco duplicado na pesquisa | Médio | corrigido | Contorno só no contêiner |
| F0-V09 | Visual | Subtítulo de desenvolvimento longo; "vs comparação" | Baixo | corrigido | Subtítulo curto; delta nomeia o período (ex.: "vs out/26") |
| F0-V10 | Visual | Marca truncada em 1024/768 | Baixo | corrigido | Subtítulo da marca oculto ≤ 1060 px |
| F0-V11 | Visual | "Finanças" no dock inferior | Baixo | corrigido | "Financeiro"; "Início" mantido como abreviação de Visão geral |
| F0-V12 | Visual | "1 reservas"; ícone único nos alertas | Baixo | pendente (Fase 1) | Plural e ícone por gravidade |

**Testes após correções:** `npm run typecheck` ✔ · `npm run lint` ✔ · `npm test` ✔ (35/35) · `npm run build` ✔.
**Não verificado nesta fase:** E2E com Playwright (sem telas funcionais ainda), acessibilidade com axe-core, desempenho com base 10×.
**Reauditoria pelos agentes:** não executada nesta fase (produção pausada a pedido do usuário). Deve ser a primeira ação da retomada.
