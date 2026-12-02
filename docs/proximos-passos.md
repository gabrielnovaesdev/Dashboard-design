# Estado do projeto e próximos passos

> **Fase 0 — Fundações: concluída em 02/12/2026 e produção pausada** (pedido do usuário: commit + push ao fim de cada fase e aguardar).
> Este arquivo diz onde paramos e como retomar.

## Situação ao fim da Fase 0

| Item | Situação |
|---|---|
| Aplicação | Abre com `npm run dev` (http://localhost:5173). Moldura completa no estilo Glassy: barra superior, pesquisa global (Ctrl+K), alertas, perfil da demonstração, tema claro/escuro, dock lateral e inferior (celular), animações GSAP, rodapé com crédito da foto |
| Páginas | **Visão geral (prévia)** com métricas reais da base; demais módulos com página provisória "Disponível na Fase N"; `/referencia` exibe o layout original |
| Domínio | Tipos, datas, máquina de status, permissões, métricas (DRE, estoque, CRM, equipe, alertas), comandos com validação de referências, permissões e auditoria |
| Base fictícia | Determinística; 13 meses; estoque ~49; margem bruta ~9%; caixa sempre positivo; cancelamentos e reservas ativas presentes |
| Testes | 35 testes (caso dourado §6.3, regras, status, permissões, invariantes §7.2, reconciliação DRE, propriedade com comandos aleatórios) — todos passando |
| Verificações | `typecheck` ✔ · `lint` ✔ · `test` ✔ · `build` ✔ |
| Auditoria | 3 auditores independentes; achados Críticos e Altos corrigidos; Médios/Baixos pendentes listados em `docs/registro-auditoria.md` |
| Não verificado | E2E Playwright, axe-core (acessibilidade), desempenho com base 10×, **reauditoria** dos agentes após as correções |

## Próximo passo (retomar aqui): Fase 1 — Estrutura essencial

0. **Reauditoria rápida da Fase 0** (`analista-financeiro-bi` e `auditor-qualidade-visual`) sobre as correções registradas, para fechar o parecer formalmente.
1. **Pendências Médias da Fase 0** que afetam a Fase 1 (ver registro): F0-A03 (índice na transação), F0-A04 (fórmulas únicas: `estimatedTax`, `delta` no domínio), F0-A07 (validação da carga com Zod), F0-A08 (antes/depois na auditoria), F0-A11 (hooks nomeados em `selectors.ts`), F0-F08 (conciliador demonstrativo × DRE), F0-F11 (comissões provisionadas/pagas), F0-V12 (plural e ícones dos alertas). Dividir `commands.ts` em `src/domain/commands/` (DT-13).
2. **Telas da Fase 1** (planejamento §5 e §12), sugerindo divisão entre agentes sem sobreposição de arquivos:
   - Visão geral completa (§5.1): 6 KPIs de resultado + 6 de estoque/caixa, alertas, gráficos, drill-down em painel lateral.
   - Estoque (§5.2): tabela, ficha do veículo com demonstrativo, movimentações, análise de idade/giro.
   - Compras (§5.3) e Preparação básica (§5.4): avaliação, aprovação, quadro de tarefas, TTL, liberação.
   - Vendas (§5.5): reserva, venda, entrega condicionada, cancelamento/devolução.
   - Financeiro básico (§5.8): DRE gerencial, contas a pagar/receber, fluxo realizado.
   - Equipe (§5.7): ranking, ficha do vendedor, metas, comissões.
   - Configurações: perfil, parâmetros, auditoria, restaurar dados.
3. **Testes da Fase 1**: E2E Playwright dos cenários A–D e F (§11.2), axe-core, capturas visuais.
4. **Auditoria da Fase 1**, correções, relatório, commit, push e **pausa**.

## Como rodar

```bash
npm install
npm run dev        # aplicação
npm test           # 35 testes
npm run build      # build de produção
```
