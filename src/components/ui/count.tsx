import { dec, int, money, moneyCompact, percent } from "@/lib/format";

/** Formatos animáveis pelo contador da referência (GSAP lê data-gd-count + data-format). */
export const COUNT_FORMATS = {
  money: (v: number) => money(v),
  compact: (v: number) => moneyCompact(v),
  int: (v: number) => int(v),
  dec: (v: number) => dec(v),
  percent: (v: number) => percent(v),
  days: (v: number) => `${int(v)} d`,
} as const;

export type CountFormat = keyof typeof COUNT_FORMATS;

/** Número com animação de contagem na entrada (desligada com prefers-reduced-motion). */
export function Count({ value, format = "int" }: { value: number; format?: CountFormat }) {
  const text = COUNT_FORMATS[format](value);
  return (
    <>
      <span data-gd-count={value} data-format={format} aria-hidden="true">
        {text}
      </span>
      <span className="gd-sr">{text}</span>
    </>
  );
}
