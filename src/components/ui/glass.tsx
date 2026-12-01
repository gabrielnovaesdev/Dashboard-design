/**
 * Primitivos de interface derivados do layout de referência (glassy-dashboard.tsx).
 * Mesmas classes `gd-*`, generalizados para dados da revenda e drill-down.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Inbox, Minus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { deltaLabel } from "@/lib/format";

export type Tone = "ink" | "coral" | "teal" | "ochre" | "copper" | "muted";

export function Panel({
  title,
  subtitle,
  action,
  className = "",
  children,
  flush,
  id,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
  flush?: boolean;
  id?: string;
}) {
  const hid = useId();
  return (
    <section className={cn("gd-panel", flush && "flush", className)} data-gd-enter aria-labelledby={title ? hid : undefined} id={id}>
      {(title || action) && (
        <header className="gd-panel-head">
          <div>
            {title && <h2 id={hid}>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** Variação vs período de comparação. `goodWhenUp=false` para custos/idade (queda é boa). */
export function Delta({ value, goodWhenUp = true, suffix }: { value: number | null; goodWhenUp?: boolean; suffix?: string }) {
  if (value === null)
    return (
      <span className="gd-delta" data-neutral="true">
        <Minus aria-hidden="true" />
        sem base
      </span>
    );
  const up = value > 0;
  const good = value === 0 ? true : up === goodWhenUp;
  return (
    <span className="gd-delta" data-attention={!good}>
      {up ? <ArrowUpRight aria-hidden="true" /> : <ArrowDownRight aria-hidden="true" />}
      {deltaLabel(value)}
      {suffix}
    </span>
  );
}

export function Metric({
  title,
  icon,
  value,
  caption,
  delta,
  goodWhenUp,
  tone,
  to,
  onClick,
  compact,
  hint,
}: {
  title: string;
  icon?: ReactNode;
  value: ReactNode;
  caption?: ReactNode;
  delta?: number | null;
  goodWhenUp?: boolean;
  tone?: "feature";
  to?: string;
  onClick?: () => void;
  compact?: boolean;
  hint?: string;
}) {
  const body = (
    <>
      <div className="gd-metric-head">
        <span>{title}</span>
        {icon && (
          <span className="gd-metric-icon" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <strong className="gd-metric-value">{value}</strong>
      <div className="gd-metric-caption">
        {delta !== undefined && <Delta value={delta} goodWhenUp={goodWhenUp} />}
        {caption && <span>{caption}</span>}
      </div>
    </>
  );
  const cls = cn("gd-metric", compact && "compact");
  if (to)
    return (
      <Link className={cls} data-tone={tone} to={to} data-gd-enter aria-label={hint ? `${title}: ${hint}` : undefined}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" className={cls} data-tone={tone} onClick={onClick} data-gd-enter aria-label={hint ? `${title}: ${hint}` : undefined}>
        {body}
      </button>
    );
  return (
    <article className={cls} data-tone={tone} data-gd-enter>
      {body}
    </article>
  );
}

export function Badge({ tone = "ink", children, icon }: { tone?: Tone; children: ReactNode; icon?: ReactNode }) {
  return (
    <span className="gd-status" data-state={tone}>
      {icon ?? <i aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Legend({ entries }: { entries: { label: string; tone: Tone; kind?: "dot" | "line" | "dash" }[] }) {
  return (
    <div className="gd-legend">
      {entries.map(({ label, tone, kind }) => (
        <span key={label}>
          <i data-tone={tone} className={kind === "line" ? "line" : kind === "dash" ? "dash" : undefined} aria-hidden="true" />
          {label}
        </span>
      ))}
    </div>
  );
}

export function ViewHead({
  title,
  description,
  actions,
  crumbs,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  crumbs?: { label: string; to?: string }[];
}) {
  return (
    <header className="gd-view-head">
      <div>
        {crumbs && (
          <nav className="gd-crumbs" aria-label="Trilha">
            {crumbs.map((c, i) => (
              <span key={c.label} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
                {i < crumbs.length - 1 && <ChevronRight size={12} aria-hidden="true" />}
              </span>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="gd-view-actions">{actions}</div>}
    </header>
  );
}

export function EmptyState({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="gd-empty-state" role="status">
      {icon ?? <Inbox aria-hidden="true" />}
      <strong>{title}</strong>
      {children && <span>{children}</span>}
    </div>
  );
}

/** Diálogo nativo (foco contido, Esc fecha) no estilo da referência. */
export function Dialog({
  title,
  children,
  close,
  wide,
  drawer,
  footer,
}: {
  title: ReactNode;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  drawer?: boolean;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.querySelector<HTMLElement>("input, select, textarea")?.focus();
  }, []);
  return (
    <dialog
      className={cn("gd-dialog", wide && "wide", drawer && "gd-drawer")}
      ref={ref}
      aria-labelledby={label}
      onClose={close}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section className="gd-dialog-inner">
        <header>
          <h2 id={label}>{title}</h2>
          <button type="button" className="gd-icon-button sm" aria-label="Fechar" onClick={close}>
            <X aria-hidden="true" />
          </button>
        </header>
        {children}
        {footer && <footer>{footer}</footer>}
      </section>
    </dialog>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="gd-field" data-invalid={!!error}>
      <span>{label}</span>
      {children}
      {(error || hint) && <small role={error ? "alert" : undefined}>{error ?? hint}</small>}
    </label>
  );
}

export function Tabs({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: string; label: string; icon?: ReactNode; count?: number }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <div className="gd-tabs" role="tablist" aria-label={label}>
      {items.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}>
          {t.icon}
          {t.label}
          {t.count !== undefined && <span style={{ opacity: 0.7 }}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Meter({ value, max, label, tone = "teal" }: { value: number; max: number; label: string; tone?: Tone }) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <span
      className="gd-capacity-track"
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      data-tone={tone}
    >
      <span className="gd-fill" style={{ width: `${ratio * 100}%` }} />
    </span>
  );
}

export function Avatar({ name, hue = 24, size }: { name: string; hue?: number; size?: "sm" | "lg" }) {
  const initials = name
    .split(" ")
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
  return (
    <span className={cn("gd-avatar", size)} style={{ ["--h" as string]: hue }} aria-hidden="true">
      {initials}
    </span>
  );
}

/** Silhueta ilustrativa por categoria (sem fotos de veículos reais). */
export function CarArt({ category }: { category: string }) {
  const tall = category === "SUV" || category === "Picape" || category === "Utilitário";
  const bed = category === "Picape";
  const body = bed
    ? "M14 62v-14l14-4 22-18h52l10 18h70v18H14Z"
    : tall
      ? "M14 62V46l16-6 24-20h70l26 20 30 4v18H14Z"
      : category === "Esportivo"
        ? "M10 62V52l28-8 30-16h52l32 16 38 6v12H10Z"
        : "M14 62V50l22-8 24-18h62l26 18 38 6v14H14Z";
  return (
    <div className="gd-car-art" aria-hidden="true">
      <svg viewBox="0 0 200 90" fill="none">
        <ellipse cx="100" cy="80" rx="88" ry="5" fill="currentColor" opacity=".12" />
        <path d={body} fill="currentColor" opacity=".9" />
        <path d={tall ? "M62 24h56l18 16H52Z" : "M66 28h52l16 14H54Z"} fill="var(--gd-surface)" opacity=".55" />
        <circle cx="50" cy="64" r="11" fill="var(--gd-surface)" stroke="currentColor" strokeWidth="5" />
        <circle cx="150" cy="64" r="11" fill="var(--gd-surface)" stroke="currentColor" strokeWidth="5" />
        <rect x="170" y="50" width="12" height="4" rx="2" fill="var(--gd-copper)" />
      </svg>
    </div>
  );
}
