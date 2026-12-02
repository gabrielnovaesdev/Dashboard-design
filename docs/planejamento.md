# Planejamento — Sistema de Gestão e BI para Revendedora de Veículos

> **Nome provisório do produto:** RevendaOS
> **Versão do documento:** 1.0 — 01/12/2026
> **Situação:** aguardando aprovação. Nenhuma linha da aplicação foi programada.
> **Natureza do projeto:** estudo e teste. **Não haverá banco de dados nem dados reais.** Toda a informação exibida virá de uma base de demonstração fictícia, gerada de forma determinística e mantida em memória no navegador (ver §7 e DT-02 em [decisoes-tecnicas.md](decisoes-tecnicas.md)).

---

## Sumário

1. [Resumo executivo e visão do produto](#1-resumo-executivo-e-visão-do-produto)
2. [Benchmarking e referências](#2-benchmarking-e-referências)
3. [Funcionalidades recomendadas](#3-funcionalidades-recomendadas)
4. [Mapa de navegação e arquitetura dos módulos](#4-mapa-de-navegação-e-arquitetura-dos-módulos)
5. [Descrição detalhada dos módulos](#5-descrição-detalhada-dos-módulos)
6. [Indicadores, fórmulas e regras de cálculo](#6-indicadores-fórmulas-e-regras-de-cálculo)
7. [Modelo de dados do domínio (sem banco de dados)](#7-modelo-de-dados-do-domínio-sem-banco-de-dados)
8. [Regras de negócio](#8-regras-de-negócio)
9. [Perfis de acesso e permissões](#9-perfis-de-acesso-e-permissões)
10. [Experiência visual e interface](#10-experiência-visual-e-interface)
11. [Dados fictícios e cenários de utilização](#11-dados-fictícios-e-cenários-de-utilização)
12. [Plano de implementação por fases](#12-plano-de-implementação-por-fases)
13. [Equipe de agentes, orquestração e qualidade](#13-equipe-de-agentes-orquestração-e-qualidade)
14. [Requisitos funcionais e não funcionais](#14-requisitos-funcionais-e-não-funcionais)

---

## 1. Resumo executivo e visão do produto

**Problema.** Revendas de seminovos costumam controlar estoque, despesas de preparação, comissões e recebimentos em planilhas separadas. O dono sabe quanto vendeu, mas raramente sabe com segurança **quanto cada carro realmente deu de lucro**, **quanto capital está parado** e **onde a operação está perdendo margem** (carro parado, desconto excessivo, preparação cara, recebível atrasado).

**Visão.** Uma central única que acompanha o veículo do momento em que é avaliado para compra até a entrega ao comprador e o fechamento do resultado, com todos os números rastreáveis até o lançamento de origem.

**Princípios que guiam todas as decisões:**

| Princípio | Consequência prática |
|---|---|
| O veículo é a unidade de resultado | Toda despesa direta é vinculada a um veículo; cada veículo tem seu demonstrativo. |
| Um número, uma definição | Cada indicador tem fórmula única, documentada em §6 e implementada em um único lugar do código. |
| Competência ≠ caixa | Venda reconhecida, valor recebido e saldo a receber são três coisas diferentes e aparecem separadas. |
| Nada se apaga | Cancelamentos e estornos geram registros novos; o histórico fica preservado. |
| Todo número abre | Clicar em um indicador mostra a lista de registros que o compõem. |
| Tempo custa dinheiro | Idade do estoque é tratada como risco financeiro, não só como dado operacional. |

**Público.** Proprietário/gestor (decisão), financeiro (caixa e resultado), vendedores (carteira e metas), equipe de preparação (tarefas).

**Escopo desta versão.** Aplicação web demonstrativa, sem servidor e sem banco de dados, com base fictícia coerente. A arquitetura isola a camada de dados atrás de interfaces de repositório para que, se um dia houver backend, ele possa ser plugado sem reescrever telas nem regras.

---

## 2. Benchmarking e referências

### 2.1. Método

Pesquisa em material público (sites dos fornecedores, fichas em diretórios de software como Capterra/Software Advice/GetApp, publicações setoriais). Informações não confirmadas publicamente estão marcadas como **"não verificado"**. Números de desempenho divulgados por fornecedores são tratados como alegações de marketing, não como fatos.

### 2.2. Referências analisadas

| # | Referência | Tipo | O que foi confirmado publicamente | Fonte |
|---|---|---|---|---|
| R1 | **vAuto Provision** (Cox Automotive) | Gestão de estoque de seminovos | Precificação e avaliação com dados de mercado em tempo real; ranking de preço frente a veículos similares; estimativa de *market days supply*; metas de valor de estoque, idade, giro e lucro bruto; classificação do estoque por faixas de idade (0–15, 15–30 dias…). | [vauto.com/products/provision](https://vauto.com/products/provision), [Wards Auto](https://www.wardsauto.com/news/archive-wards-data-driven-inventory-management-system-debuts/779480/) |
| R2 | **DealerCenter** | DMS para revendas independentes | Estoque, CRM com gestão de leads e comunicação, contabilidade com contas a pagar/receber e relatórios, painéis configuráveis, integração com QuickBooks. | [Capterra](https://capterra.com/p/71935/DealerCenter/), [SelectHub](https://www.selecthub.com/p/dealer-management-systems/dealercenter/) |
| R3 | **Frazer** | DMS para revendas de usados | Cadastro de veículos e custos, registro de fornecedores, reparos e custos de recondicionamento, relatórios de estoque, base de clientes, acompanhamento de vendas. | [Capterra](https://www.capterra.com/p/34553/Frazer-Auto-Dealer-Software/), [SelectHub](https://www.selecthub.com/p/dealer-management-systems/frazer/) |
| R4 | **Rapid Recon** | Fluxo de preparação (recondicionamento) | Fluxo em tempo real por etapa, rastreamento de localização do veículo, foco no indicador *time-to-line* (tempo até o veículo ficar pronto para venda); referência setorial de 3–5 dias. | [rapidrecon.com](https://rapidrecon.com/reconditioning-software/), [CBT News](https://www.cbtnews.com/new-to-recon-software-make-the-most-of-it/) |
| R5 | **VinSolutions Connect CRM** | CRM automotivo | Gestão de leads, tratamento de duplicados, relatórios e painéis configuráveis, integração com a mesa de negociação (*desking*). | [vinsolutions.com/connect-crm](https://www.vinsolutions.com/connect-crm), [Capterra](https://www.capterra.com/p/83633/Complete-Dealership/) |
| R6 | **TOTVS Varejo DMS** | DMS brasileiro para concessionárias | Plataforma DMS para concessionárias; ficha de terceiros cita controle de compra e venda, análise de custos e margens, estoque e oportunidades. Recursos específicos de seminovos: **não verificado**. | [totvs.com/varejo/dms](https://www.totvs.com/varejo/dms/), [B2B Stack](https://www.b2bstack.com.br/product/totvs-varejo-dms) |
| R7 | **Revenda Mais** | Sistema brasileiro para lojas de veículos | Estoque, emissor de NF-e, integrador web (anúncios), CRM e financeiro, 100% online. Detalhamento de cada módulo: **não verificado**. | [App Store](https://apps.apple.com/ee/app/revenda-mais/id1658629770) |
| R8 | **NADA / Cox Automotive (KPIs)** | Referência de indicadores | Meta de ~30 dias de *days supply* para seminovos e giro anual de referência 12; lucro bruto se deteriora com o tempo em estoque; KPIs de seminovos. | [NADA](https://www.nada.org/media/4695), [Cox Auto — Used car KPIs](https://www.coxautoinc.com/insights/used-car-kpis/) |

> Também foi observado em anúncio público de um sistema nacional (CARSALES) o cadastro individual de despesas por veículo — prática comum nas soluções brasileiras ([ohub](https://www.ohub.com.br/anuncio/sistema-para-revenda-de-veiculos-10699)). Autocerto foi pesquisado, mas o material público não detalha recursos financeiros; por isso não entrou na comparação.

### 2.3. Comparação por critério

Legenda: ● confirmado publicamente · ◐ parcial/genérico · ○ não é o foco · ? não verificado

| Critério | R1 vAuto | R2 DealerCenter | R3 Frazer | R4 Rapid Recon | R5 VinSolutions | R6 TOTVS | R7 Revenda Mais |
|---|---|---|---|---|---|---|---|
| Estoque e ciclo do veículo | ● | ● | ● | ◐ | ○ | ◐ | ● |
| Custo por veículo / recondicionamento | ? | ? | ● | ◐ | ○ | ◐ | ? |
| Precificação baseada em mercado | ● | ? | ? | ○ | ○ | ? | ? |
| Fluxo de preparação com prazos | ◐ | ? | ◐ | ● | ○ | ? | ? |
| CRM / funil | ○ | ● | ◐ | ○ | ● | ◐ | ● |
| Financeiro (pagar/receber) | ○ | ● | ◐ | ○ | ○ | ? | ● |
| Relatórios / painéis | ● | ● | ◐ | ? | ● | ? | ? |

Usabilidade não foi comparada: não há material público confiável e comparável sobre isso.

### 2.4. Conclusões do benchmarking

1. **O mercado separa em produtos o que uma revenda pequena precisa junto.** Estoque inteligente (vAuto), preparação (Rapid Recon), CRM (VinSolutions) e contabilidade (DealerCenter/Frazer) são vendidos separadamente. O diferencial deste projeto é integrá-los em torno do veículo.
2. **Idade do estoque é o indicador central de seminovos.** vAuto e NADA tratam tempo em estoque como fator de perda de margem. → Incorporamos *faixas de idade* (0–30, 31–60, 61–90, >90 dias), *dias de estoque (days supply)* e *custo de carregamento* estimado.
3. **Tempo de preparação é um gargalo mensurável.** Rapid Recon gira em torno de *time-to-line*. → Incorporamos o indicador **TTL (dias entre aquisição e liberação para venda)** com meta configurável (padrão 5 dias).
4. **Custo de recondicionamento por veículo** (Frazer, CARSALES) é básico e obrigatório.
5. **Comparação com o mercado depende de dados externos.** Não inventaremos integração com tabela FIPE ou portais: o "valor estimado de mercado" será um campo informado manualmente (fictício na demo). Ver DT-05.

### 2.5. Melhorias incorporadas a partir do benchmarking

| Melhoria | Origem | Módulo | Prioridade |
|---|---|---|---|
| Faixas de idade do estoque com cores e alertas | R1, R8 | Estoque, Dashboard | Essencial |
| Dias de estoque (*days supply*) e giro | R1, R8 | Estoque, BI | Essencial |
| TTL — tempo até liberação para venda | R4 | Preparação | Essencial |
| Custo de carregamento estimado (capital parado × taxa) | R1, R8 | Estoque, Financeiro | Importante |
| Preço anunciado × preço efetivo × valor de mercado | R1 | Estoque, Vendas | Essencial |
| Detecção de leads duplicados (mesmo telefone/e-mail) | R5 | CRM | Importante |
| Metas de estoque (valor máximo investido, idade média alvo) | R1 | Configurações, Dashboard | Importante |

---

## 3. Funcionalidades recomendadas

### 3.1. Funcionalidades adicionais (análise proativa)

Classificação: **E** essencial (Fases 1–2) · **I** importante (Fase 3) · **F** futura (Fase 4 ou posterior).

| Funcionalidade | Benefício | Módulo | Prior. |
|---|---|---|---|
| Gestão de reservas com validade e sinal | Evita carro "preso" sem compromisso; impede venda dupla | Estoque / Vendas | E |
| Controle de descontos (anunciado − efetivo) e alçada mínima | Mede margem perdida na negociação; venda abaixo do mínimo exige aprovação do gestor | Vendas | E |
| Histórico completo da negociação (propostas e contrapropostas) | Rastreia como o preço chegou ao valor final | CRM / Vendas | E |
| Veículo recebido na troca como entrada de pagamento | Situação muito comum; liga venda a uma nova aquisição | Vendas / Compras | E |
| Análise de veículos parados (faixas de idade, custo de carregamento) | Ação antes que a margem evapore | Estoque | E |
| TTL e pendências de preparação atrasadas | Carro parado na oficina não vende | Preparação | E |
| Gestão de test-drives (agendamento, veículo, CNH conferida) | Indicador de conversão intermediária; controle do veículo fora da loja | CRM | I |
| Previsão de lucro do estoque atual | Mostra quanto o estoque pode render se vendido a preço anunciado e a preço mínimo | Estoque / BI | I |
| Sazonalidade de vendas (mês a mês, ano contra ano) | Planejamento de compras e metas | Relatórios | I |
| Despesas fora do padrão (> média + 2 desvios por categoria) | Detecta preparação cara ou erro de lançamento | Financeiro | I |
| Simulador de cenários (preço, desconto, giro, comissão) | Avalia impacto antes de decidir | BI | I |
| Motivos de perda padronizados | Permite análise; texto livre não é analisável | CRM | E |
| Garantia e pós-venda (chamados, custo, prazo) | Custo de garantia reduz o resultado real do veículo | Pós-venda | F |
| Contato pós-venda programado (7/30/90 dias) | Fidelização e indicação | CRM | F |
| Regras de comissão versionadas | Recalcular o passado com a regra vigente na época | Comissões | E |
| Fechamento mensal (bloqueio de período) | Impede alteração silenciosa de meses já apurados | Financeiro | I |
| Pesquisa global (placa, cliente, vendedor) | Acesso rápido | Global | E |
| Exportação PDF/Excel | Compartilhar e arquivar relatórios | Relatórios | F |

### 3.2. Fora do escopo (declarado)

- Emissão de NF-e, integração com DETRAN, portais de anúncio, bancos/financeiras, WhatsApp ou Instagram. As origens dos leads são cadastradas manualmente.
- Contabilidade fiscal oficial. Os resultados são **gerenciais e estimados**.
- Banco de dados, servidor, autenticação real e dados reais (decisão do usuário para este estudo).
- **Consignação.** Todo veículo cadastrado é de propriedade da loja. Cadastrar consignado como compra distorceria valor investido, CVV e giro; se for incluída no futuro, terá status e tratamento financeiro próprios (receita = comissão; conta a pagar ao consignante).

---

## 4. Mapa de navegação e arquitetura dos módulos

### 4.1. Navegação

```text
Barra superior: [Período global ▾] [Comparar com ▾] [Pesquisa global Ctrl+K] [Alertas 🔔] [Perfil ▾]

Sidebar
├── Visão geral ............ Dashboard executivo
├── Estoque
│   ├── Veículos ........... tabela + ficha do veículo
│   ├── Movimentações
│   └── Análise de estoque . idade, giro, faixas, previsão de lucro
├── Compras ................ avaliações, propostas, aprovações, fornecedores
├── Preparação ............. quadro de tarefas, pendências, TTL, checklists
├── Vendas ................. negociações, reservas, vendas, entregas, cancelamentos
├── CRM
│   ├── Funil
│   ├── Clientes ........... ficha do cliente
│   └── Leads
├── Equipe ................. ranking, ficha do vendedor, metas, comissões
├── Financeiro
│   ├── Resultado (DRE gerencial)
│   ├── Rentabilidade ...... por veículo, marca, modelo, vendedor
│   ├── Fluxo de caixa ..... realizado e projetado
│   ├── Contas a pagar / a receber
│   └── Despesas
├── Relatórios ............. central de relatórios
└── Configurações .......... parâmetros, regras de comissão, metas, usuários, auditoria
```

### 4.2. Relações entre módulos (fluxo do veículo)

```text
 Compras ──aprova──▶ Veículo (Aguardando doc.) ──▶ Preparação ──libera──▶ Disponível
    ▲                         │                         │                    │
    │ troca                   │ despesas diretas        │ custos realizados  │ reserva / venda
    │                         ▼                         ▼                    ▼
 Vendas ◀── negociação ── CRM (lead → oportunidade)        Financeiro ◀── Venda ──▶ Comissão
    │                                                    (receber/pagar)         │
    └──▶ Entrega ──▶ Pós-venda / Garantia                       ▲                 ▼
                                                                └──── Equipe (ranking/metas)
```

### 4.3. Arquitetura técnica (sem servidor)

```text
┌──────────── UI (React) ────────────┐
│ páginas · componentes · gráficos   │   só lê "seletores" e chama "comandos"
└───────────────┬────────────────────┘
┌───────────────▼────────────────────┐
│ Aplicação: comandos + seletores    │   ex.: registrarVenda(), cancelarVenda(),
│ (casos de uso, permissões, audit.) │        kpis.lucroBruto(filtros)
└───────────────┬────────────────────┘
┌───────────────▼────────────────────┐
│ Domínio (TypeScript puro)          │   entidades, máquina de status, fórmulas,
│ sem dependência de React           │   regras de comissão — 100% testável
└───────────────┬────────────────────┘
┌───────────────▼────────────────────┐
│ Repositórios (interface)           │   implementação atual: memória + localStorage
│                                    │   gerada por seed determinístico
└────────────────────────────────────┘
```

Regras arquiteturais:

- **Toda fórmula vive em `src/domain/metrics/`**. Telas nunca calculam KPI por conta própria (evita números divergentes entre módulos).
- **Toda alteração de estado passa por um comando** que valida permissão, valida regra de negócio, grava a alteração e grava a entrada de auditoria — atomicamente na store.
- **Valores monetários em centavos (inteiros)** para evitar erro de ponto flutuante; formatação só na camada de UI.
- **Datas** em ISO 8601, fuso America/Sao_Paulo, "hoje" da demonstração fixado em **30/11/2026** (configurável) para que a base seja reprodutível.

**Pilha** (justificativas em [decisoes-tecnicas.md](decisoes-tecnicas.md)): React + TypeScript + Vite · estrutura shadcn (`src/components/ui`) · Tailwind CSS · tokens `--gd-*` do layout de referência · gráficos SVG próprios · GSAP + @gsap/react · lucide-react · Manrope · React Router · TanStack Table + TanStack Virtual · Zustand · Zod · date-fns · Vitest + Testing Library · Playwright + axe-core.

---

## 5. Descrição detalhada dos módulos

### 5.1. Dashboard executivo

**Finalidade:** em 10 segundos o gestor sabe se o mês está bom, onde está o dinheiro e o que exige ação.

**Organização da tela (de cima para baixo, por prioridade):**

1. **Faixa de resultado (6 KPIs principais):** Faturamento bruto · Lucro bruto · Margem bruta % · Resultado líquido gerencial estimado · Veículos vendidos · Meta atingida %. Cada card mostra valor, variação vs período de comparação e minigráfico de 6 meses.
2. **Faixa de estoque e caixa (6 KPIs):** Veículos em estoque · Valor investido · Valor potencial de venda · Idade média · Contas a receber (com destaque de vencidas) · Saldo de caixa.
3. **Alertas gerenciais** (lista priorizada, máx. 7 visíveis, cada alerta com ação "ver veículos/contas").
4. **Gráficos:** evolução de faturamento e lucro bruto (barras + linha, 13 meses) · receitas × despesas · distribuição do estoque por situação · ranking de vendedores (top 5, por lucro bruto) · composição de despesas · evolução do estoque e capital investido.
5. **Indicadores operacionais secundários (linha compacta):** aguardando preparação · reservados · vendidos não entregues · negociações abertas · comissões provisionadas · ticket médio · despesas totais.

Evitamos repetir 19 cards do mesmo tamanho: indicadores secundários ficam em formato compacto (decisão de UX contra "cards repetitivos").

**Alertas (regras padrão, parâmetros configuráveis):**

| Alerta | Regra | Severidade |
|---|---|---|
| Veículo parado | Disponível há > 60 dias (atenção) / > 90 dias (crítico) | Média / Alta |
| Margem abaixo do esperado | Margem bruta projetada a preço anunciado < 6% | Média |
| Venda abaixo do mínimo | Preço efetivo < valor mínimo de negociação | Alta |
| Estoque com custo elevado | Valor investido > teto configurado (padrão R$ 4,2 mi) | Média |
| Meta distante | Projeção linear do mês < 80% da meta coletiva após o dia 10 | Média |
| Despesa acima do padrão | Lançamento > média da categoria + 2 desvios padrão (últimos 6 meses) | Baixa |
| Recebível vencido | Parcela vencida e não recebida | Alta se > 15 dias |
| Preparação/documentação atrasada | Tarefa com prazo vencido; TTL > meta | Média |
| Reserva expirada | Reserva ativa com validade vencida | Média |

### 5.2. Estoque

**Tabela de estoque:** colunas configuráveis (foto, placa, marca/modelo/versão, ano, km, situação, dias em estoque com faixa colorida, custo total, preço anunciado, margem projetada, localização, vendedor da compra). Busca, ordenação, filtros, paginação de 25/50/100 linhas, seleção de colunas, exportação (Fase 4). Em telas pequenas, vira lista de cartões.

**Ficha do veículo (abas):** Resumo · Custos e rentabilidade (demonstrativo §6.3) · Movimentações (linha do tempo) · Preparação (tarefas) · Documentos · Negociações e reservas · Auditoria.

**Movimentações e seus efeitos:**

| Movimentação | Status resultante | Afeta disponibilidade | Afeta valor do estoque |
|---|---|---|---|
| Compra (aprovação da aquisição) | Aguardando documentação | Entra no estoque (não disponível) | + custo de aquisição |
| Recebimento por troca | Aguardando documentação | Entra (não disponível) | + valor de avaliação acordado |
| Entrada física | (mantém) | Não | Não |
| Envio p/ manutenção | Em manutenção | Sai de disponível, se estava | Não (custos entram via despesa) |
| Envio p/ preparação estética | Em preparação | Sai de disponível, se estava | Não |
| Lançamento de despesa direta | (mantém) | Não | + valor da despesa (capitalizada) |
| Liberação para venda | Disponível | Passa a disponível | Não |
| Transferência de localização | (mantém) | Não | Não |
| Saída temporária (test-drive, vistoria, despachante, oficina externa) | (mantém); localização "fora da loja" | Veículo exibe etiqueta "fora da loja" | Não |
| Retorno de saída temporária | (mantém) | — | Não |
| Compra desfeita (problema documental após aprovação) | Compra desfeita (terminal) | Sai do estoque | − custo de aquisição (estorno); despesas já incorridas viram perda do período |
| Reserva | Reservado | Sai de disponível | Não |
| Cancelamento de reserva | Disponível | Volta a disponível | Não |
| Venda | Vendido | Sai do estoque | − custo total (vai para CMV) |
| Entrega ao comprador | Entregue | — | — |
| Cancelamento de venda (antes da entrega) | Disponível ou Em preparação | Volta ao estoque | + custo total (estorno do CMV) |
| Devolução (após entrega) | Devolvido → Em preparação | Volta ao estoque após reavaliação | + custo total + custos de devolução |

Toda movimentação registra: data/hora, responsável, tipo, origem, destino (quando houver), observação e vínculo ao registro que a causou (venda, reserva, tarefa). A saída temporária registra também cliente e CNH conferida (no test-drive), km e hora de saída e de retorno; multa com data e hora dentro dessa janela é atribuída ao responsável pela saída.

**Máquina de status do veículo:**

```text
Em negociação de compra ──aprovar──▶ Aguardando documentação ──▶ Em preparação ◀──▶ Em manutenção
        │                                                              │
        └──desistir──▶ Compra não concluída (terminal)                 ▼ liberar
   (Aguardando doc. / Em preparação / Em manutenção ──problema documental──▶ Compra desfeita, terminal)
                                                                   Disponível ◀──────────────┐
                                     ┌──cancelar reserva/expirar────┤  │                     │
                                     ▼                              │  ▼ reservar            │ cancelar venda
                                 Disponível ◀───────────────────  Reservado ──vender──▶ Vendido
                                                                                         │ entregar
                                                                                         ▼
                                                                                      Entregue ──devolução──▶ Devolvido ──▶ Em preparação
```

Transições válidas (qualquer outra é bloqueada com mensagem explicativa):

| De → Para | Condição |
|---|---|
| Em negociação de compra → Aguardando documentação | Compra aprovada por gestor/administrador |
| Em negociação de compra → Compra não concluída | Motivo obrigatório |
| Aguardando documentação → Em preparação / Em manutenção | — |
| Aguardando documentação / Em preparação / Em manutenção → Compra desfeita (terminal) | Motivo obrigatório (restrição judicial, gravame não informado, chassi remarcado, sinistro…) e aprovação do gestor; gera conta a receber do fornecedor |
| Em preparação / Em manutenção → Reservado ou Vendido | Aprovação do gestor; as tarefas obrigatórias continuam bloqueando a entrega |
| Em preparação ↔ Em manutenção | — |
| Em preparação / Em manutenção → Disponível | Checklist de liberação completo, preço anunciado e mínimo definidos, documentação regular |
| Disponível → Em preparação / Em manutenção | Motivo obrigatório |
| Disponível → Reservado | Cliente vinculado, validade da reserva |
| Reservado → Disponível | Cancelamento ou expiração |
| Disponível / Reservado → Vendido | Venda registrada (se reservado, somente pelo cliente da reserva ou com cancelamento explícito da reserva) |
| Vendido → Entregue | Checklist físico de entrega completo **e** (a) saldo recebido, ou financiamento com liberação confirmada, ou parcelamento na loja aprovado pelo gestor; **e** (b) ATPV-e assinado e comunicação de venda registrada. Até lá, a venda mostra a pendência ("aguardando pagamento", "aguardando financiamento" ou "aguardando documentação") e entra no indicador **Vendidos não entregues** (com dias desde a venda) |
| Vendido → Disponível / Em preparação | Cancelamento de venda com motivo |
| Entregue → Devolvido | Devolução com motivo, dentro do prazo da política (parâmetro) e com aprovação do gestor |
| Devolvido → Aguardando documentação | Quando a transferência para o comprador já ocorreu |
| Devolvido → Em preparação | Reavaliação registrada |

**Indicadores do módulo:** quantidade, valor investido, valor potencial, idade média, tempo médio de permanência (dos vendidos), top 10 mais parados, top 10 maior lucro projetado, margem reduzida, giro, entradas × saídas, distribuição por marca/modelo, faixa de preço (até 50 mil, 50–80, 80–120, 120–180, > 180 mil), categoria e localização. Fórmulas em §6.

### 5.3. Compras e aquisições

- **Avaliação** (inclusive de veículo de troca): dados do veículo, estado, custo de preparação previsto, valor de mercado estimado (manual), preço-alvo de venda, **margem potencial** calculada, fotos, resultado do **laudo cautelar** (aprovado, aprovado com apontamento, reprovado) e **consulta de débitos, restrições e gravame** (valores e tipos) — tudo informado manualmente. Laudo reprovado bloqueia a aprovação, salvo decisão do administrador com motivo.
- **Proposta de aquisição** com origem: particular, troca, fornecedor/parceiro, leilão, repasse de concessionária.
- **Aprovação:** vendedor/comprador propõe; gestor aprova ou recusa. Compra acima de alçada (parâmetro) exige administrador.
- **Fornecedores:** cadastro e histórico (veículos comprados, custo médio, rentabilidade realizada dos veículos vindos daquele fornecedor).
- **Indicadores:** custo médio de compra, aquisições por origem, margem potencial média × margem realizada (por origem), TTL médio por origem, taxa de aprovação de propostas.

### 5.4. Preparação, manutenção e documentação

Quadro (kanban) por etapa: Inspeção de entrada → Mecânica → Funilaria/pintura → Estética/higienização → Documentação → Fotos → Liberação. Cada **tarefa** tem responsável, prazo, custo previsto, custo realizado, situação (pendente, em andamento, concluída, cancelada) e histórico. Custo realizado gera automaticamente uma **despesa direta** vinculada ao veículo (não há lançamento duplicado: a despesa nasce da tarefa).

Checklists padronizados: entrada (itens de vistoria), liberação para venda e entrega (documentos, manual, chave reserva, limpeza, assinatura do termo). Indicadores: TTL médio, tarefas atrasadas, variação custo previsto × realizado, custo médio de preparação por categoria de veículo.

### 5.5. Vendas

- **Negociação** ligada a cliente, veículo e vendedor; histórico de propostas.
- **Reserva** com validade (padrão 3 dias) e sinal opcional (sinal gera recebimento vinculado).
- **Venda:** preço efetivo, desconto calculado automaticamente, forma de pagamento (à vista, financiamento por terceiro, parcelado na loja, troca + saldo), veículo de troca (gera aquisição), vendedor principal e, se houver, vendedor de apoio com percentual de rateio.
- **Entrega** com checklist e data.
- **Cancelamento** e **devolução** com motivo, preservando o registro original (ver §8).

### 5.6. CRM — clientes e oportunidades

Cadastro de clientes (fictícios), origem do contato (Instagram, WhatsApp, site, indicação, portais, loja física — cadastradas manualmente), faixa de preço de interesse, veículos de interesse, responsável, último contato, histórico de interações e compras.

Funil: Novo lead → Primeiro contato → Atendimento realizado → Interesse identificado → Visita/test-drive agendado → Proposta enviada → Negociação → **Venda fechada** | **Perdida/cancelada** (motivo obrigatório, lista padronizada: preço, financiamento negado, comprou em outra loja, desistiu, veículo vendido a outro cliente, sem contato, outro).

Lead que avança para "Venda fechada" precisa estar ligado a uma venda registrada — o funil não fecha venda sozinho (evita divergência entre CRM e Vendas).

### 5.7. Equipe — vendedores, metas e comissões

Ficha do vendedor com os indicadores pedidos (vendas, faturamento, lucro bruto, margem média, ticket médio, comissões, negociações abertas, clientes atendidos, conversão). Ranking ordenável por todos esses critérios; destaques do mês e do ano (melhor em lucro, margem, crescimento). **Critério padrão do ranking: lucro bruto gerado**, não quantidade — atende ao requisito de avaliar vendas rentáveis.

Metas individuais e coletivas por mês (quantidade e lucro bruto). Simulador de comissões. Comissões com estados **provisionada → aprovada → paga → estornada**. Tratamentos em §8.

### 5.8. Financeiro

- **Resultado (DRE gerencial)** por competência, com detalhamento até o lançamento.
- **Rentabilidade** por veículo, marca, modelo, categoria, vendedor e período.
- **Fluxo de caixa** realizado (entradas e saídas efetivas) e projetado (parcelas a receber e contas a pagar por data de vencimento), saldo inicial configurado.
- **Contas a pagar e a receber** com situação: aberta, paga/recebida, parcial, vencida, cancelada.
- **Despesas** por categoria, fixas × variáveis, diretas × indiretas.

### 5.9. Relatórios

| Relatório | Prioridade | Filtros |
|---|---|---|
| Vendas por período / vendedor / marca e modelo | Fase 1 | período, vendedor, marca, modelo, categoria, forma de pagamento |
| Rentabilidade por veículo (mais e menos lucrativos) | Fase 1 | período, marca, modelo, categoria, origem da compra |
| Movimentação e giro de estoque | Fase 1 | período, situação, localização, categoria |
| Despesas por categoria | Fase 1 | período, categoria, direta/indireta, fixa/variável |
| Contas a pagar e a receber | Fase 1 | vencimento, situação |
| Rentabilidade por vendedor / metas | Fase 2 | período, vendedor |
| Motivos de perda | Fase 2 | período, vendedor, origem |
| Desempenho de compras | Fase 2 | período, origem, fornecedor |
| Fluxo de caixa | Fase 1 (tela) / Fase 3 (relatório) | período, realizado/projetado |

Exportação PDF e Excel na Fase 4.

---

## 6. Indicadores, fórmulas e regras de cálculo

### 6.1. Distinções fundamentais

| Conceito A | Conceito B | Diferença |
|---|---|---|
| **Faturamento** | **Recebimento** | Faturamento = valor das vendas reconhecidas no período (competência). Recebimento = dinheiro que entrou no caixa no período. Uma venda financiada pode ser faturada em março e recebida em abril. |
| **Receita** | **Lucro** | Receita é o que se vende; lucro é o que sobra após custos e despesas. |
| **Lucro bruto** | **Resultado líquido gerencial** | Lucro bruto desconta só tributos sobre a venda e o custo do veículo. Resultado líquido desconta também despesas de venda, custos financeiros e despesas indiretas rateadas. **Não é lucro líquido contábil.** |
| **Margem** | **Markup** | Margem = lucro ÷ preço de venda. Markup = (preço − custo) ÷ custo. Venda de 75.000 com CTV 67.700: margem do ganho bruto antes de tributos 9,73% (7.300 ÷ 75.000); margem bruta (após tributos) 8,40%; markup 10,78% (7.300 ÷ 67.700). O termo "margem bruta" é reservado a LB ÷ FB. |
| **Valor investido** | **Valor potencial** | Investido = custo total acumulado dos veículos em estoque. Potencial = soma dos preços anunciados. A diferença é lucro **projetado**, não realizado. |
| **Venda realizada** | **Veículo entregue** | Venda é reconhecida na assinatura do contrato (status Vendido). Entrega é evento operacional posterior. |
| **Comissão provisionada** | **Comissão paga** | Provisionada = obrigação reconhecida na venda. Paga = saída de caixa efetiva. |
| **Competência** | **Caixa** | DRE usa data do fato (venda, despesa incorrida). Fluxo de caixa usa data do pagamento/recebimento. |

### 6.2. Cascata de resultado (empresa — DRE gerencial)

```text
  Faturamento bruto (FB)            = Σ preço efetivo das vendas válidas + receitas adicionais
(−) Cancelamentos e devoluções       = Σ preço efetivo das vendas canceladas/devolvidas NO período
                                       (apenas quando a venda foi reconhecida em período anterior)
(−) Tributos sobre vendas estimados  = parâmetro gerencial (ver nota)
(=) Receita líquida (RL)
(−) Custo dos veículos vendidos (CVV) = Σ custo total dos veículos (aquisição + custos de preparação capitalizados)
(=) Lucro bruto (LB)
(−) Despesas variáveis de venda       = comissões + taxas financeiras da venda + garantia provisionada
(=) Margem de contribuição (MC)
(−) Despesas fixas operacionais       = aluguel, folha, energia, marketing, administrativas…
(=) Lucro operacional (LO)
(−/+) Resultado financeiro            = juros pagos/recebidos, custo de capital do estoque (se habilitado)
(−) IRPJ/CSLL estimados               = parâmetro gerencial
(=) Resultado líquido gerencial estimado (RLGE)
```

**Nota sobre tributos.** A apuração tributária real de revendas de usados depende do regime da empresa (no Brasil, por exemplo, a Lei 9.716/1998, art. 5º, permite tributar a diferença entre venda e aquisição). O sistema usará uma estimativa rotulada como tal: **tributo estimado por venda = alíquota × max(0, preço efetivo − custo de aquisição)**. Aqui, custo de aquisição não inclui as despesas de preparação e, para veículo de troca, é o valor de avaliação acordado. Receitas adicionais usam alíquota própria configurável. O tributo é estornado no cancelamento ou na devolução. Valor da demo: 10%. Não é orientação fiscal; em uso real deve ser validado por contador.

**Venda válida em um período P** = venda com dataVenda ∈ P **e** (situação = válida **ou** canceladaEm > fim de P). Todo indicador de vendas (FB, quantidade, ticket, LB médio, ranking, metas) usa essa definição, e por isso os meses passados não mudam quando uma venda é cancelada depois.

**Aditividade:** o FB isolado não é aditivo entre períodos (uma venda cancelada dentro de um período longo não entra no FB dele, mas entra no do mês da venda e sai como cancelamento no mês seguinte). Receita líquida, lucro bruto e demais linhas abaixo **são aditivas** — verificado em teste.

**Cancelamento no mesmo período:** a venda deixa de ser válida e não entra no FB (não aparece como dedução).

**Cancelamento ou devolução em período posterior:** o período original fica intacto. No período do cancelamento é lançada a **reversão integral** da venda: (−) receita bruta, (+) tributos estimados, (+) CVV (o veículo volta ao estoque pelo CTV original), (+) comissão estornada e (+) taxas financeiras estornadas. O efeito líquido no mês é o estorno do *resultado* da venda, não do seu preço. Em quantidade, o mês do cancelamento recebe −1 unidade, refletida também no ranking e nas metas desse mês.

**Ajuste de custo após a venda** (despesa de veículo já vendido lançada depois): entra no CVV do mês corrente na linha "Ajustes de custo de veículos vendidos" e, no demonstrativo do veículo, como linha separada e datada. A comissão não é recalculada depois do fechamento do mês da venda, salvo decisão do gestor (estorno + novo lançamento).

**Venda com troca:** (i) o FB reconhece o preço efetivo integral (dinheiro + financiamento + valor da troca); (ii) a parte da troca é quitada por compensação com a aquisição do veículo recebido, sem entrada ou saída de caixa e sem conta a pagar (o fluxo de caixa ignora o meio "troca"); (iii) o CA do veículo recebido é o valor de avaliação acordado; (iv) se o valor da troca passar do valor de mercado da avaliação, a diferença é registrada como **desconto concedido por sobreavaliação** e entra no desconto médio. Sem essa regra, a margem migraria de um carro para o outro e o desconto ficaria escondido.

**Sinal da reserva:** entra no caixa na data em que é recebido e é registrado como **adiantamento de cliente** (passivo), nunca como faturamento. Quando a reserva vira venda, o sinal abate o saldo (forma de pagamento "sinal"). Se a reserva expirar ou for cancelada, o sinal vira crédito do cliente ou é devolvido (saída de caixa), conforme RN-09.

### 6.3. Demonstrativo por veículo

Mesma cascata da empresa, aplicada a um veículo, para que a soma dos veículos feche com a DRE (exceto despesas fixas, que entram por rateio explícito).

Exemplo do documento de requisitos, com a regra da demo:

| Linha | Valor | Cálculo |
|---|---:|---|
| Custo de aquisição (CA) | 65.000,00 | |
| + Manutenção | 1.500,00 | despesa direta capitalizada |
| + Estética | 500,00 | despesa direta capitalizada |
| + Documentação (entrada) | 300,00 | despesa direta capitalizada |
| + Transporte | 400,00 | despesa direta capitalizada |
| **= Custo total do veículo (CTV)** | **67.700,00** | CA + despesas diretas de preparação |
| Receita bruta da venda (RB) | 75.000,00 | preço efetivo após desconto |
| (−) Tributos estimados | 1.000,00 | 10% × (75.000 − 65.000) |
| **= Receita líquida (RL)** | **74.000,00** | |
| **Lucro bruto comercial (LBC)** | **6.300,00** | RL − CTV |
| Margem bruta | 8,40% | LBC ÷ RB |
| (−) Comissão | 876,00 | 12% × ganho bruto antes de tributos (12% × 7.300) — regra RN-11 |
| (−) Taxas financeiras da venda | 0,00 | venda à vista; cartão ou financiamento teriam taxa |
| (−) Garantia provisionada | 0,00 | sem garantia contratada no exemplo |
| **= Resultado após despesas variáveis de venda (MC)** | **5.424,00** | margem de contribuição; 7,23% de RB |
| (−) Rateio de despesas indiretas | 1.850,00 | despesas fixas do mês ÷ veículos vendidos no mês (ex.: 46.250 ÷ 25) — **rateio explícito** |
| **= Resultado líquido gerencial estimado** | **3.574,00** | antes de IRPJ/CSLL; 4,77% de RB |

> O documento original sugeria comissão de R$ 1.000; aqui foi aplicada a regra da demo (RN-11) para que o exemplo sirva de caso de teste. As despesas variáveis ficam na mesma posição da DRE da empresa (§6.2), então a soma dos veículos fecha com a margem de contribuição.
>
> Mudança em relação à ordem sugerida no documento original: os tributos sobre a venda aparecem **antes** do lucro bruto, como em qualquer DRE. Assim, o "lucro bruto" do veículo e o da empresa têm a mesma definição. Para o gestor, a ficha também exibe o **ganho bruto antes de tributos** (RB − CTV = 7.300), claramente rotulado — é a base da comissão. O vendedor **não** vê esse número nem o CTV: vê preço anunciado, preço mínimo e a comissão estimada da proposta em R$, sem a base (§9).

**Rateio de indiretas:** critério padrão "igual por veículo vendido no mês"; alternativa configurável "proporcional à receita". O critério usado aparece na ficha. Rateio só existe em meses fechados ou como estimativa (rotulado) no mês corrente.

### 6.4. Tabela de indicadores

Frequência: **T** = tempo real (recalculado a cada alteração na store); **D** = diário; **M** = mensal (fechamento).

| Indicador | O que mede | Fórmula | Dados | Módulo | Freq. | Interpretação | Cuidados |
|---|---|---|---|---|---|---|---|
| Faturamento bruto | Volume de vendas reconhecidas | Σ preço efetivo das vendas válidas com data de venda no período + receitas adicionais | Vendas, Receitas | Financeiro | T | Tamanho da operação | Não é dinheiro em caixa |
| Receita líquida | Receita após deduções | FB − cancelamentos de períodos anteriores − tributos estimados | Vendas, parâmetros | Financeiro | T | Base para margens | Tributo é estimado |
| Lucro bruto | Ganho na compra e revenda | RL − CVV | Vendas, Veículos, Despesas diretas | Financeiro | T | Qualidade da compra e da negociação | Depende de despesas diretas lançadas corretamente |
| Margem bruta % | Rentabilidade bruta | LB ÷ FB | idem | Financeiro | T | Comparável entre períodos | Base é FB, sempre |
| Margem de contribuição | O que sobra p/ cobrir a estrutura | LB − despesas variáveis de venda | + Comissões, taxas | Financeiro | T | Se < despesas fixas, há prejuízo | Comissões provisionadas entram |
| Lucro operacional | Resultado da operação | MC − despesas fixas | + Despesas fixas | Financeiro | M | Saúde da operação | Mês corrente incompleto |
| Resultado líquido gerencial estimado | Resultado final estimado | LO ± resultado financeiro − IR/CSLL estimados | + parâmetros | Financeiro | M | Visão do dono | **Não é lucro contábil** |
| Ticket médio | Preço médio vendido | FB de veículos ÷ quantidade de vendas válidas | Vendas | Vendas | T | Posicionamento de preço | Não inclui receitas adicionais |
| Lucro bruto médio por veículo | Ganho por unidade | Σ (RL da venda − CTV) das vendas válidas ÷ vendas válidas (exclui receitas adicionais) | Vendas | Financeiro | T | Principal KPI de seminovos | Outliers distorcem; mostrar mediana junto |
| Veículos vendidos | Unidades | contagem de vendas válidas no período | Vendas | Vendas | T | Volume | Cancelada não conta; entregue ≠ vendido |
| Veículos entregues | Unidades entregues | contagem de entregas no período | Vendas | Vendas | T | Execução | Pode diferir de vendidos |
| Vendidos não entregues | Vendas presas antes da entrega | contagem de vendas válidas sem entrega na data de referência, com pendência e dias desde a venda | Vendas, Recebíveis, Documentos | Vendas | T | Onde a revenda perde controle (pagamento, financiamento, documentação) | Não conta como estoque |
| Veículos em estoque | Unidades na loja | contagem com status ∈ {Aguardando doc., Em preparação, Em manutenção, Disponível, Reservado} na data final | Veículos | Estoque | T | Tamanho do estoque | Vendido não entregue **não** conta |
| Disponíveis para venda | Oferta efetiva | status = Disponível | Veículos | Estoque | T | O que pode ser vendido hoje | — |
| Valor investido no estoque | Capital imobilizado | Σ CTV dos veículos em estoque | Veículos, Despesas diretas | Estoque | T | Risco e necessidade de capital | É custo, não valor de venda |
| Valor potencial de venda | Receita possível | Σ preço anunciado dos veículos em estoque | Veículos | Estoque | T | Teto de receita | Preço anunciado ≠ preço efetivo |
| Lucro potencial do estoque | Margem projetada | Σ (preço anunciado − CTV − tributo estimado) ; cenário pessimista usa preço mínimo | Veículos | Estoque | T | Previsão de lucro | Projeção, não realizado |
| Idade média do estoque | Envelhecimento | média de (data de referência − data de aquisição) dos veículos em estoque | Veículos | Estoque | T | > 45 dias pede ação | Média esconde extremos: mostrar faixas |
| Tempo médio de permanência | Velocidade de venda | média de (data da venda − data de aquisição) das vendas válidas do período | Vendas, Veículos | Estoque | T | Eficiência comercial | Só considera vendidos |
| Giro de estoque (anualizado) | Rotação do capital | (CVV dos últimos 12 meses) ÷ valor investido médio dos 12 meses | Vendas, snapshots mensais | Estoque | M | Referência de mercado ~12/ano | Requer 12 meses de histórico |
| Dias de estoque (days supply) | Cobertura | veículos em estoque ÷ (vendas válidas líquidas de cancelamentos dos últimos 30 dias ÷ 30) | Veículos, Vendas | Estoque | D | Meta configurável (demo: 45 dias; NADA cita ~30 para concessionárias) | Sensível a meses atípicos |
| Custo de carregamento estimado | Custo do capital parado | Σ CTV × taxa mensal ÷ 30 × dias em estoque | Veículos, parâmetro | Estoque | D | Quanto o carro parado custa | Taxa é parâmetro gerencial (demo 1,2% a.m.) |
| TTL (time-to-line) | Rapidez da preparação | média de (data de liberação − data de aquisição) | Movimentações | Preparação | T | Meta padrão 5 dias | Documentação pendente distorce |
| Desconto médio % | Concessão na negociação | Σ (preço anunciado na data da venda − preço efetivo) ÷ Σ preço anunciado | Vendas | Vendas | T | Disciplina de preço | Usar preço anunciado vigente na venda |
| Vendas abaixo do mínimo | Exceções de preço | contagem de vendas com preço efetivo < mínimo | Vendas | Vendas | T | Deve ser raro e aprovado | — |
| Taxa de conversão de leads | Eficiência comercial | leads com venda fechada ÷ leads encerrados (fechados + perdidos) no período, pela data de encerramento | Leads | CRM | T | Qualidade do atendimento | Leads abertos não entram no denominador |
| Tempo médio de fechamento | Ciclo de venda | média de (data da venda − data de criação do lead) | Leads, Vendas | CRM | T | Ciclo comercial | Só leads convertidos |
| Meta atingida % | Desempenho vs objetivo | realizado ÷ meta (quantidade ou lucro bruto, conforme tipo de meta) | Metas, Vendas | Equipe | T | > 100% = superou | Meta alterada guarda versão |
| Comissões provisionadas | Obrigação com vendedores | Σ comissões com estado provisionada/aprovada | Comissões | Equipe/Financeiro | T | Passivo | Estornos reduzem |
| Comissões pagas | Saída de caixa | Σ pagamentos de comissão no período | Pagamentos | Financeiro | T | Caixa | Diferente da provisão |
| Contas a receber | Direitos | Σ saldo em aberto de parcelas (inclui vencidas) | Recebíveis | Financeiro | T | Liquidez futura | — |
| Contas vencidas | Inadimplência | Σ saldo de parcelas com vencimento < data de referência | Recebíveis | Financeiro | T | Risco de crédito | Separar por faixa de atraso |
| Saldo de caixa | Disponibilidade | saldo inicial + Σ recebimentos − Σ pagamentos até a data | Pagamentos, Recebimentos | Financeiro | T | Liquidez | Saldo inicial é parâmetro da demo |
| Fluxo projetado | Caixa futuro | saldo atual + parcelas a receber − contas a pagar, por data de vencimento | idem | Financeiro | D | Antecipa falta de caixa | Supõe pagamento em dia |
| Custo médio de preparação | Eficiência de recondicionamento | Σ despesas diretas de preparação ÷ veículos liberados | Despesas, Movimentações | Preparação | T | Controle de oficina | Comparar por categoria |
| Despesa fora do padrão | Anomalia | lançamento > média + 2σ da categoria (6 meses) | Despesas | Financeiro | T | Investigar | Categorias com poucos dados geram ruído |

---

## 7. Modelo de dados do domínio (sem banco de dados)

Conforme orientação, **não haverá banco de dados**. O modelo abaixo descreve as **coleções em memória e os tipos TypeScript** que sustentam a aplicação. As "restrições" são garantidas pela camada de domínio e verificadas por testes de integridade automatizados.

### 7.1. Entidades

| Entidade | Atributos essenciais | Relacionamentos |
|---|---|---|
| Veiculo | id, marca, modelo, versao, anoFab, anoModelo, cor, km, cambio, combustivel, portas, categoria, placa (fictícia), chassi (fictício), status, localizacaoId, dataAquisicao, origemAquisicao, fornecedorId, compradorId, custoAquisicao, precoAnunciado, precoMinimo, valorMercadoEstimado, fotos, observacoes, versao (controle de concorrência) | 1 Aquisicao; N Movimentacao; N Despesa; N Tarefa; N Documento; 0..N Reserva; 0..N Venda (apenas 1 válida) |
| Movimentacao | id, veiculoId, tipo, dataHora, usuarioId, statusOrigem, statusDestino, localOrigem, localDestino, refTipo/refId, observacao | N:1 Veiculo |
| Aquisicao | id, veiculoId, origem, fornecedorId/clienteId, avaliacaoId, valor, aprovadoPor, dataAprovacao, vendaTrocaId? | 1:1 Veiculo; 0..1 Venda (troca) |
| Avaliacao | id, dadosVeiculo, custoPreparoPrevisto, valorMercado, precoAlvo, margemPotencial, avaliadorId, situacao | 0..1 Aquisicao |
| Fornecedor | id, nome, tipo (particular, loja, leilão, concessionária) | 1:N Aquisicao |
| Cliente | id, nome (fictício), contato (fictício), origem, faixaPreco, responsavelId, consentimentos (LGPD), dataCriacao | 1:N Lead, Venda |
| Lead | id, clienteId, vendedorId, origem, etapa, veiculosInteresse, motivoPerda, criadoEm, encerradoEm | N:1 Cliente; 0..1 Venda; N Interacao |
| Interacao | id, leadId, tipo (ligação, visita, test-drive, proposta), dataHora, usuarioId, descricao, valorProposto? | N:1 Lead |
| Reserva | id, veiculoId, clienteId, vendedorId, validade, sinalRecebimentoId?, situacao (ativa, convertida, cancelada, expirada) | N:1 Veiculo |
| Venda | id, veiculoId, clienteId, leadId?, vendedores [{vendedorId, percentual}], dataVenda, precoAnunciadoNaData, precoEfetivo, formaPagamento, veiculoTrocaId?, situacao (válida, cancelada, devolvida), canceladaEm?, motivo? | N:1 Veiculo, Cliente; 1:N ParcelaReceber; 1:N Comissao |
| Entrega | id, vendaId, dataHora, checklist, usuarioId | 1:1 Venda |
| Despesa | id, categoria, tipo (direta/indireta), natureza (fixa/variável), veiculoId? (obrigatório se direta), tarefaId?, competencia, valor, contaPagarId, situacao (ativa, estornada) | N:1 Veiculo (opcional) |
| ReceitaAdicional | id, categoria, vendaId?, competencia, valor | |
| ContaPagar / ParcelaPagar | id, origem (despesa, comissão, aquisição), vencimento, valor, valorPago, situacao | 1:N Pagamento |
| ParcelaReceber | id, vendaId?, numero, vencimento, valor, valorRecebido, situacao | 1:N Recebimento |
| Pagamento / Recebimento | id, parcelaId, data, valor, meio, usuarioId, estornoDe? | N:1 Parcela |
| Comissao | id, vendaId, vendedorId, regraVersaoId, base, valor, estado (provisionada, aprovada, paga, estornada), estornoDe? | N:1 Venda, Vendedor |
| RegraComissao (versionada) | id, versao, vigenciaInicio, vigenciaFim, tipo (% LBC, % venda, fixo, escalonado), parametros | 1:N Comissao |
| Meta | id, tipo (individual/coletiva), vendedorId?, mes, quantidade, lucroBruto, versao, alteradaPor | |
| Vendedor | id, nome (fictício), foto ilustrativa, admissao, ativo, usuarioId | 1:N Venda, Lead, Meta |
| Tarefa (preparação) | id, veiculoId, etapa, responsavelId, prazo, custoPrevisto, custoRealizado, situacao, historico | N:1 Veiculo; 0..1 Despesa |
| Documento | id, veiculoId, tipo (CRV/ATPV, laudo, vistoria), situacao, vencimento? | N:1 Veiculo |
| Garantia / ChamadoPosVenda | id, vendaId, abertura, descricao, custo, situacao | N:1 Venda |
| Localizacao | id, nome (pátio, showroom, oficina parceira) | 1:N Veiculo |
| Usuario | id, nome, perfil, vendedorId? | |
| Auditoria | id, dataHora, usuarioId, acao, entidade, entidadeId, antes, depois, motivo | |
| Parametros | taxas, alíquotas, metas de estoque, limites de alerta, dataReferencia, saldoInicialCaixa | |

### 7.2. Regras de integridade (verificadas por teste automatizado)

- Toda chave estrangeira aponta para registro existente (sem órfãos).
- `Despesa.tipo = direta` ⇒ `veiculoId` obrigatório.
- No máximo **uma** venda `válida` e **uma** reserva `ativa` por veículo.
- Soma dos percentuais de vendedores em uma venda = 100%.
- Status atual do veículo = `statusDestino` da última movimentação.
- Σ recebimentos de uma parcela ≤ valor da parcela.
- Comissão estornada referencia a comissão original.
- Totais de dashboard = soma dos registros de origem (teste de reconciliação).

### 7.3. Persistência

Store em memória inicializada pelo seed determinístico; alterações do usuário persistidas em `localStorage` com botão **"Restaurar dados de demonstração"**. Nenhum dado sai do navegador.

---

## 8. Regras de negócio

| ID | Regra |
|---|---|
| RN-01 | Um veículo não pode ter duas vendas válidas nem duas reservas ativas. O comando de venda verifica `status` e `versao` do veículo; se outro usuário alterou o veículo antes, a operação é recusada (concorrência otimista). |
| RN-02 | Venda cancelada continua existindo com situação `cancelada`, data, responsável e motivo; não compõe vendas válidas, faturamento, ranking nem metas a partir do cancelamento (regra de período em §6.2). |
| RN-03 | Cancelamento antes da entrega: veículo volta para Disponível (ou Em preparação, se houver motivo operacional). Após a entrega, o fluxo é de **devolução**: veículo vai para Devolvido → Em preparação. Os custos da devolução são vinculados ao veículo, mas classificados como **"perda com devolução"** e reconhecidos no resultado do período; não entram no CTV usado na revenda. Reparos necessários para revender, lançados depois, seguem como preparação capitalizada. A devolução registra o **valor efetivamente devolvido** ao cliente; a diferença para o preço efetivo é receita adicional (retenção) ou perda. |
| RN-04 | Cancelamento/devolução estorna: comissões (estorno vinculado; se já paga, gera débito a descontar), recebimentos (registro de estorno/devolução de valores, nunca exclusão) e parcelas em aberto (canceladas). Se a venda tinha troca, o veículo recebido precisa ser tratado: (a) devolvido ao cliente — aquisição estornada, despesas já lançadas viram perda ou são cobradas; ou (b) convertido em compra direta — valor de avaliação vira conta a pagar ao cliente. Se o veículo da troca já foi vendido, só (b) é permitido. |
| RN-05 | Nenhum registro financeiro ou histórico é excluído. Correções usam estorno com referência ao original. Exclusão física só é permitida para rascunhos nunca confirmados. |
| RN-06 | Toda movimentação e todo comando que altera estado gera entrada de auditoria com usuário, data/hora, antes/depois e motivo quando exigido. |
| RN-07 | Despesa diretamente relacionada a um veículo deve ser vinculada a ele. Despesa de veículo já vendido gera **ajuste de custo** no mês corrente (não reabre o mês), conforme §6.2. |
| RN-08 | Venda abaixo do preço mínimo exige aprovação de gestor/administrador, registrada na auditoria. |
| RN-09 | Reserva tem validade; expirada, o veículo volta a Disponível automaticamente (na data de referência). Sinal é adiantamento de cliente (§6.2). Em cancelamento ou expiração, o registro escolhe, com motivo: (a) devolução integral (conta a pagar ao cliente); (b) crédito para o cliente; ou (c) retenção total/parcial conforme o termo de reserva — exige aprovação do gestor e é lançada como receita adicional "sinal retido". |
| RN-10 | Venda compartilhada: vendedores e percentuais definidos na venda; faturamento, lucro, metas e comissão são atribuídos proporcionalmente; no ranking de quantidade, cada vendedor recebe a fração (ex.: 0,5 venda). |
| RN-11 | Comissão calculada pela regra **vigente na data da venda** (regra versionada). Regra padrão da demo: 12% do ganho bruto antes de tributos (RB − CTV), mínimo R$ 300; sem comissão se esse ganho for ≤ 0 (salvo aprovação). A base é anterior aos tributos porque o vendedor não controla a estimativa tributária. Em venda compartilhada, a comissão é calculada **por venda** (base, percentual e mínimo aplicados à venda inteira) e depois distribuída pelos percentuais dos vendedores. |
| RN-12 | Mudança de vendedor responsável em lead/negociação é registrada; vendas já fechadas só mudam de vendedor por gestor, com motivo, recalculando comissão por estorno + novo lançamento. |
| RN-13 | Alteração de meta cria nova versão; relatórios mostram a meta vigente no período e indicam alteração. |
| RN-14 | Recebimento de venda é independente do reconhecimento: a venda é faturada na data da venda; cada parcela tem vencimento e recebimentos próprios. |
| RN-15 | Veículo recebido na troca gera Aquisição vinculada à venda; o CA é o valor de avaliação acordado. Saldo devedor de financiamento do veículo recebido (gera conta a pagar à instituição credora) e débitos (IPVA, licenciamento, multas — geram contas a pagar) abatem o crédito: **crédito do cliente = avaliação − saldo devedor − débitos**; se negativo, a diferença soma ao saldo devido pelo cliente. O crédito quita parte da venda por compensação, sem caixa. Sobreavaliação vira desconto concedido (§6.2). O veículo só pode ser liberado após a baixa do gravame. A mesma regra vale para compra de particular com veículo alienado. |
| RN-16 | Mês fechado (Fase 3) bloqueia edições de competência; ajustes entram no mês aberto. |
| RN-17 | Liberação para venda exige: tarefas obrigatórias concluídas, documentação regular, preço anunciado e mínimo definidos por gestor/administrador, mínimo ≥ CTV (ou aprovação). **Documentação regular** = CRV/ATPV em nome do vendedor ou da loja, sem gravame, sem restrição, débitos quitados ou provisionados e laudo cautelar anexado. |
| RN-18 | Vendedor só vê dados pessoais de clientes da própria carteira (LGPD — minimização). |
| RN-19 | Venda com financiamento por terceiro exige proposta de financiamento **aprovada** (instituição e valor). Proposta em análise, recusada (com motivo) ou cancelada fica na negociação/reserva; recusa não gera venda nem cancelamento — a negociação segue ou o lead é encerrado com motivo "financiamento negado". O valor financiado gera parcela a receber **da instituição**; o retorno pago pela financeira é receita adicional vinculada à venda. |
| RN-20 | Tarefas podem ser abertas em veículo Reservado ou Vendido sem mudar o status (localização passa a "oficina"; reserva/venda preservadas). Custos de tarefa abertos **após a venda** são despesa variável de venda (preparação de entrega), não custo capitalizado. |
| RN-21 | Débito ou multa vinculado a veículo é classificado pela data do fato: antes da aquisição → cobrança do fornecedor (conta a receber) ou custo do veículo, se assumido; entre aquisição e entrega → despesa direta (antes da venda) ou ajuste de custo (depois); após a entrega → indicação do condutor ou repasse ao comprador (conta a receber). |
| RN-22 | Ao desligar um vendedor, o gestor redistribui leads e reservas ativas; comissões provisionadas seguem a política de desligamento (parâmetro: pagar, aprovar caso a caso ou estornar). O histórico de vendas permanece atribuído a ele. |

---

## 9. Perfis de acesso e permissões

Como não há servidor, a autenticação é **simulada** (seletor de perfil). As permissões são, ainda assim, verificadas **na camada de comandos do domínio** — não apenas escondendo botões —, de modo que a lógica esteja pronta para um backend real.

| Ação / Perfil | Administrador | Gestor | Financeiro | Vendedor | Preparação |
|---|:-:|:-:|:-:|:-:|:-:|
| Ver dashboard executivo completo | ✔ | ✔ | ✔ | parcial (próprios números + metas) | ✘ |
| Ver custo e margem dos veículos | ✔ | ✔ | ✔ | ✘ (vê preço anunciado, mínimo e comissão estimada em R$, sem a base) | ✘ |
| Cadastrar avaliação / propor compra | ✔ | ✔ | ✘ | ✔ | ✘ |
| Aprovar compra | ✔ | ✔ (até alçada) | ✘ | ✘ | ✘ |
| Movimentar veículo (preparação/manutenção/local; saída temporária) | ✔ | ✔ | ✘ | saída p/ test-drive | ✔ |
| Definir preço anunciado e mínimo / liberar para venda | ✔ | ✔ | ✘ | ✘ | conclui o checklist, não libera |
| Desfazer compra | ✔ | ✔ | ✘ | ✘ | ✘ |
| Aprovar valor de troca | ✔ | ✔ (até alçada) | ✘ | ✘ | ✘ |
| Cancelar reserva | ✔ | ✔ | ✘ | ✔ (própria) | ✘ |
| Decidir devolução/retenção de sinal | ✔ | ✔ aprova | executa | ✘ | ✘ |
| Confirmar condição financeira para entrega | ✔ | ✔ | ✔ | ✘ | ✘ |
| Registrar entrega | ✔ | ✔ | ✘ | ✔ (própria, após confirmação financeira) | ✘ |
| Gerir tarefas de preparação | ✔ | ✔ | ✘ | ✘ | ✔ |
| Reservar / registrar venda | ✔ | ✔ | ✘ | ✔ (própria carteira) | ✘ |
| Aprovar venda abaixo do mínimo | ✔ | ✔ | ✘ | ✘ | ✘ |
| Cancelar venda / devolução | ✔ | ✔ | ✘ | ✘ | ✘ |
| Lançar despesas / contas a pagar | ✔ | ✔ | ✔ | ✘ | lança custo realizado de tarefa |
| Registrar pagamentos/recebimentos e estornos | ✔ | ✘ | ✔ | ✘ | ✘ |
| CRM (leads, interações) | ✔ | ✔ (todos) | ✘ | ✔ (próprios) | ✘ |
| Metas e regras de comissão | ✔ | ✔ | consulta | consulta própria | ✘ |
| Pagar comissões | ✔ | ✘ | ✔ | ✘ | ✘ |
| Usuários, parâmetros, auditoria | ✔ | consulta auditoria | consulta auditoria | ✘ | ✘ |

**LGPD (aplicada como prática, mesmo com dados fictícios):** minimização (vendedor vê só sua carteira; telefone/e-mail mascarados em listagens), finalidade registrada no cadastro, campo de consentimento para contato de marketing, função de anonimização do cliente que preserva as vendas para fins financeiros, auditoria de acesso a dados pessoais, nenhum dado enviado a terceiros, nenhum segredo no código.

---

## 10. Experiência visual e interface

### 10.1. Direção visual (layout fornecido pelo usuário — obrigatório)

> **Revisão 1.1 (01/12/2026):** a direção "instrumento de precisão" da versão 1.0 foi **substituída** pelo layout enviado pelo usuário, o componente de referência **Glassy Dashboard** (copiado sem alterações para `src/components/ui/glassy-dashboard.tsx`). Ele é a referência visual obrigatória: toda tela nova é comparada com ele pelo auditor de qualidade visual.

**Conceito: "vidro sobre cena".** Painéis translúcidos com desfoque (*glassmorphism*) sobre uma fotografia de fundo em tons quentes, bordas com brilho interno, cantos muito arredondados, tipografia Manrope pesada e números grandes com algarismos tabulares.

| Elemento | Definição (tokens do componente de referência, prefixo `--gd-`) |
|---|---|
| Fundo | Fotografia em tela cheia com filtro sépia leve e gradiente quente por cima (`.gd-background`, `.gd-app::before`) |
| Superfícies | Vidro em 3 níveis: moldura (`--gd-frame`, raio 34 px, desfoque 12 px), painéis (`--gd-card`, raio 20 px) e elementos internos (`--gd-inner`); borda `--gd-rim` com brilho `--gd-edge-light` / sombra `--gd-edge-shade` |
| Texto | `--gd-ink` (#25201e) e `--gd-muted` (#423731) no tema claro; `#fff6e9` / `#e5d5c7` no escuro |
| Ação primária | Pílula escura `--gd-primary` (#261e1b) com texto claro; secundária em vidro elevado `--gd-raised` |
| Cores com significado | **Teal** `--gd-teal` = positivo/meta atingida · **Coral** `--gd-coral` = atenção/crítico · **Ocre** `--gd-ochre` = aviso/prazo · **Ink** `--gd-graph-ink` = neutro e série de comparação. Não há outras cores. |
| Faixas de idade do estoque | 0–30 ink · 31–60 ocre · 61–90 coral · > 90 coral com ícone de alerta (nunca só cor) |
| Destaque de KPI | No máximo **um** card por grupo no tom teal sólido (`data-tone="teal"`), reservado ao indicador principal do grupo |
| Tipografia | Manrope Variable, peso 550 no corpo e 760–850 em títulos/números; `tabular-nums`; título de página 29–49 px com espaçamento negativo |
| Gráficos | SVG próprios no estilo da referência: barras empilhadas, linha com área em gradiente, rosca e trilhas de progresso; legenda com pontos; tooltip em vidro; cada coluna/ponto focável e clicável (drill-down) |
| Tabelas | Cabeçalho em pílula `--gd-inner`, linhas separadas por `--gd-line`, selos de status em pílula (`.gd-status`) |
| Movimento | Entrada em cascata dos painéis, contadores animados, crescimento de barras e traço da linha (GSAP); troca de tela com desfoque; tudo desligado com `prefers-reduced-motion` |
| Temas | Claro e escuro desde a Fase 0 (alternância na barra superior), já presentes na referência |
| Acessibilidade | Mantidos os recursos da referência: `prefers-reduced-transparency`/`prefers-contrast` trocam vidro por superfície sólida; `forced-colors` suportado |

> **Revisão 1.2 (02/12/2026) — paleta:** por autorização do usuário, a paleta foi adaptada à foto do salão de revenda: grafite neutro + destaque cobre, sem sépia, mantendo estrutura, tokens e a semântica teal/coral/ocre/ink (DT-14). Os valores de cor da tabela acima valem como referência de estrutura; os valores em uso estão em `src/styles/index.css`.

**Adaptações necessárias (preservando a identidade):**

1. **Idioma e formato:** todos os textos em português do Brasil; moeda R$ e datas dd/mm/aaaa (a referência usa inglês e US$).
2. **Navegação:** a referência tem 4 visões. O sistema tem 11 módulos. O **dock lateral** comporta todos os módulos como ícones com dica (*tooltip*), exatamente no estilo da referência. No smartphone, o **dock inferior** mostra 4 atalhos (Visão geral, Estoque, Vendas, Financeiro) e um quinto botão "Mais", que abre a lista completa em diálogo de vidro.
3. **Pesquisa global:** a pílula central da barra superior (com o orbe) vira a pesquisa global (Ctrl+K) por veículo, placa, cliente, vendedor e telas. Não há IA nem integração: o texto do orbe é só uma sugestão de busca.
4. **Barra superior:** ao lado de tema e notificações (alertas gerenciais), entra o seletor de **perfil da demonstração**. O seletor de período da referência (pílulas) vira o **filtro global de período** (Mês, Trimestre, Ano, 12 meses) com "Comparar com" ao lado.
5. **Densidade:** a referência usa textos de 9–10 px em legendas e tabelas. Em telas de dados densos (estoque, financeiro), o mínimo será **11 px** para dados e 10 px só para rótulos auxiliares, por legibilidade (a validar pelo auditor de acessibilidade).
6. **Imagem de fundo:** a referência carrega uma foto de uma CDN externa. O sistema usará uma imagem **local** em `public/`: uma foto fornecida pelo usuário (de preferência automotiva) ou, com autorização, a foto da referência baixada para o projeto com o crédito do autor no rodapé. Enquanto não houver imagem, é usado um gradiente quente equivalente. Assim nenhuma requisição externa é feita ao abrir o sistema.

### 10.2. Estrutura

- **Dock lateral** flutuante na borda esquerda da moldura de vidro, com ícone e dica por módulo (§4.1); **dock inferior** no smartphone.
- **Barra superior em pílula:** marca, pesquisa global (Ctrl+K), filtro global de período, tema, alertas, perfil da demonstração.
- **Páginas de módulo:** cabeçalho com título, filtros de página e ações primárias; KPIs do módulo; conteúdo principal.
- **Fichas** (veículo, vendedor, cliente) em página própria com abas; links cruzados entre elas.
- **Drill-down:** todo KPI e todo ponto de gráfico abre um painel lateral com a lista de registros que o compõem e o link para a ficha.
- **Estados:** carregamento (esqueleto), vazio (explicação + ação), erro (mensagem e como resolver), sucesso (toast discreto).

### 10.3. Filtros e interatividade

| Nível | Filtros | Alcance |
|---|---|---|
| **Global** | Período (mês atual padrão; presets: mês, trimestre, ano, 12 meses, personalizado) e Comparar com (período anterior / mesmo período do ano anterior / nenhum) | Todas as páginas. Indicadores de **posição** (estoque, saldo, contas em aberto) usam a **data final** do período. |
| **Página** | Vendedor, marca, modelo, categoria, situação, localização, origem | Todos os componentes da página que usam a dimensão; componentes que não a usam exibem a etiqueta "não filtrado por vendedor". |
| **Componente** | Alternâncias locais (ex.: quantidade × valor; ordenação do ranking) | Somente aquele componente, com indicação visual. |

Filtros ficam na URL (compartilháveis e preservados ao navegar). Filtros de página com a mesma dimensão são mantidos entre páginas relacionadas (ex.: filtrar marca "Toyota" no Estoque e ir para Rentabilidade mantém "Toyota" com aviso). Tabelas: ordenação, busca, paginação, colunas configuráveis.

### 10.4. Responsividade

Breakpoints da referência: > 1060 px (desktop: grade de 3 colunas, dock lateral), 761–1060 px (notebook/tablet: grade de 2 colunas), ≤ 760 px (smartphone: 1 coluna, KPIs em 2 colunas, dock inferior fixo, barra superior em 2 linhas), ≤ 420 px (ajustes finos de espaçamento). Tabelas densas viram cartões com os 4 campos principais em ≤ 760 px.

---

## 11. Dados fictícios e cenários de utilização

### 11.1. Base de demonstração

Gerada por **seed determinístico** (gerador pseudoaleatório com semente fixa): a mesma base é produzida sempre, e todos os módulos leem da mesma store. Os números do dashboard **são calculados** a partir dos registros — nunca digitados.

| Item | Volume (≈) | Observação |
|---|---|---|
| Período histórico | Nov/2025 a Nov/2026 (13 meses) | Permite 12 meses + comparação Nov/26 × Nov/25. Data de referência 30/11/2026 |
| Vendedores | 10 (8 ativos, 1 admitido em 2026, 1 desligado em jul/2026) | Testa histórico de quem saiu e crescimento de novato |
| Vendas | ~405 registradas, ~390 válidas (média ~30/mês, com sazonalidade: alta em mar e dez, baixa em fev), ~15 canceladas (2 delas devoluções) | |
| Estoque atual | 48 veículos | Cobertura ≈ 48 ÷ (30 ÷ 30) = 48 dias, perto da meta de 45 (alertas pontuais, não permanentes); giro em unidades ≈ 7,5/ano |
| Veículos cadastrados no total | ~460 (vendidos + estoque + compras em negociação/desfeitas) | |
| Clientes | ~1.050 (~390 compradores, ~660 só com leads perdidos ou abertos) | **Bem acima da sugestão de 50–100**: cada venda precisa de comprador e o funil precisa de leads perdidos. Com 100 clientes e ~390 vendas, os dados seriam incoerentes. |
| Leads | ~1.150: ~70 abertos na data de referência, ~1.080 encerrados, dos quais ~380 convertidos (≈ 35% sobre encerrados); ~10 vendas sem lead (balcão) | |
| Despesas | diretas por veículo (todas as categorias de preparação) + fixas mensais (aluguel, folha, energia, marketing, administrativas) | Inclui 3 anomalias plantadas para o alerta de despesa fora do padrão |
| Contas | pagas, abertas, parciais e vencidas (6 parcelas vencidas, 2 há mais de 15 dias) | |
| Metas | individuais e coletiva mensais; 1 alteração de meta registrada | |

Veículos com marcas e modelos reais do mercado brasileiro (ex.: Corolla, Onix, HB20, Compass, Hilux, T-Cross), preços coerentes com seminovos em 2026. **Placas no formato `TST1A23` e chassis iniciados por `FICT`** (formato propositalmente inválido, impossível de coincidir com veículo real). Nomes de pessoas gerados a partir de listas de nomes e sobrenomes comuns combinados aleatoriamente; contatos em domínio `exemplo.test` e telefones `(00) 9xxxx-xxxx`. Fotos: ilustrações/silhuetas por categoria (sem fotos de veículos reais). Nome da loja fictícia: "Revenda Demonstração".

**Faixas de distribuição do estoque atual (alvo do seed):** 31 disponíveis, 4 reservados, 6 em preparação, 3 em manutenção, 4 aguardando documentação (= 48); 8 veículos com > 60 dias, dos quais 3 com > 90 dias. Além disso: 5 vendidos aguardando entrega (não contam como estoque), 2 compras em negociação e 1 compra desfeita.

### 11.2. Cenários de utilização (roteiros que também viram testes E2E)

| Cenário | Roteiro resumido | Verificações principais |
|---|---|---|
| A — Aquisição | Avaliação → aprovação → despesas de preparação e documentação → liberação | Aparece no estoque; CTV = aquisição + despesas; KPIs de estoque atualizados; histórico completo |
| B — Venda | Lead → negociação → reserva → venda → entrega | Sai de disponível; faturamento, lucro, comissão e ranking corretos; estoque atualizado |
| C — Cancelamento | Cancelar venda do cenário B (antes e depois da entrega) | Sai das vendas válidas; histórico preservado; comissões e recebimentos estornados; veículo no status correto; sem duplicidade |
| D — Despesas adicionais | Lançar manutenção em veículo disponível e em veículo já vendido | CTV, margem e relatórios recalculados; ajuste de custo para vendido em mês fechado |
| E — Parcelado | Venda com entrada + 6 parcelas; registrar 2 recebimentos, 1 atrasado | Receita reconhecida ≠ recebido; saldo correto; fluxo de caixa só com recebidos; vencida destacada |
| F — Vendedores | Vendas de 3 vendedores, uma compartilhada 50/50 | Ranking, faturamento, lucro e comissões proporcionais; metas corretas |
| G — Integridade | Sequência de operações aleatórias (teste de propriedade) | Sem venda dupla, sem órfãos, sem lançamentos duplicados, totais = origem, filtros consistentes |
| Adicionais | Reservas simultâneas; devolução; troca na venda; despesa indireta e rateio; estorno de recebimento; recebimento atrasado; mudança de vendedor; alteração de meta; tentativa de ação sem permissão | Ver plano de testes na Fase correspondente |

---

## 12. Plano de implementação por fases

Ajustes em relação à proposta original: **Comissões e Metas sobem para a Fase 1** (o ranking de vendedores e o resultado por veículo dependem delas), e **Preparação básica** também (sem ela não existe custo direto nem TTL). Fase 0 foi criada para fundações. Para que a Fase 1 possa ser aprovada pelos próprios critérios, ela inclui ainda: checklist mínimo de liberação e entrega, situação de documentação do veículo (sem alertas), proposta de financiamento (RN-19) e **parcela a receber única** (sinal, saldo, financiamento). Na Fase 1, o cenário F usa vendedor único (50/50 vai para a Fase 2) e o teste de "mês fechado" do cenário D vai para a Fase 3; até lá, o mês-calendário anterior é considerado fechado por convenção.

| Fase | Funcionalidades | Dependências | Prioridade | Benefício | Critérios de conclusão | Riscos / atenção |
|---|---|---|---|---|---|---|
| **0 — Fundações** | Projeto Vite/TS, tokens de design, layout (sidebar, topo), roteamento, store, tipos do domínio, máquina de status, biblioteca de métricas, seed determinístico, testes de integridade da base, CI local (lint, typecheck, testes) | Aprovação deste plano | Essencial | Base sólida evita retrabalho | Seed gera base que passa em 100% dos testes de integridade; métricas centrais com testes unitários; layout aprovado pelo auditor visual | Modelar errado aqui contamina tudo → revisão dupla (financeiro + negócio) |
| **1 — Estrutura essencial** | Dashboard executivo; Estoque (tabela, ficha, movimentações, análise); Compras e aprovação; Preparação básica (tarefas e custos); Vendas (reserva, venda, entrega, cancelamento); Financeiro básico (DRE gerencial, contas, fluxo realizado); Equipe (ranking, ficha, metas, comissões); pesquisa global; drill-down | Fase 0 | Essencial | Sistema utilizável de ponta a ponta | Cenários A–D e F passam em E2E; reconciliação dashboard × registros = 0 diferença; sem falhas críticas/altas | Escopo grande → entregar por submódulos com auditoria a cada um |
| **2 — Gestão operacional** | CRM completo e funil; test-drives; documentação; checklists de entrada/entrega; parcelamento e recebimentos (cenário E); vendas compartilhadas; regras de comissão versionadas; motivos de perda | Fase 1 | Essencial | Controle comercial e operacional | Cenários E, G e adicionais passam; conversão por vendedor/origem reconcilia | Coerência CRM × Vendas (lead fechado sem venda) |
| **3 — Inteligência gerencial** | Central de relatórios; rentabilidade avançada; alertas configuráveis; previsão de lucro do estoque; sazonalidade; despesas fora do padrão; simulador de cenários; fechamento mensal; custo de carregamento | Fase 2 | Importante | Decisão baseada em dados | Cada relatório reconcilia com o dashboard; alertas com testes de regra | Excesso de gráficos sem uso → auditor visual corta |
| **4 — Complementares** | Exportação PDF/Excel; auditoria avançada (consulta e filtros); pós-venda e garantias; tema escuro; atalhos de teclado; teste de volume (10× a base) | Fase 3 | Futura | Produtividade e acabamento | Exportações conferem com a tela; desempenho dentro das metas com base 10× | Bibliotecas de exportação pesadas → carregamento sob demanda |

Cada fase termina com o **relatório de auditoria** descrito em §13.5 e aguarda sua aprovação antes da seguinte.

---

## 13. Equipe de agentes, orquestração e qualidade

### 13.1. Recursos disponíveis no ambiente (verificado)

| Recurso | Disponível? | Como será usado |
|---|---|---|
| Subagentes do Claude Code definidos em `.claude/agents/*.md` | ✔ | Cada papel especializado é um arquivo com instruções próprias e ferramentas restritas. |
| Execução paralela de subagentes | ✔ | Auditorias independentes rodam em paralelo (somente leitura). |
| Isolamento em *git worktree* | ✔ (requer repositório git) | Desenvolvedores trabalhando em áreas diferentes ao mesmo tempo sem conflito de arquivos. Pasta ainda não é repositório git; será inicializado na Fase 0 (com sua autorização). |
| Navegador integrado e Playwright | ✔ | Capturas de tela em várias resoluções para auditorias visuais, de acessibilidade e E2E. |
| Testes automatizados (Vitest/Playwright) | ✔ (após instalar dependências) | Suíte executada a cada entrega. |

**Limitações reais:**

1. **Subagentes não criam outros subagentes.** Por isso o **Orquestrador/Tech Lead é a sessão principal** (eu), e não um arquivo em `.claude/agents/`. Criar um "orquestrador" como subagente seria simulação.
2. **Agentes novos são carregados no início de uma sessão.** Os arquivos foram criados agora; ficam disponíveis por nome a partir da próxima sessão. Nesta sessão, se necessário, os papéis podem ser executados via subagente genérico com as mesmas instruções.
3. **Independência é de contexto, não de modelo.** Auditores rodam em contexto separado, sem acesso ao raciocínio de quem desenvolveu, e com ferramentas somente de leitura/execução de testes — mas são o mesmo modelo. Por isso a aprovação depende de **evidências objetivas** (testes executados, capturas, reconciliações), não de opinião.
4. **Custo:** cada subagente começa do zero e consome uso. Agentes só são acionados quando a etapa exige.

### 13.2. Agentes criados (`.claude/agents/`)

Fusões e cortes para evitar redundância, conforme pedido no requisito 13:

| Agente (arquivo) | Papel | Ferramentas | Observação |
|---|---|---|---|
| *(sessão principal)* | Orquestrador / Tech Lead | todas | Não é arquivo — ver limitação 1 |
| `analista-negocio-automotivo` | Analista de negócio + especialista automotivo | leitura | **Fundidos**: as duas funções do pedido se sobrepunham quase totalmente |
| `analista-financeiro-bi` | Especialista financeiro e BI | leitura + testes | Também valida a coerência da base de demonstração (absorve parte do papel de banco de dados) |
| `arquiteto-software` | Arquitetura e modelo de dados do domínio | leitura | Absorve modelagem de dados |
| `designer-ux-ui` | Identidade visual, hierarquia e especificação de telas | leitura + escrita em `docs/design/` | |
| `desenvolvedor-frontend` | Páginas, componentes, gráficos, filtros | edição | |
| `desenvolvedor-dominio` | Regras de negócio, comandos, métricas, permissões, auditoria, seed | edição | Substitui o "backend": não há servidor |
| `engenheiro-qa` | Testes unitários, integração e E2E | edição restrita a testes | Não altera código de produção |
| `auditor-funcional` | Auditoria independente contra requisitos | leitura + execução | Não implementa |
| `auditor-seguranca-privacidade` | Permissões, entrada de dados, LGPD, segredos | leitura + execução | |
| `especialista-performance` | Desempenho e volume | leitura + execução | |
| `auditor-acessibilidade-responsividade` | WCAG, teclado, resoluções | leitura + execução | |
| `auditor-qualidade-visual` | Qualidade estética vs direção aprovada | leitura + execução | Usa capturas de tela |
| `documentacao-release` | Documentação, changelog, checklist de entrega | edição restrita a `docs/` e README | |

**Não criado:** *especialista em banco de dados* — por orientação sua, não haverá banco de dados. A integridade dos dados em memória fica com `arquiteto-software` (modelo), `desenvolvedor-dominio` (implementação) e `analista-financeiro-bi` (validação).

### 13.3. Protocolo por entrega

```text
1. Orquestrador quebra a entrega em tarefas com critérios de aceite e arquivos-alvo
2. Arquiteto revisa contratos/tipos (se a entrega mexe no domínio)
3. Desenvolvedores implementam (paralelo só quando os arquivos não se sobrepõem;
   worktrees separados quando houver paralelismo)
4. QA escreve/atualiza testes e roda a suíte completa
5. Em paralelo, somente leitura: auditor funcional · analista financeiro (se há cálculo)
   · auditor visual + acessibilidade (se há tela) · segurança · performance (por fase)
6. Orquestrador consolida achados no registro de auditoria (docs/registro-auditoria.md)
7. Correções pelo responsável → reteste → reauditoria dos itens
8. Aprovação somente sem pendências críticas/altas e com evidências anexadas
```

O desenvolvedor nunca é o único aprovador da própria entrega. Não há limite artificial de tentativas: falha persistente vira impedimento reportado a você.

### 13.4. Classificação e registro de problemas

Gravidade: **Crítico** (impede operação essencial, compromete integridade financeira ou acesso indevido) · **Alto** (informação incorreta ou função importante comprometida) · **Médio** (inconsistência ou experiência prejudicada) · **Baixo** (estético/menor). Críticos e altos bloqueiam a entrega.

Registro central (`docs/registro-auditoria.md`, criado na Fase 0): ID, módulo, descrição, passos, evidência, gravidade, responsável, status, correção, resultado do reteste.

### 13.5. Relatório de fim de fase

Funcionalidades concluídas · agentes envolvidos · testes executados (aprovados/reprovados/não executados com motivo) · problemas encontrados e corrigidos · pendências · avaliações de segurança, desempenho e visual · parecer da auditoria independente · decisão: aprovada ou bloqueada. **Teste não executado é reportado como "não verificado", nunca como aprovado.**

### 13.6. Definition of Done (resumo; aplicado a cada entrega)

- **Funcional:** ações funcionam; formulários validam (Zod); filtros corretos; estados de carregamento/vazio/erro/sucesso; integração com módulos relacionados verificada.
- **Integridade:** testes de integridade e reconciliação passando; cálculos validados pelo analista financeiro; operações críticas auditadas.
- **Técnica:** lint, typecheck e testes sem erros; nenhuma fórmula fora de `src/domain/metrics`; nenhum segredo no código.
- **Visual:** capturas em 1440, 1024, 768 e 390 px aprovadas pelo auditor visual; sem elementos quebrados.
- **Acessibilidade:** axe-core sem violações sérias/críticas; navegação por teclado nos fluxos principais; contraste AA.
- **Segurança/privacidade:** permissões testadas por perfil (testes negativos); mascaramento de dados pessoais.
- **Documentação:** funcionalidade, decisões e limitações registradas.

### 13.7. Estratégia de testes

| Camada | Ferramenta | O que cobre | Meta |
|---|---|---|---|
| Unitário | Vitest | Fórmulas, máquina de status, regras de comissão, rateio | 100% das funções de `metrics` e `rules` |
| Integração | Vitest + store | Comandos (venda, cancelamento, estorno) e efeitos em todos os módulos | Cenários A–G |
| Propriedade | Vitest + fast-check | Sequências aleatórias de operações mantêm invariantes de §7.2 | Invariantes sempre verdadeiros |
| Reconciliação | Vitest | KPI do dashboard = soma dos registros de origem | Diferença 0 centavo |
| E2E | Playwright | Fluxos completos pela interface, por perfil | Cenários A–G + permissões |
| Visual/A11y | Playwright + axe-core | Capturas por resolução; violações de acessibilidade | Ver DoD |
| Desempenho | Playwright + medição | Carregamento e interação com base normal e 10× | §14 RNF |

### 13.8. Revisão independente deste planejamento (executada)

Antes da entrega, o plano foi auditado por dois subagentes em contexto separado, com os papéis `analista-financeiro-bi` e `analista-negocio-automotivo`, sem permissão de edição. Todos os achados foram incorporados.

| Revisão | Achados | Principais correções |
|---|---|---|
| Financeira/BI | 14 (2 críticos, 3 altos, 8 médios, 1 baixo) | Comissão do exemplo recalculada pela regra (876 → MC 5.424 → RLGE 3.574); reversão integral do resultado no cancelamento de período anterior; definição única de "venda válida em P"; taxas financeiras na mesma posição da DRE; troca e sinal no faturamento e no caixa; base tributária com piso zero; estoque/vendas/leads da base reequilibrados |
| Negócio automotivo | 15 (2 críticos, 7 altos, 6 médios) | Entrega condicionada a pagamento e ATPV-e; troca com gravame e débitos; proposta de financiamento (RN-19); destino do sinal; compra desfeita; tarefas em veículo reservado/vendido; laudo cautelar e "documentação regular"; permissões de liberação, entrega e sinal; dependências entre fases; saída temporária/test-drive; multas por data do fato; política de devolução; consignação fora do escopo |

### 13.9. Organização e versionamento

```text
.claude/agents/        agentes especializados (já criados)
CLAUDE.md              convenções do projeto para todos os agentes (já criado)
docs/
  planejamento.md      este documento (fonte da verdade do produto)
  decisoes-tecnicas.md registro de decisões (já criado)
  registro-auditoria.md, plano-testes.md, design/   → criados na Fase 0, com conteúdo real
src/
  domain/   (entities, status, metrics, rules, commands, permissions)
  data/     (seed, repositories)
  app/      (store, selectors, routing)
  ui/       (components, charts, tables, layout, tokens)
  pages/    (um diretório por módulo)
tests/      (integration, property, e2e, visual)
```

Versionamento: git com um commit por entrega aprovada, mensagens descritivas; worktrees para trabalho paralelo; nada é enviado a repositório remoto sem sua autorização.

---

## 14. Requisitos funcionais e não funcionais

### 14.1. Requisitos funcionais

| ID | Requisito | Fase |
|---|---|---|
| RF-01 | Dashboard executivo com KPIs, gráficos e alertas definidos em §5.1, todos com drill-down | 1 |
| RF-02 | Filtro global de período e comparação; filtros de página por vendedor, marca, modelo, categoria, situação, localização | 1 |
| RF-03 | Pesquisa global por placa, modelo, cliente e vendedor | 1 |
| RF-04 | Cadastro completo de veículos com os campos de §5.2 | 1 |
| RF-05 | Registro de todas as movimentações com efeitos de §5.2 e máquina de status com bloqueio de transições inválidas | 1 |
| RF-06 | Ficha do veículo com demonstrativo financeiro (§6.3), linha do tempo, tarefas, documentos e auditoria | 1 |
| RF-07 | Avaliação, proposta e aprovação de compras; cadastro de fornecedores com histórico | 1 |
| RF-08 | Tarefas de preparação com responsável, prazo, custos previsto/realizado e geração automática de despesa direta | 1 |
| RF-09 | Reserva com validade, venda (com troca e desconto), entrega com checklist, cancelamento e devolução | 1 |
| RF-10 | DRE gerencial por competência e cascata de resultado de §6.2 | 1 |
| RF-11 | Contas a pagar e a receber, pagamentos, recebimentos e estornos | 1 |
| RF-12 | Fluxo de caixa realizado | 1 |
| RF-13 | Ranking de vendedores ordenável, ficha do vendedor, metas individuais e coletivas, comissões com estados | 1 |
| RF-14 | Indicadores de estoque de §6.4 (idade, faixas, giro, days supply, potencial) | 1 |
| RF-15 | CRM com clientes, leads, interações, funil, motivos de perda e detecção de duplicados | 2 |
| RF-16 | Test-drives e checklists de entrada/entrega | 2 |
| RF-17 | Vendas parceladas com parcelas e recebimentos parciais | 2 |
| RF-18 | Vendas compartilhadas e regras de comissão versionadas | 2 |
| RF-19 | Documentação do veículo com situação e alertas | 2 |
| RF-20 | Fluxo de caixa projetado | 2 |
| RF-21 | Central de relatórios de §5.9 | 3 |
| RF-22 | Alertas configuráveis, despesas fora do padrão, previsão de lucro do estoque, sazonalidade, simulador | 3 |
| RF-23 | Fechamento mensal | 3 |
| RF-24 | Exportação PDF e Excel | 4 |
| RF-25 | Pós-venda e garantias | 4 |
| RF-26 | Consulta avançada de auditoria | 4 |
| RF-27 | Troca de perfil da demonstração e restauração dos dados de demonstração | 0 |

### 14.2. Requisitos não funcionais

| ID | Requisito | Medida |
|---|---|---|
| RNF-01 | Consistência: todo número tem uma única implementação | Fórmulas só em `src/domain/metrics`; teste de reconciliação |
| RNF-02 | Rastreabilidade | Todo KPI abre a lista de registros de origem |
| RNF-03 | Precisão monetária | Inteiros em centavos; arredondamento só na exibição |
| RNF-04 | Reprodutibilidade | Seed determinístico; mesma base em qualquer máquina; data de referência fixa |
| RNF-05 | Desempenho | Carregamento inicial < 2,5 s (build de produção, notebook comum); troca de filtro < 200 ms; tabela de 5.000 linhas fluida (virtualização) |
| RNF-06 | Responsividade | Funcional em 390, 768, 1024 e 1440 px |
| RNF-07 | Acessibilidade | WCAG 2.1 AA nos fluxos principais; navegação por teclado |
| RNF-08 | Segurança | Permissões verificadas na camada de comandos; validação de entradas; sem `dangerouslySetInnerHTML` com dados; sem segredos |
| RNF-09 | Privacidade | Dados 100% fictícios, locais ao navegador; mascaramento e minimização (LGPD) |
| RNF-10 | Manutenibilidade | TypeScript estrito; domínio sem dependência de UI; camada de repositório substituível |
| RNF-11 | Testabilidade | Suíte executável com um comando; resultados documentados por fase |
| RNF-12 | Idioma e formato | Interface em português do Brasil; moeda R$, datas dd/mm/aaaa |
| RNF-13 | Honestidade dos números | Estimativas rotuladas como estimativas; nenhum "lucro líquido contábil" |

---

### Pontos que precisam da sua decisão

1. **Aprovar o plano** (ou indicar ajustes) para iniciar a Fase 0.
2. **Volume de clientes (~1.050)** muito acima da sugestão original (50–100), para manter a coerência com ~390 vendas e um funil realista. A alternativa seria uma loja bem menor (~8 vendas/mês, estoque ~15), fora da faixa de 40–60 veículos pedida.
3. **Pilha técnica** (React + TypeScript + Vite + ECharts). Alguma preferência diferente?
4. **Inicializar git** na pasta do projeto na Fase 0 (necessário para worktrees e histórico).
