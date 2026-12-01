import type { ISODate, Period } from "./types";

/** Utilitários de data puros, em UTC, sobre strings ISO (sem fuso: datas civis). */
export function toDate(d: ISODate): Date {
  return new Date(`${d.slice(0, 10)}T00:00:00Z`);
}

export function iso(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: ISODate, n: number): ISODate {
  const x = toDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
}

export function addMonths(d: ISODate, n: number): ISODate {
  const x = toDate(d);
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last));
  return iso(x);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
}

export function monthKey(d: ISODate): string {
  return d.slice(0, 7);
}

export function monthStart(d: ISODate): ISODate {
  return `${d.slice(0, 7)}-01`;
}

export function monthEnd(d: ISODate): ISODate {
  const x = toDate(monthStart(d));
  return iso(new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)));
}

export function inPeriod(d: ISODate | undefined, p: Period): boolean {
  if (!d) return false;
  const day = d.slice(0, 10);
  return day >= p.start && day <= p.end;
}

/** Lista de meses (AAAA-MM) de `count` meses terminando no mês de `end`. */
export function lastMonths(end: ISODate, count: number): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) out.push(monthKey(addMonths(monthStart(end), -i)));
  return out;
}

export function monthPeriod(month: string): Period {
  const start = `${month}-01`;
  return { start, end: monthEnd(start) };
}

export type PeriodPreset = "mes" | "trimestre" | "ano" | "12m";
export type CompareMode = "anterior" | "ano_anterior" | "nenhum";

export function presetPeriod(preset: PeriodPreset, ref: ISODate): Period {
  switch (preset) {
    case "mes":
      return { start: monthStart(ref), end: ref };
    case "trimestre": {
      const m = toDate(ref).getUTCMonth();
      const qStart = `${ref.slice(0, 4)}-${String(m - (m % 3) + 1).padStart(2, "0")}-01`;
      return { start: qStart, end: ref };
    }
    case "ano":
      return { start: `${ref.slice(0, 4)}-01-01`, end: ref };
    case "12m":
      return { start: monthStart(addMonths(ref, -11)), end: ref };
  }
}

/** Período de comparação com a mesma duração em dias. */
export function comparePeriod(p: Period, mode: CompareMode): Period | null {
  if (mode === "nenhum") return null;
  if (mode === "ano_anterior") return { start: addMonths(p.start, -12), end: addMonths(p.end, -12) };
  const len = daysBetween(p.start, p.end);
  // período anterior: se começa no dia 1, recua os mesmos meses-calendário
  if (p.start.endsWith("-01")) {
    const months = Math.max(1, Math.round((len + 1) / 30.4));
    const start = addMonths(p.start, -months);
    const end = addDays(start, len);
    return { start, end };
  }
  const end = addDays(p.start, -1);
  return { start: addDays(end, -len), end };
}
