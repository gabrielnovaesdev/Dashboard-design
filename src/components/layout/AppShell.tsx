/**
 * Moldura da aplicação no estilo da referência: cena com foto, barra superior em pílula,
 * palco de vidro, dock lateral (desktop) e inferior (celular), pesquisa global, alertas e perfil.
 */
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CarFront,
  CheckCircle2,
  ChevronRight,
  Ellipsis,
  Moon,
  Search,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useStore } from "@/app/store";
import { alerts as computeAlerts } from "@/domain/metrics/operations";
import { ROLE_LABEL } from "@/domain/permissions";
import { STATUS_LABEL } from "@/domain/status";
import { Avatar, Badge, Dialog } from "@/components/ui/glass";
import { COUNT_FORMATS, type CountFormat } from "@/components/ui/count";
import { navFor, type NavItem } from "./nav";

gsap.registerPlugin(useGSAP);

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

function isActive(item: NavItem, path: string) {
  return item.to === "/" ? path === "/" : path === item.to || path.startsWith(`${item.to}/`);
}

function Dock({ items, side, onMore }: { items: NavItem[]; side?: boolean; onMore?: () => void }) {
  const nav = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const container = nav.current;
    const indicator = marker.current;
    if (!container || !indicator) return;
    const adjust = () => {
      const current = container.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current) {
        indicator.dataset.ready = "false";
        indicator.style.visibility = "hidden";
        return;
      }
      indicator.style.visibility = "";
      indicator.style.width = `${current.offsetWidth}px`;
      indicator.style.height = `${current.offsetHeight}px`;
      indicator.style.transform = `translate(${current.offsetLeft}px, ${current.offsetTop}px)`;
      indicator.dataset.ready = "true";
    };
    const observer = new ResizeObserver(adjust);
    observer.observe(container);
    adjust();
    return () => observer.disconnect();
  }, [pathname, items.length]);

  const go = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    navigate(to);
  };

  return (
    <nav ref={nav} className={side ? "gd-dock gd-dock-side" : "gd-dock gd-dock-bottom"} aria-label={side ? "Módulos" : "Atalhos"}>
      <span ref={marker} className="gd-dock-indicator" aria-hidden="true" />
      {items.map(({ to, label, short, icon: Icon }) => (
        <a href={to} key={to} aria-label={label} aria-current={isActive({ to } as NavItem, pathname) ? "page" : undefined} onClick={(e) => go(e, to)}>
          <Icon aria-hidden="true" />
          <span className="gd-dock-short" aria-hidden="true">
            {short}
          </span>
          {side && (
            <span className="gd-dock-tip" aria-hidden="true">
              {label}
            </span>
          )}
        </a>
      ))}
      {onMore && (
        <button type="button" aria-label="Mais módulos" onClick={onMore}>
          <Ellipsis aria-hidden="true" />
          <span className="gd-dock-short" aria-hidden="true">
            Mais
          </span>
        </button>
      )}
    </nav>
  );
}

function GlobalSearch({ close, items }: { close: () => void; items: NavItem[] }) {
  const ds = useStore((s) => s.ds);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const match = (text: string) => terms.every((t) => text.toLowerCase().includes(t));
  const pages = items.filter((n) => match(`${n.label} ${n.description}`));
  const vehicles = terms.length
    ? ds.vehicles.filter((v) => match(`${v.plate} ${v.brand} ${v.model} ${v.version} ${v.yearModel} ${v.stockCode}`)).slice(0, 6)
    : [];
  const sellers = terms.length ? ds.sellers.filter((s) => match(s.name)).slice(0, 4) : [];
  const customers = terms.length ? ds.customers.filter((c) => !c.anonymized && match(c.name)).slice(0, 4) : [];
  const go = (to: string) => {
    close();
    navigate(to);
  };
  const none = terms.length > 0 && !pages.length && !vehicles.length && !sellers.length && !customers.length;
  return (
    <Dialog title="Pesquisar" close={close}>
      <label className="gd-search gd-command-input">
        <Search aria-hidden="true" />
        <input type="search" aria-label="Pesquisar placa, modelo, cliente, vendedor ou tela" placeholder="Placa, modelo, cliente, vendedor ou tela" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="gd-quick-list">
        {vehicles.length > 0 && <p className="gd-quick-group">Veículos</p>}
        {vehicles.map((v) => (
          <button key={v.id} type="button" onClick={() => go(`/estoque/${v.id}`)}>
            <CarFront aria-hidden="true" />
            <div>
              <strong>
                {v.brand} {v.model} {v.yearModel}
              </strong>
              <small>
                {v.plate} · {STATUS_LABEL[v.status]}
              </small>
            </div>
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
        {customers.length > 0 && <p className="gd-quick-group">Clientes</p>}
        {customers.map((c) => (
          <button key={c.id} type="button" onClick={() => go(`/crm/clientes/${c.id}`)}>
            <UserRound aria-hidden="true" />
            <div>
              <strong>{c.name}</strong>
              <small>{c.city}</small>
            </div>
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
        {sellers.length > 0 && <p className="gd-quick-group">Vendedores</p>}
        {sellers.map((s) => (
          <button key={s.id} type="button" onClick={() => go(`/equipe/${s.id}`)}>
            <UserRound aria-hidden="true" />
            <div>
              <strong>{s.name}</strong>
              <small>{s.terminatedAt ? "Desligado" : "Ativo"}</small>
            </div>
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
        {pages.length > 0 && <p className="gd-quick-group">Telas</p>}
        {pages.map(({ to, label, description, icon: Icon }) => (
          <button key={to} type="button" onClick={() => go(to)}>
            <Icon aria-hidden="true" />
            <div>
              <strong>{label}</strong>
              <small>{description}</small>
            </div>
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
        {none && (
          <p className="gd-empty" role="status">
            Nada encontrado para “{query}”.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function Notifications({ close }: { close: () => void }) {
  const ds = useStore((s) => s.ds);
  const navigate = useNavigate();
  const list = useMemo(() => computeAlerts(ds), [ds]);
  return (
    <Dialog title="Alertas gerenciais" close={close}>
      <div className="gd-quick-list">
        {list.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => {
              close();
              navigate(a.link);
            }}
          >
            <AlertTriangle aria-hidden="true" style={{ color: a.severity === "alta" ? "var(--gd-coral)" : a.severity === "media" ? "var(--gd-ochre)" : "var(--gd-muted)" }} />
            <div>
              <strong>{a.title}</strong>
              <small>{a.detail}</small>
            </div>
            <Badge tone={a.severity === "alta" ? "coral" : a.severity === "media" ? "ochre" : "ink"}>{a.severity === "alta" ? "Alta" : a.severity === "media" ? "Média" : "Baixa"}</Badge>
          </button>
        ))}
        {list.length === 0 && <p className="gd-empty">Nenhum alerta no momento.</p>}
      </div>
    </Dialog>
  );
}

function ProfileDialog({ close }: { close: () => void }) {
  const users = useStore((s) => s.ds.users);
  const user = useStore((s) => s.user);
  const setUser = useStore((s) => s.setUser);
  return (
    <Dialog title="Perfil da demonstração" close={close}>
      <p className="gd-note" style={{ marginBottom: 10 }}>
        Autenticação simulada: escolha um perfil para ver o sistema com as permissões dele. As regras são aplicadas também nas operações, não só na tela.
      </p>
      <div className="gd-quick-list">
        {users.map((u) => (
          <button
            key={u.id}
            type="button"
            data-active={u.id === user.id}
            aria-pressed={u.id === user.id}
            onClick={() => {
              setUser(u.id);
              close();
            }}
          >
            <Avatar name={u.name} size="sm" hue={u.sellerId ? Number(u.sellerId.slice(4)) * 37 : 24} />
            <div>
              <strong>{u.name}</strong>
              <small>{ROLE_LABEL[u.role]}</small>
            </div>
            {u.id === user.id && <CheckCircle2 aria-hidden="true" style={{ color: "var(--gd-teal)" }} />}
          </button>
        ))}
      </div>
    </Dialog>
  );
}

function MoreDialog({ close, items }: { close: () => void; items: NavItem[] }) {
  const navigate = useNavigate();
  return (
    <Dialog title="Módulos" close={close}>
      <div className="gd-quick-list">
        {items.map(({ to, label, description, icon: Icon }) => (
          <button
            key={to}
            type="button"
            onClick={() => {
              close();
              navigate(to);
            }}
          >
            <Icon aria-hidden="true" />
            <div>
              <strong>{label}</strong>
              <small>{description}</small>
            </div>
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
      </div>
    </Dialog>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismiss);
  return (
    <div className="gd-toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="gd-toast" data-kind={t.kind}>
          {t.kind === "sucesso" ? <CheckCircle2 aria-hidden="true" /> : <AlertTriangle aria-hidden="true" />}
          <span>{t.text}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => dismiss(t.id)}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

const PROMPTS: Record<string, string> = {
  "/": "Quais veículos estão parados há mais tempo?",
  "/estoque": "Buscar por placa, modelo ou ano…",
  "/vendas": "Encontrar uma venda ou cliente…",
  "/financeiro": "Onde estou perdendo margem?",
  "/crm": "Encontrar um cliente…",
  "/equipe": "Quem gerou mais lucro no mês?",
};

export function AppShell() {
  const ds = useStore((s) => s.ds);
  const user = useStore((s) => s.user);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const { pathname } = useLocation();
  const [modal, setModal] = useState<"search" | "alerts" | "profile" | "more" | null>(null);
  const [seenAlerts, setSeenAlerts] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const items = navFor(user.role);
  const alertCount = useMemo(() => computeAlerts(ds).filter((a) => a.severity === "alta").length, [ds]);
  const base = `/${pathname.split("/")[1] ?? ""}`;
  const prompt = PROMPTS[base] ?? "Pesquisar placa, cliente, vendedor ou tela…";
  const mobileItems = items.filter((i) => i.mobile).slice(0, 4);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModal("search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    scrollArea.current?.scrollTo({ top: 0 });
  }, [pathname]);

  // Animação de entrada e contadores, como na referência (desligada com prefers-reduced-motion).
  useGSAP(
    () => {
      const layer = content.current;
      if (!layer) return;
      const counts = layer.querySelectorAll<HTMLElement>("[data-gd-count]");
      if (reduced) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.fromTo(layer, { opacity: 0.55, filter: "blur(5px)" }, { opacity: 1, filter: "blur(0px)", clearProps: "opacity,filter", duration: 0.32 }, 0);
      const enter = layer.querySelectorAll("[data-gd-enter]");
      if (enter.length) tl.from(enter, { y: 16, opacity: 0, stagger: 0.035, duration: 0.46, clearProps: "transform,opacity" }, 0.03);
      const bars = layer.querySelectorAll(".gd-bar");
      if (bars.length) tl.from(bars, { scaleY: 0, stagger: 0.012, duration: 0.42, clearProps: "transform" }, 0.15);
      const lines = layer.querySelectorAll(".gd-line-reveal");
      if (lines.length) tl.fromTo(lines, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.74, clearProps: "clipPath" }, 0.12);
      const rings = layer.querySelectorAll(".gd-donut-draw");
      if (rings.length) tl.fromTo(rings, { attr: { "stroke-dasharray": "0 100" } }, { attr: { "stroke-dasharray": "100 0" }, duration: 0.76 }, 0.14);
      const fills = layer.querySelectorAll(".gd-fill");
      if (fills.length) tl.from(fills, { scaleX: 0, duration: 0.55, stagger: 0.02, clearProps: "transform" }, 0.16);
      counts.forEach((el, i) => {
        const value = Number(el.dataset.gdCount);
        const fmt = COUNT_FORMATS[(el.dataset.format as CountFormat) ?? "int"] ?? COUNT_FORMATS.int;
        const counter = { value: 0 };
        tl.to(counter, { value, duration: 0.75, onUpdate: () => { el.textContent = fmt(counter.value); }, onComplete: () => { el.textContent = fmt(value); } }, 0.08 + i * 0.015);
      });
    },
    { scope: content, dependencies: [pathname, reduced], revertOnUpdate: true },
  );

  return (
    <div className="gd-app" data-theme={theme} ref={root}>
      <a className="gd-skip" href="#conteudo">
        Ir para o conteúdo
      </a>
      <picture>
        <source media="(max-width: 760px)" srcSet="/images/fundo-revenda-mobile.jpg" />
        <img className="gd-background" src="/images/fundo-revenda.jpg" alt="" aria-hidden="true" fetchPriority="high" />
      </picture>
      <div className="gd-surround">
        <header className="gd-top">
          <Link to="/" className="gd-brand" aria-label="RevendaOS — Visão geral">
            <span className="gd-logo" aria-hidden="true">
              <svg viewBox="0 0 28 28" fill="none">
                <path d="M4 17.5 6.3 12c.5-1.1 1.5-1.8 2.7-1.8h10c1.2 0 2.2.7 2.7 1.8l2.3 5.5v3.7c0 .6-.4 1-1 1h-1.6a1 1 0 0 1-1-1v-.7H7.6v.7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" fill="currentColor" />
                <circle cx="8.6" cy="17" r="1.4" fill="#15181d" />
                <circle cx="19.4" cy="17" r="1.4" fill="#15181d" />
              </svg>
            </span>
            <div>
              <strong>REVENDAOS</strong>
              <small>Revenda Demonstração · dados fictícios</small>
            </div>
          </Link>
          <button type="button" className="gd-ask" aria-label="Pesquisa global (Ctrl+K)" onClick={() => setModal("search")}>
            <span className="gd-orb" aria-hidden="true" />
            <span className="gd-prompt" key={base}>
              {prompt}
            </span>
            <span className="gd-kbd" aria-hidden="true">
              <kbd>Ctrl</kbd>
              <kbd>K</kbd>
            </span>
          </button>
          <div className="gd-top-actions">
            <button
              type="button"
              className="gd-icon-button"
              title={theme === "light" ? "Tema escuro" : "Tema claro"}
              aria-label={theme === "light" ? "Mudar para tema escuro" : "Mudar para tema claro"}
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="gd-icon-button gd-notices"
              aria-label={`Alertas gerenciais${alertCount ? ` (${alertCount} de prioridade alta)` : ""}`}
              onClick={() => {
                setSeenAlerts(true);
                setModal("alerts");
              }}
            >
              <Bell aria-hidden="true" />
              {!seenAlerts && alertCount > 0 && <i aria-hidden="true" />}
            </button>
            <button type="button" className="gd-profile" aria-label={`Perfil: ${user.name}, ${ROLE_LABEL[user.role]}. Trocar perfil`} onClick={() => setModal("profile")}>
              <Avatar name={user.name} size="sm" hue={user.sellerId ? Number(user.sellerId.slice(4)) * 37 : 24} />
              <span>
                <strong>{user.name.split(" (")[0]}</strong>
                <small>{ROLE_LABEL[user.role]}</small>
              </span>
            </button>
          </div>
        </header>

        <div className="gd-stage-wrap">
          <Dock items={items} side />
          <main className="gd-stage" id="conteudo" tabIndex={-1}>
            <div className="gd-stage-scroll" ref={scrollArea}>
              <div className="gd-content" ref={content} key={pathname}>
                <Outlet />
              </div>
            </div>
          </main>
          <Dock items={mobileItems} onMore={() => setModal("more")} />
        </div>
        <footer className="gd-footer">
          <span>Projeto de estudo · todos os dados são fictícios · data de referência {ds.params.referenceDate.split("-").reverse().join("/")}</span>
          <a href="https://unsplash.com/photos/ccgjEBvHTIU" target="_blank" rel="noreferrer">
            Foto: Dextar Studio / Unsplash
            <ArrowUpRight aria-hidden="true" />
          </a>
        </footer>
      </div>

      {modal === "search" && <GlobalSearch close={() => setModal(null)} items={items} />}
      {modal === "alerts" && <Notifications close={() => setModal(null)} />}
      {modal === "profile" && <ProfileDialog close={() => setModal(null)} />}
      {modal === "more" && <MoreDialog close={() => setModal(null)} items={items} />}
      <Toasts />
    </div>
  );
}
