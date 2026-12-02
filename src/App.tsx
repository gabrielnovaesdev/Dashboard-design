import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Link, RouterProvider, useRouteError } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState, Panel } from "@/components/ui/glass";

const VisaoGeral = lazy(() => import("@/pages/visao-geral/VisaoGeralPrevia"));
const Placeholder = lazy(() => import("@/pages/Placeholder"));
const Referencia = lazy(() => import("@/pages/referencia/Referencia"));

function Loading() {
  return (
    <div className="gd-stack" aria-busy="true" aria-live="polite">
      <span className="gd-sr">Carregando…</span>
      <div className="gd-metric-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="gd-metric" style={{ opacity: 0.5 }} />
        ))}
      </div>
    </div>
  );
}

const page = (node: ReactNode) => <Suspense fallback={<Loading />}>{node}</Suspense>;

function RouteError() {
  const err = useRouteError() as { status?: number } | undefined;
  return (
    <Panel>
      <EmptyState title={err?.status === 404 ? "Página não encontrada" : "Algo deu errado ao abrir esta tela"}>
        <Link className="gd-secondary" to="/">
          Voltar à visão geral
        </Link>
      </EmptyState>
    </Panel>
  );
}

const router = createBrowserRouter([
  { path: "/referencia", element: page(<Referencia />) },
  {
    path: "/",
    element: <AppShell />,
    errorElement: (
      <div className="gd-app" style={{ padding: 40 }}>
        <RouteError />
      </div>
    ),
    children: [
      { index: true, element: page(<VisaoGeral />) },
      ...["estoque", "compras", "preparacao", "vendas", "crm", "equipe", "financeiro", "relatorios"].map((p) => ({
        path: `${p}/*`,
        element: page(<Placeholder phase={["crm"].includes(p) ? 2 : p === "relatorios" ? 3 : 1} />),
      })),
      { path: "configuracoes/*", element: page(<Placeholder phase={1} />) },
      { path: "*", element: <RouteError /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
