import { useNavigate } from "react-router-dom";
import { Banknote, CarFront, Gauge, TrendingUp } from "lucide-react";
import { usePeriods, useMetric } from "@/app/selectors";
import { useStore } from "@/app/store";
import { lastMonths } from "@/domain/dates";
import { dre, dreByMonth } from "@/domain/metrics/finance";
import { inventorySummary } from "@/domain/metrics/operations";
import { STATUS_LABEL } from "@/domain/status";
import type { VehicleStatus } from "@/domain/types";
import { BarChart, Donut } from "@/components/charts";
import { Count } from "@/components/ui/count";
import { Metric, Panel, ViewHead, type Tone } from "@/components/ui/glass";
import { PeriodControl } from "@/components/layout/PeriodControl";
import { delta, int, monthLabel, moneyCompact, percent } from "@/lib/format";

const NBSP = String.fromCharCode(160);

const STATUS_TONE:Partial<Record<VehicleStatus, Tone>> = {
  disponivel: "teal",
  reservado: "ink",
  em_preparacao: "ochre",
  em_manutencao: "copper",
  aguardando_documentacao: "muted",
};

/**
 * Prévia da Fase 0: valida a moldura, os gráficos e a ligação com o domínio usando métricas reais da base.
 * O dashboard executivo completo (§5.1) é entregue na Fase 1.
 */
export default function VisaoGeralPrevia() {
  const navigate = useNavigate();
  const { period, previous } = usePeriods();
  const ref = useStore((s) => s.ds.params.referenceDate);
  const cur = useMetric((ds) => dre(ds, period), [period]);
  const prev = useMetric((ds) => (previous ? dre(ds, previous) : null), [previous]);
  const inv = useMetric((ds) => inventorySummary(ds));
  const months = lastMonths(ref, 13);
  const cmpLabel = previous ? `vs ${monthLabel(previous.start.slice(0, 7), true)}${previous.start.slice(0, 7) !== previous.end.slice(0, 7) ? `–${monthLabel(previous.end.slice(0, 7), true)}` : ""}` : "sem comparação";
  const series = useMetric((ds) => dreByMonth(ds, months), [ref]);
  const byStatus = [...inv.byStatus.entries()].map(([st, n]) => ({ label: STATUS_LABEL[st as VehicleStatus], value: n, tone: STATUS_TONE[st as VehicleStatus] ?? "ink" }));

  return (
    <>
      <ViewHead
        title="Visão geral"
        description="Prévia da Fase 0 com números reais da base fictícia."
        actions={<PeriodControl />}
      />
      <div className="gd-stack">
        <div className="gd-metric-grid">
          <Metric title="Faturamento bruto" icon={<Banknote />} tone="feature" value={<Count value={cur.grossRevenue} format="compact" />} delta={delta(cur.grossRevenue, prev?.grossRevenue)} caption={cmpLabel} />
          <Metric title="Lucro bruto" icon={<TrendingUp />} value={<Count value={cur.grossProfit} format="compact" />} delta={delta(cur.grossProfit, prev?.grossProfit)} caption={`margem ${percent(cur.grossMargin)}`} />
          <Metric title="Veículos vendidos" icon={<Gauge />} value={<Count value={cur.unitsSold} />} delta={delta(cur.unitsSold, prev?.unitsSold)} caption="vendas válidas" />
          <Metric title="Investido em estoque" icon={<CarFront />} value={<Count value={inv.invested} format="compact" />} caption={`${int(inv.count)} veículos · idade média ${int(inv.avgAge)}${NBSP}d`} onClick={() => navigate("/estoque")} />
        </div>
        <div className="gd-grid-main">
          <Panel title="Faturamento e lucro bruto" subtitle="Últimos 13 meses, por competência · topo hachurado = lucro bruto">
            <BarChart
              title="Faturamento por mês, dividido em custos e deduções e lucro bruto"
              stacked
              height={220}
              labels={months.map((m) => monthLabel(m))}
              series={[
                { label: "Custos e deduções", tone: "ink", values: series.map((d) => d.grossRevenue - d.cancellations - d.grossProfit) },
                { label: "Lucro bruto", tone: "teal", hatch: true, values: series.map((d) => d.grossProfit) },
              ]}
              format={moneyCompact}
            />
          </Panel>
          <Panel title="Estoque por situação" subtitle="Na data de referência">
            <Donut items={byStatus} totalLabel="em estoque" format={(v) => int(v)} />
          </Panel>
        </div>
      </div>
    </>
  );
}
