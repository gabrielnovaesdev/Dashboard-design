# Registro de decisões técnicas

Formato: contexto → decisão → consequências. Decisões novas são acrescentadas no fim; decisões substituídas são marcadas, nunca apagadas.

---

## DT-01 — Orquestrador é a sessão principal
**Contexto:** subagentes do Claude Code não conseguem criar outros subagentes.
**Decisão:** o papel de Orquestrador/Tech Lead é exercido pela sessão principal; os demais papéis são subagentes em `.claude/agents/`.
**Consequências:** não existe arquivo `project-orchestrator.md`; toda delegação e consolidação passa pela sessão principal.

## DT-02 — Sem banco de dados; base fictícia em memória
**Contexto:** orientação do usuário: projeto de estudo, sem banco de dados e sem dados reais.
**Decisão:** dados em store no navegador (Zustand), inicializada por seed determinístico (semente fixa, data de referência 30/11/2026), persistência opcional em `localStorage` com botão de restauração. Acesso a dados por interfaces de repositório.
**Consequências:** não há especialista em banco de dados; integridade garantida pela camada de domínio e por testes de invariantes. Um backend futuro substitui apenas a implementação dos repositórios.

## DT-03 — Pilha de frontend *(complementada por DT-11)*
**Decisão:** React + TypeScript (estrito) + Vite; React Router; Tailwind CSS com tokens; Zustand; Zod. *(02/12/2026: date-fns removido — datas em funções próprias de `src/domain/dates.ts`.)*
**Motivo:** ecossistema maduro, tipagem forte para regras financeiras, build rápido, sem servidor.

## DT-04 — Gráficos e tabelas *(substituída em parte por DT-12)*
**Decisão original:** Apache ECharts para gráficos; TanStack Table + TanStack Virtual para tabelas.
**Situação:** gráficos substituídos por DT-12. Em 02/12/2026 a tabela passou a ser própria (`src/components/ui/data-table.tsx`) e as dependências TanStack foram removidas; virtualização só se o teste de volume 10× (Fase 4) exigir.

## DT-05 — Sem integrações externas
**Decisão:** valor de mercado, origem de leads e documentação são informados manualmente. Nenhuma integração com FIPE, DETRAN, portais, bancos ou redes sociais é simulada como se existisse.

## DT-06 — Dinheiro em centavos inteiros
**Decisão:** todos os valores monetários são inteiros em centavos; percentuais calculados em ponto flutuante e arredondados só na exibição.
**Motivo:** evitar diferenças de centavos entre dashboard e relatórios.

## DT-07 — Fórmulas centralizadas
**Decisão:** toda métrica é uma função pura em `src/domain/metrics/`, com teste unitário; componentes de UI não calculam KPIs.
**Motivo:** requisito de consistência entre módulos e rastreabilidade.

## DT-08 — Tributos como estimativa gerencial configurável
**Decisão:** alíquota efetiva estimada aplicada sobre (preço efetivo − custo de aquisição); demo 10%. Rotulada como estimativa em toda a interface.
**Motivo:** a apuração real depende do regime tributário; o sistema não é fiscal.

## DT-09 — Reconhecimento da venda na data do contrato
**Decisão:** venda reconhecida (faturamento, CVV, comissão provisionada) quando o status passa a Vendido; entrega é evento operacional separado.
**Consequências:** "vendidos" e "entregues" são indicadores distintos; vendido não entregue não conta como estoque.

## DT-11 — Layout obrigatório: Glassy Dashboard em estrutura shadcn
**Contexto:** o usuário forneceu o componente de referência `glassy-dashboard.tsx` (21st.dev) como layout e design a seguir. Ele pressupõe estrutura shadcn, Tailwind CSS e TypeScript, e depende de `gsap`, `@gsap/react`, `lucide-react` e `@fontsource-variable/manrope`.
**Decisão:** projeto Vite + React + TypeScript inicializado com Tailwind e o CLI do shadcn (`components.json`, alias `@/` → `src/`). Componentes de interface ficam em `src/components/ui/` — padrão do shadcn: o CLI instala nessa pasta e os imports `@/components/ui/...` dependem dela. O arquivo de referência é copiado **sem alterações de design** para `src/components/ui/glassy-dashboard.tsx` e exibido numa rota interna `/referencia` para comparação visual. As telas reais usam primitivos extraídos dele (moldura, painel, métrica, dock, barra superior, gráficos, tabela, selo, diálogo) com os mesmos tokens `--gd-*`.
**Correção na cópia:** a função `saveCsv` da referência tem a string `"\r\n"` quebrada em duas linhas (erro de colagem que impede a compilação); ela é corrigida para `"\r\n"`, sem outra mudança.
**Consequências:** a direção visual da versão 1.0 do plano (§10) foi substituída; o tema escuro passa da Fase 4 para a Fase 0.

## DT-12 — Gráficos em SVG próprio no estilo da referência
**Contexto:** a referência desenha gráficos em SVG sob medida (barras empilhadas, linha com área, rosca, trilhas). ECharts teria aparência e interação diferentes do layout obrigatório.
**Decisão:** gráficos são componentes SVG próprios em `src/components/charts/`, derivados dos da referência e generalizados (eixos em R$, quantidade de pontos variável, drill-down por clique e teclado). ECharts não é usado.
**Consequências:** menos dependências; mais código próprio de gráfico, coberto por testes de componente e pela auditoria visual.

## DT-10 — Cancelamento em período posterior não reescreve o passado
**Decisão:** cancelamento no mesmo mês invalida a venda; em mês posterior, gera no mês do cancelamento a reversão integral do resultado da venda (receita, tributos, CVV, comissão, taxas) e −1 unidade. "Venda válida em P" considera canceladaEm > fim de P como válida naquele período.
**Motivo:** meses já analisados permanecem estáveis e rastreáveis.

## DT-13 — Estrutura enxuta do domínio e persistência sem repositório
**Contexto:** CLAUDE.md e §4.3 previam diretórios `commands/`, `status/`, `entities/`, `rules/`, `data/repositories/` e `app/routing`. Na Fase 0 o domínio coube em arquivos únicos (achado F0-A05).
**Decisão:** manter `src/domain/{types,dates,status,permissions,commands}.ts` e `src/domain/metrics/*.ts`; seed em `src/data/seed.ts`; persistência encapsulada em `src/app/store.ts` (que cumpre o papel do "repositório" de DT-02); rotas em `src/App.tsx`. Um arquivo vira diretório ao passar de ~800 linhas ou ter submódulos independentes (previsto para `commands.ts` na Fase 1). Interface de repositório só se surgir outra forma de armazenamento.
**Consequências:** menos indireção; CLAUDE.md atualizado.

## DT-14 — Paleta adaptada à foto do salão (grafite + cobre)
**Contexto:** o usuário autorizou em 01/12/2026 buscar os criativos e "adaptar as cores corretas para que fique bonito". A foto escolhida (salão de revenda, tons neutros com um carro laranja) não combina com o sépia quente da referência. A auditoria visual (F0-V02) apontou a divergência sem decisão registrada.
**Decisão:** manter toda a estrutura, os nomes de token `--gd-*`, os efeitos de vidro e a tipografia da referência, trocando só a paleta: tinta grafite (`#1b1e23`), vidro neutro frio, destaque **cobre** (`--gd-copper #b85a17`) em marca, orbe, foco e KPI principal (grafite com brilho cobre). Semântica preservada: teal = positivo, coral (`#b3261e`, mais vermelho para não confundir com o cobre) = atenção/crítico, ocre = aviso, ink = neutro. Filtro do fundo sem sépia.
**Consequências:** §10.1 do planejamento atualizado; o auditor visual compara estrutura e acabamento com a referência, e a paleta com esta decisão.
