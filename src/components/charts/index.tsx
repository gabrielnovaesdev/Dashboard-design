/**
 * Gráficos SVG no estilo da referência (DT-12): linha com área, barras (agrupadas/empilhadas), rosca e barras horizontais.
 * Cada ponto/coluna é focável e clicável (drill-down) e tem rótulo acessível.
 */
import { useId, useState, type CSSProperties } from "react";
import { Legend, Meter, type Tone } from "@/components/ui/glass";

type Point = [number, number];

function curve(points: Point[]) {
  return points.reduce((path, [x, y], index) => {
    if (index === 0) return `M ${x} ${y}`;
    const [px, py] = points[index - 1];
    const mid = (x + px) / 2;
    return `${path} C ${mid} ${py}, ${mid} ${y}, ${x} ${y}`;
  }, "");
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * exp;
}

const toneVar = (t: Tone) => (t === "ink" ? "var(--gd-graph-ink)" : t === "muted" ? "var(--gd-muted)" : `var(--gd-${t})`);

export interface Series {
  label: string;
  tone: Tone;
  values: number[];
  dashed?: boolean;
  area?: boolean;
}

export function LineChart({
  labels,
  series,
  format,
  axisFormat,
  height = 208,
  title,
  onSelect,
}: {
  labels: string[];
  series: Series[];
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  height?: number;
  title: string;
  onSelect?: (index: number) => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [active, setActive] = useState<number | null>(null);
  const width = 600;
  const all = series.flatMap((s) => s.values);
  // marcas redondas (passos 1–2–2,5–5): 4 intervalos
  const step = niceMax((Math.max(0, ...all) - Math.min(0, ...all)) / 4) || 1;
  const minV = Math.min(0, ...all) < 0 ? -Math.ceil(Math.abs(Math.min(...all)) / step) * step : 0;
  const maxV = minV + step * 4 >= Math.max(0, ...all) ? minV + step * 4 : minV + step * 5;
  const span = maxV - minV || 1;
  const y = (v: number) => height - ((v - minV) / span) * height;
  const x = (i: number) => (labels.length <= 1 ? width / 2 : (i * width) / (labels.length - 1));
  const nTicks = Math.round(span / step);
  const ticks = Array.from({ length: nTicks + 1 }, (_, i) => maxV - i * step);
  const af = axisFormat ?? format;
  const base = y(Math.max(0, minV));
  return (
    <figure aria-label={title} style={{ margin: 0 }}>
      <div className="gd-line-main">
        <div className="gd-chart-y" aria-hidden="true" style={{ height }}>
          {ticks.map((t, i) => (
            <span key={i}>{af(t)}</span>
          ))}
        </div>
        <div className="gd-line-plot" style={{ ["--gd-plot-h" as string]: `${height}px` } as CSSProperties} onMouseLeave={() => setActive(null)}>
          <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              {series.map((s, i) => (
                <linearGradient key={s.label} id={`${uid}-f${i}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={toneVar(s.tone)} stopOpacity=".28" />
                  <stop offset="1" stopColor={toneVar(s.tone)} stopOpacity=".02" />
                </linearGradient>
              ))}
            </defs>
            {ticks.map((_, i) => (
              <line className="gd-grid-line" key={i} x1="0" x2={width} y1={(height * i) / nTicks} y2={(height * i) / nTicks} />
            ))}
            {minV < 0 && <line className="gd-zero-line" x1="0" x2={width} y1={y(0)} y2={y(0)} />}
            <g className="gd-line-reveal">
              {series.map((s, i) => {
                const d = curve(s.values.map((v, j) => [x(j), y(v)] as Point));
                return (
                  <g key={s.label} data-tone={s.tone}>
                    {s.area && <path d={`${d} L ${x(s.values.length - 1)} ${base} L 0 ${base} Z`} fill={`url(#${uid}-f${i})`} />}
                    <path className={`gd-chart-path${s.dashed ? " dashed" : ""}`} d={d} />
                  </g>
                );
              })}
            </g>
            {active !== null && (
              <g>
                <line className="gd-line-cursor" x1={x(active)} x2={x(active)} y1="0" y2={height} />
                {series.map((s) => (
                  <circle key={s.label} cx={x(active)} cy={y(s.values[active] ?? 0)} r="4" fill={toneVar(s.tone)} />
                ))}
              </g>
            )}
          </svg>
          <div className="gd-chart-zones">
            {labels.map((label, i) => (
              <button
                type="button"
                key={label + i}
                aria-label={`${label}: ${series.map((s) => `${s.label} ${format(s.values[i] ?? 0)}`).join(", ")}`}
                aria-pressed={active === i}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onMouseEnter={() => setActive(i)}
                onClick={() => (onSelect ? onSelect(i) : setActive(i))}
              />
            ))}
          </div>
          {active !== null && (
            <div
              className="gd-line-tooltip"
              style={{ ["--gd-tooltip-x" as string]: `${labels.length <= 1 ? 50 : (active / (labels.length - 1)) * 100}%` } as CSSProperties}
            >
              <strong>{labels[active]}</strong>
              {series.map((s) => (
                <span key={s.label} data-tone={s.tone}>
                  <span style={{ display: "inline-flex", alignItems: "center" }}>
                    <i />
                    {s.label}
                  </span>
                  <b>{format(s.values[active] ?? 0)}</b>
                </span>
              ))}
              {onSelect && <small style={{ color: "var(--gd-muted)" }}>Clique para detalhar</small>}
            </div>
          )}
        </div>
      </div>
      <div className="gd-chart-axis" aria-hidden="true">
        {labels.map((l, i) => (
          <span key={l + i}>{l}</span>
        ))}
      </div>
    </figure>
  );
}

export function BarChart({
  labels,
  series,
  format,
  title,
  stacked,
  height = 190,
  onSelect,
  showLegend = true,
}: {
  labels: string[];
  series: { label: string; tone: Tone; values: number[]; hatch?: boolean }[];
  format: (v: number) => string;
  title: string;
  stacked?: boolean;
  height?: number;
  onSelect?: (index: number) => void;
  showLegend?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const totals = labels.map((_, i) =>
    stacked ? series.reduce((a, s) => a + Math.max(0, s.values[i] ?? 0), 0) : Math.max(0, ...series.map((s) => s.values[i] ?? 0)),
  );
  const max = Math.max(1, ...totals) * 1.1;
  return (
    <figure aria-label={title} style={{ margin: 0 }}>
      <div className="gd-chart-meta">
        {showLegend && <Legend entries={series.map((s) => ({ label: s.label, tone: s.tone }))} />}
        {active !== null && (
          <span className="gd-chart-readout">
            {labels[active]} · {series.map((s) => `${s.label} ${format(s.values[active] ?? 0)}`).join(" · ")}
          </span>
        )}
      </div>
      <div
        className="gd-bars"
        style={{ ["--gd-series-count" as string]: labels.length, ["--gd-plot-h" as string]: `${height}px` } as CSSProperties}
        onMouseLeave={() => setActive(null)}
      >
        {labels.map((label, i) => (
          <button
            type="button"
            className="gd-bar-col"
            key={label + i}
            aria-label={`${label}: ${series.map((s) => `${s.label} ${format(s.values[i] ?? 0)}`).join(", ")}`}
            aria-pressed={active === i}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onMouseEnter={() => setActive(i)}
            onClick={() => (onSelect ? onSelect(i) : setActive(i))}
          >
            <span className="gd-bar-track" aria-hidden="true">
              {stacked ? (
                <span className="gd-bar" style={{ height: `${(totals[i] / max) * 100}%` }}>
                  {[...series].reverse().map((s) => (
                    <i key={s.label} data-tone={s.tone} data-hatch={s.hatch} style={{ flexGrow: Math.max(0, s.values[i] ?? 0) }} />
                  ))}
                </span>
              ) : (
                series.map((s) => (
                  <span
                    key={s.label}
                    className={`gd-bar${series.length > 1 ? " pair" : ""}`}
                    style={{ height: `${(Math.max(0, s.values[i] ?? 0) / max) * 100}%` }}
                  >
                    <i data-tone={s.tone} data-hatch={s.hatch} style={{ flexGrow: 1 }} />
                  </span>
                ))
              )}
            </span>
            <span className="gd-bar-label" aria-hidden="true">
              {label}
            </span>
          </button>
        ))}
      </div>
    </figure>
  );
}

export function Donut({
  items,
  total,
  totalLabel,
  format,
  onSelect,
}: {
  items: { label: string; value: number; tone: Tone }[];
  total?: string;
  totalLabel: string;
  format: (v: number) => string;
  onSelect?: (index: number) => void;
}) {
  const maskId = `gd-ring-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [active, setActive] = useState<number | null>(null);
  const sum = items.reduce((a, b) => a + b.value, 0) || 1;
  const ratios = items.map((i) => (i.value / sum) * 100);
  return (
    <div className="gd-device">
      <div className="gd-device-ring">
        <svg viewBox="0 0 124 124" aria-hidden="true">
          <defs>
            <mask id={maskId}>
              <circle className="gd-donut-draw" cx="62" cy="62" r="47" fill="none" stroke="white" strokeWidth="15" pathLength="100" strokeDasharray="100 0" transform="rotate(-90 62 62)" />
            </mask>
          </defs>
          <circle cx="62" cy="62" r="47" fill="none" stroke="var(--gd-track)" strokeWidth="14" />
          <g mask={`url(#${maskId})`} transform="rotate(-90 62 62)">
            {ratios.map((ratio, index) => (
              <circle
                key={items[index].label}
                cx="62"
                cy="62"
                r="47"
                pathLength="100"
                fill="none"
                strokeWidth="14"
                data-tone={items[index].tone}
                className="gd-device-segment"
                data-muted={active !== null && index !== active}
                strokeDasharray={`${Math.max(0, ratio - 1.1)} 100`}
                strokeDashoffset={-ratios.slice(0, index).reduce((a, b) => a + b, 0)}
              />
            ))}
          </g>
        </svg>
        <div className="gd-device-total">
          <strong>{active === null ? (total ?? format(sum)) : format(items[active].value)}</strong>
          <span>{active === null ? totalLabel : items[active].label}</span>
        </div>
      </div>
      <div className="gd-device-list">
        {items.map((it, index) => (
          <button
            type="button"
            key={it.label}
            aria-pressed={active === index}
            aria-label={`${it.label}: ${format(it.value)} (${ratios[index].toFixed(0)}%)`}
            onMouseEnter={() => setActive(index)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
            onClick={() => (onSelect ? onSelect(index) : setActive(active === index ? null : index))}
          >
            <span>
              <i data-tone={it.tone} aria-hidden="true" />
              {it.label}
            </span>
            <span className="gd-mix-track" aria-hidden="true">
              <i className="gd-fill" data-tone={it.tone} style={{ width: `${ratios[index]}%` }} />
            </span>
            <strong>{format(it.value)}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

export function HBars({
  items,
  format,
  onSelect,
  max,
}: {
  items: { label: string; value: number; tone?: Tone; sub?: string }[];
  format: (v: number) => string;
  onSelect?: (index: number) => void;
  max?: number;
}) {
  const m = max ?? Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <div className="gd-hbars">
      {items.map((it, i) => {
        const content = (
          <>
            <span title={it.label}>{it.label}</span>
            <Meter value={Math.max(0, it.value)} max={m} label={it.label} tone={it.value < 0 ? "coral" : (it.tone ?? "copper")} />
            <strong>
              {format(it.value)}
              {it.sub && <small style={{ display: "block", color: "var(--gd-muted)", fontWeight: 700, fontSize: 10.5 }}>{it.sub}</small>}
            </strong>
          </>
        );
        return onSelect ? (
          <button key={it.label} type="button" className="gd-hbar" onClick={() => onSelect(i)}>
            {content}
          </button>
        ) : (
          <div key={it.label} className="gd-hbar">
            {content}
          </div>
        );
      })}
    </div>
  );
}
