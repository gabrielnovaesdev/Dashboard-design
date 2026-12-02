# RevendaOS — convenções do projeto

Projeto de **estudo**: sistema de gestão e BI para revendedora de veículos. **Sem banco de dados e sem dados reais** — toda a base é fictícia, gerada por seed determinístico e mantida no navegador.

## Fontes da verdade
- Produto, fórmulas, regras e fases: `docs/planejamento.md`
- Decisões técnicas: `docs/decisoes-tecnicas.md`
- Problemas e auditorias: `docs/registro-auditoria.md` (a partir da Fase 0)

Em caso de conflito entre código e documento, pare e reporte ao orquestrador; não "resolva" silenciosamente.

## Regras inegociáveis
1. Fórmulas de indicadores existem **somente** em `src/domain/metrics/`, como funções puras testadas. UI não calcula KPI.
2. Valores monetários em **centavos inteiros**. Formatação só na UI (pt-BR, R$).
3. Toda alteração de estado passa por um **comando** em `src/domain/commands.ts` que valida permissão, valida regra de negócio e registra auditoria.
4. Nada financeiro ou histórico é excluído: use cancelamento/estorno com referência ao original.
5. Transições de status só pela máquina de status em `src/domain/status.ts`.
6. Dados de demonstração só pelo seed (`src/data/seed.ts`); nunca números fixos em componentes.
7. Estimativas são rotuladas como estimativas. Nunca chamar resultado gerencial de "lucro líquido".
8. Nenhum segredo, token ou dado pessoal real no código.

## Organização
```
src/domain/   types · dates · status · permissions · commands (.ts) · metrics/ (core, finance, operations)
src/data/     seed.ts
src/app/      store · selectors   (rotas em src/App.tsx — DT-13)
src/components/ui/      primitivos shadcn + glassy (glassy-dashboard.tsx = referência, não editar)
src/components/charts/  gráficos SVG no estilo da referência
src/components/layout/  moldura, barra superior, dock
src/pages/    um diretório por módulo
tests/        integration · property · e2e · visual
```

## Layout obrigatório
O design segue o componente fornecido pelo usuário, `src/components/ui/glassy-dashboard.tsx` (rota `/referencia`). Use os tokens `--gd-*` e os primitivos derivados dele, com a paleta grafite + cobre de DT-14. Não introduza outra identidade visual, outra paleta ou biblioteca de gráficos.

## Nomenclatura
- Código (identificadores) em inglês; textos de interface e documentação em português do Brasil.
- Componentes em PascalCase; funções e variáveis em camelCase; arquivos de componente `NomeComponente.tsx`.
- Termos de domínio fixos: `acquisitionCost`, `totalVehicleCost` (CTV), `grossRevenue` (RB), `netRevenue` (RL), `grossProfit` (LB), `contributionMargin` (MC), `estimatedManagementResult` (RLGE).

## Qualidade
- Antes de declarar algo pronto: `npm run lint`, `npm run typecheck`, `npm test` (e E2E quando houver tela).
- Quem desenvolve não aprova a própria entrega. Auditores não editam código de produção.
- Teste não executado = "não verificado". Nunca relatar como aprovado.
- Gravidade: Crítico / Alto / Médio / Baixo. Crítico e Alto bloqueiam a entrega.
