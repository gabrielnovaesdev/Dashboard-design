/** Formatação pt-BR. Somente camada de UI (DT-06): o domínio trabalha em centavos. */
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const brl2 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
const brlCompact = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const num1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export const money = (cents: number) => brl.format(cents / 100);
export const money2 = (cents: number) => brl2.format(cents / 100);
export const moneyCompact = (cents: number) => brlCompact.format(cents / 100);
export const int = (n: number) => num.format(n);
export const dec = (n: number) => num1.format(n);
export const percent = (x: number | null | undefined, digits = 1) =>
  x === null || x === undefined || !Number.isFinite(x) ? "—" : `${(x * 100).toFixed(digits).replace(".", ",")}%`;

export function date(d?: string) {
  if (!d) return "—";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
}

export function dateTime(d?: string) {
  if (!d) return "—";
  return `${date(d)} ${d.slice(11, 16)}`;
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function monthLabel(key: string, withYear = false) {
  const [y, m] = key.split("-");
  return `${MONTHS[Number(m) - 1]}${withYear ? `/${y.slice(2)}` : ""}`;
}

/** Variação relativa entre atual e anterior. */
export function delta(cur: number, prev: number | null | undefined): number | null {
  if (prev === null || prev === undefined || prev === 0) return null;
  return (cur - prev) / Math.abs(prev);
}

export function deltaLabel(d: number | null) {
  if (d === null) return null;
  const sign = d > 0 ? "+" : d < 0 ? "−" : "";
  return `${sign}${Math.abs(d * 100).toFixed(1).replace(".", ",")}%`;
}

/** Mascaramento de dados pessoais em listagens (LGPD — minimização). */
export function maskPhone(p: string) {
  return p.replace(/(\(\d{2}\) )\d{4,5}(-\d{2})\d{2}/, "$1•••••$2••");
}
export function maskEmail(e: string) {
  const [u, d] = e.split("@");
  return d ? `${u.slice(0, 2)}•••@${d}` : e;
}

export function parseMoney(input: string): number | null {
  const clean = input.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
