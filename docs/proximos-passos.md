# Estado do projeto e próximos passos

> Produção **pausada a pedido do usuário em 01/12/2026**, no meio da **Fase 0 — Fundações**.
> Este arquivo diz exatamente onde paramos e como retomar.

## Situação atual

| Item | Situação |
|---|---|
| Planejamento (`docs/planejamento.md`) | Concluído e aprovado; revisado por 2 agentes independentes (29 achados corrigidos); §10 atualizado para o layout obrigatório |
| Agentes (`.claude/agents/`) | 13 agentes criados e atualizados para o layout Glassy |
| Decisões técnicas (`docs/decisoes-tecnicas.md`) | DT-01 a DT-12 registradas |
| Projeto Vite + React + TS + Tailwind 4 + estrutura shadcn | Configurado (`package.json`, `vite.config.ts`, `tsconfig*.json`, `components.json`, `eslint.config.js`, `playwright.config.ts`) |
| Layout de referência | Copiado para `src/components/ui/glassy-dashboard.tsx` (corrigida só a quebra de `"\r\n"`) |
| Imagem de fundo | `public/images/fundo-revenda.jpg` — foto de Dextar Studio, Licença Unsplash (https://unsplash.com/photos/ccgjEBvHTIU); crédito deve aparecer no rodapé |
| Domínio (`src/domain/`) | **Feito:** tipos, datas, máquina de status, permissões, métricas (`metrics/core.ts`, `finance.ts`, `operations.ts`) e comandos (`commands.ts`) |
| Base fictícia (`src/data/seed.ts`) | **Feita e calibrada:** ~440 veículos, ~390 vendas em 13 meses, estoque ~49, margem bruta ~9%, ~1.100 clientes, conversão ~35% |
| Store e seletores (`src/app/store.ts`, `selectors.ts`) | Feitos |
| Estilos (`src/styles/index.css`) | Feito: tokens `--gd-*` adaptados (grafite + cobre), temas claro/escuro, responsivo, impressão |
| Primitivos de UI | Feitos: `components/ui/glass.tsx`, `data-table.tsx`, `count.tsx`, `components/charts/index.tsx`, `components/layout/nav.ts` |
| **Não feito ainda** | `src/main.tsx`, `src/App.tsx`, rotas, `AppShell` (barra superior, dock lateral/inferior, pesquisa Ctrl+K, alertas, perfil, avisos, animações GSAP), páginas, rota `/referencia` |
| Testes | Só um teste de diagnóstico da base (`tests/unit/seed-stats.test.ts`). Testes de integridade e de métricas ainda não escritos |
| Verificações | `npm run typecheck`, `lint` e `build` **ainda não executados** (o app ainda não tem ponto de entrada) — tudo acima é **não verificado** quanto a compilação |

## Próximo passo (retomar aqui)

Concluir a **Fase 0**, nesta ordem:

1. **Ponto de entrada e casca da aplicação**
   - `src/main.tsx` (importa `styles/index.css`, monta `<App/>`).
   - `src/App.tsx` com `createBrowserRouter` e páginas carregadas sob demanda.
   - `src/components/layout/AppShell.tsx`: fundo com `public/images/fundo-revenda.jpg`, barra superior em pílula (marca, pesquisa global Ctrl+K, filtro de período, tema, alertas via `alerts()`, perfil da demonstração), dock lateral com todos os módulos de `nav.ts` e dock inferior no celular (4 atalhos + "Mais"), animação de entrada GSAP de `[data-gd-enter]` e contadores `[data-gd-count]` (copiar o comportamento da referência), avisos (`toasts` da store), rodapé com crédito da foto e aviso "dados fictícios".
   - Rota `/referencia` exibindo `GlassyDashboard` original para comparação visual.
   - Páginas provisórias para cada módulo ("disponível na Fase 1").
2. **Testes da Fase 0** (`tests/unit`, `tests/property`):
   - Invariantes do §7.2 do planejamento sobre a base gerada (sem órfãos, uma venda válida por veículo, status = última movimentação, soma de percentuais = 100%, recebido ≤ parcela, estornos referenciam original).
   - Fórmulas: caso dourado do §6.3 (CTV 67.700, LB 6.300, comissão 876, MC 5.424, RLGE 3.574), validade de venda em P, reversão de cancelamento em período posterior, máquina de status (válidas e inválidas), permissões por perfil.
   - Reconciliação: soma dos demonstrativos por veículo = DRE (exceto rateio).
3. **Verificar**: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` — corrigir tudo.
4. **Auditoria independente da Fase 0**: `arquiteto-software` + `analista-financeiro-bi` + `auditor-qualidade-visual` (comparar casca com `/referencia`). Registrar achados em `docs/registro-auditoria.md`.
5. **Relatório de fim de fase**, commit e push. Depois, **pausar** e aguardar o usuário para a Fase 1.

Fase 1 em diante: seguir §12 do planejamento (Dashboard executivo, Estoque, Compras, Preparação básica, Vendas, Financeiro básico, Equipe).

## Como rodar

```bash
npm install
npm test          # hoje só o diagnóstico da base
npm run dev       # disponível após o passo 1
```

## Pendências conhecidas

- `@tanstack/react-table` e `@tanstack/react-virtual` estão instalados, mas a tabela foi escrita sem eles (`data-table.tsx`). Decidir na retomada: remover as dependências e atualizar DT-04, ou usar a virtualização em tabelas grandes.
- Seed: vendas com troca nunca são canceladas na base (simplificação documentada no código); cenário de cancelamento com troca deve ser coberto por teste de comando.
