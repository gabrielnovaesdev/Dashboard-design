/**
 * Seletores: ponte entre a UI e as métricas do domínio. A UI nunca calcula KPI (CLAUDE.md, regra 1).
 */
import { useMemo } from "react";
import { comparePeriod, presetPeriod, type PeriodPreset } from "@/domain/dates";
import { can, type Action } from "@/domain/permissions";
import type { Period } from "@/domain/types";
import { useStore } from "./store";

export function usePeriods(): { period: Period; previous: Period | null; preset: PeriodPreset; label: string } {
  const ref = useStore((s) => s.ds.params.referenceDate);
  const preset = useStore((s) => s.preset);
  const compare = useStore((s) => s.compare);
  return useMemo(() => {
    const period = presetPeriod(preset, ref);
    return {
      period,
      previous: comparePeriod(period, compare),
      preset,
      label: { mes: "Mês atual", trimestre: "Trimestre", ano: "Ano", "12m": "Últimos 12 meses" }[preset],
    };
  }, [ref, preset, compare]);
}

export function useCan(action: Action): boolean {
  const role = useStore((s) => s.user.role);
  return can(role, action);
}

/** Memoiza um cálculo do domínio sobre o DataSet atual. */
export function useMetric<T>(fn: (ds: ReturnType<typeof useStore.getState>["ds"]) => T, deps: unknown[] = []): T {
  const ds = useStore((s) => s.ds);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => fn(ds), [ds, ...deps]);
}
