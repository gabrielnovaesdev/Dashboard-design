import { Construction } from "lucide-react";
import { useLocation } from "react-router-dom";
import { NAV } from "@/components/layout/nav";
import { PeriodControl } from "@/components/layout/PeriodControl";
import { EmptyState, Panel, ViewHead } from "@/components/ui/glass";

/** Página provisória da Fase 0: a moldura e a navegação já funcionam; o conteúdo chega na fase indicada. */
export default function Placeholder({ phase = 1 }: { phase?: number }) {
  const { pathname } = useLocation();
  const item = NAV.find((n) => n.to !== "/" && pathname.startsWith(n.to));
  return (
    <>
      <ViewHead title={item?.label ?? "Página"} description={item?.description} actions={<PeriodControl />} />
      <Panel>
        <EmptyState title={`Disponível na Fase ${phase}`} icon={<Construction aria-hidden="true" />}>
          Este módulo está especificado em docs/planejamento.md §5 e será implementado na Fase {phase}.
        </EmptyState>
      </Panel>
    </>
  );
}
