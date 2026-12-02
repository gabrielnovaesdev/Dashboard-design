import { useStore } from "@/app/store";
import type { CompareMode, PeriodPreset } from "@/domain/dates";

const PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: "mes", label: "Mês" },
  { id: "trimestre", label: "Trimestre" },
  { id: "ano", label: "Ano" },
  { id: "12m", label: "12 meses" },
];

/** Filtro global de período (pílulas da referência) + modo de comparação. Afeta todas as páginas. */
export function PeriodControl({ compare = true }: { compare?: boolean }) {
  const preset = useStore((s) => s.preset);
  const setPreset = useStore((s) => s.setPreset);
  const mode = useStore((s) => s.compare);
  const setCompare = useStore((s) => s.setCompare);
  return (
    <>
      <div className="gd-period" role="group" aria-label="Período global">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => setPreset(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      {compare && (
        <label className="gd-filter">
          <select aria-label="Comparar com" value={mode} onChange={(e) => setCompare(e.target.value as CompareMode)}>
            <option value="anterior">vs período anterior</option>
            <option value="ano_anterior">vs ano anterior</option>
            <option value="nenhum">sem comparação</option>
          </select>
        </label>
      )}
    </>
  );
}
