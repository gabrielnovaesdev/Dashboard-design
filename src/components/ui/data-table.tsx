/**
 * Tabela profissional no estilo da referência: busca, ordenação, paginação, linha clicável,
 * rodapé com totais e cartões em telas pequenas.
 */
import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { EmptyState } from "./glass";

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** valor para ordenação/busca */
  value?: (row: T) => string | number | null | undefined;
  numeric?: boolean;
  footer?: ReactNode;
  /** exibe no cartão mobile (os 4 primeiros marcados) */
  card?: boolean;
  hideBelow?: number;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  searchPlaceholder = "Pesquisar",
  pageSize = 25,
  tools,
  initialSort,
  empty = "Nenhum registro encontrado.",
  caption,
  search = true,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  searchPlaceholder?: string;
  pageSize?: number;
  tools?: ReactNode;
  initialSort?: { id: string; desc?: boolean };
  empty?: string;
  caption: string;
  search?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ id: string; desc: boolean } | null>(initialSort ? { id: initialSort.id, desc: !!initialSort.desc } : null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(pageSize);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    const terms = q.split(/\s+/);
    return rows.filter((r) => {
      const hay = columns
        .map((c) => (c.value ? c.value(r) : ""))
        .join(" ")
        .toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [rows, query, columns]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.id === sort.id);
    if (!col?.value) return filtered;
    const get = col.value;
    return [...filtered].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va === vb) return 0;
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "pt-BR");
      return sort.desc ? -cmp : cmp;
    });
  }, [filtered, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(page, pages - 1);
  const visible = sorted.slice(current * size, current * size + size);
  const cardCols = columns.filter((c) => c.card).slice(0, 5);

  const toggle = (id: string) => {
    setPage(0);
    setSort((s) => (s?.id === id ? (s.desc ? null : { id, desc: true }) : { id, desc: false }));
  };

  return (
    <div>
      {(search || tools) && (
        <div className="gd-table-tools" style={{ marginBottom: 10 }}>
          {search && (
            <label className="gd-search">
              <Search aria-hidden="true" />
              <input
                type="search"
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </label>
          )}
          {tools}
          <span className="gd-note" style={{ marginInlineStart: "auto" }} aria-live="polite">
            {sorted.length} {sorted.length === 1 ? "registro" : "registros"}
          </span>
        </div>
      )}
      {sorted.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <>
          <div className={`gd-table-scroll${cardCols.length ? " cards-on-mobile" : ""}`}>
            <table>
              <caption className="gd-sr">{caption}</caption>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.id} scope="col" className={c.numeric ? "num" : undefined} aria-sort={sort?.id === c.id ? (sort.desc ? "descending" : "ascending") : undefined}>
                      {c.value ? (
                        <button type="button" onClick={() => toggle(c.id)}>
                          {c.header}
                          {sort?.id === c.id ? sort.desc ? <ArrowDown aria-hidden="true" /> : <ArrowUp aria-hidden="true" /> : <ArrowUpDown aria-hidden="true" style={{ opacity: 0.4 }} />}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr
                    key={rowKey(r)}
                    data-clickable={!!onRowClick}
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onRowClick(r);
                            }
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                  >
                    {columns.map((c) => (
                      <td key={c.id} className={c.numeric ? "num" : undefined}>
                        {c.cell(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {columns.some((c) => c.footer !== undefined) && (
                <tfoot>
                  <tr>
                    {columns.map((c) => (
                      <td key={c.id} className={c.numeric ? "num" : undefined}>
                        {c.footer}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {cardCols.length > 0 && (
            <div className="gd-cards">
              {visible.map((r) => {
                const inner = cardCols.map((c, i) => (
                  <div key={c.id}>
                    <span>{i === 0 ? "" : c.header}</span>
                    <span style={i === 0 ? { fontWeight: 820 } : undefined}>{c.cell(r)}</span>
                  </div>
                ));
                return onRowClick ? (
                  <button type="button" key={rowKey(r)} className="gd-card-row" onClick={() => onRowClick(r)}>
                    {inner}
                  </button>
                ) : (
                  <div key={rowKey(r)} className="gd-card-row">
                    {inner}
                  </div>
                );
              })}
            </div>
          )}
          {sorted.length > Math.min(size, 10) && (
            <div className="gd-pager">
              <div>
                <label className="gd-filter">
                  <select aria-label="Linhas por página" value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>
                    {[10, 25, 50, 100].map((n) => (
                      <option key={n} value={n}>{n} por página</option>
                    ))}
                  </select>
                </label>
              </div>
              <div>
                <span>
                  Página {current + 1} de {pages}
                </span>
                <button type="button" className="gd-icon-button sm" aria-label="Página anterior" disabled={current === 0} onClick={() => setPage(current - 1)}>
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button type="button" className="gd-icon-button sm" aria-label="Próxima página" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
