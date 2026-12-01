/**
 * Store da aplicação (Zustand). Guarda o DataSet imutável, o usuário da demonstração e os filtros globais.
 * Alterações de dados só via `run(comando)`, que chama a camada de domínio.
 */
import { create } from "zustand";
import { generateDataSet } from "@/data/seed";
import { DomainError, type Ctx } from "@/domain/commands";
import type { CompareMode, PeriodPreset } from "@/domain/dates";
import type { DataSet, User } from "@/domain/types";

const STORAGE_KEY = "revendaos:dados:v1";
const PREFS_KEY = "revendaos:prefs:v1";
export const SEED_VERSION = "2026-12-01.1";

interface Prefs {
  userId: string;
  theme: "light" | "dark";
  preset: PeriodPreset;
  compare: CompareMode;
}

function loadPrefs(): Prefs {
  const fallback: Prefs = { userId: "USR-GES", theme: "light", preset: "mes", compare: "anterior" };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function loadData(): DataSet {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { version: string; ds: DataSet };
      if (parsed.version === SEED_VERSION && parsed.ds?.vehicles?.length) return parsed.ds;
    }
  } catch {
    /* base corrompida: regenera */
  }
  return generateDataSet();
}

export interface Toast {
  id: number;
  kind: "sucesso" | "erro";
  text: string;
}

interface State {
  ds: DataSet;
  user: User;
  theme: "light" | "dark";
  preset: PeriodPreset;
  compare: CompareMode;
  modified: boolean;
  toasts: Toast[];
  setUser: (id: string) => void;
  setTheme: (t: "light" | "dark") => void;
  setPreset: (p: PeriodPreset) => void;
  setCompare: (c: CompareMode) => void;
  /** Executa um comando do domínio. Retorna true se aplicado. */
  run: (fn: (ds: DataSet, ctx: Ctx) => DataSet, success: string) => boolean;
  reset: () => void;
  toast: (kind: Toast["kind"], text: string) => void;
  dismiss: (id: number) => void;
}

const prefs = loadPrefs();
const initial = loadData();
let toastId = 0;

function savePrefs(s: Pick<State, "user" | "theme" | "preset" | "compare">) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ userId: s.user.id, theme: s.theme, preset: s.preset, compare: s.compare }));
  } catch {
    /* armazenamento indisponível */
  }
}

export const useStore = create<State>((set, get) => ({
  ds: initial,
  user: initial.users.find((u) => u.id === prefs.userId) ?? initial.users[1],
  theme: prefs.theme,
  preset: prefs.preset,
  compare: prefs.compare,
  modified: !!localStorage.getItem(STORAGE_KEY),
  toasts: [],
  setUser: (id) => {
    const u = get().ds.users.find((x) => x.id === id);
    if (!u) return;
    set({ user: u });
    savePrefs(get());
  },
  setTheme: (theme) => {
    set({ theme });
    savePrefs(get());
  },
  setPreset: (preset) => {
    set({ preset });
    savePrefs(get());
  },
  setCompare: (compare) => {
    set({ compare });
    savePrefs(get());
  },
  run: (fn, success) => {
    try {
      const next = fn(get().ds, { user: get().user });
      set({ ds: next, modified: true });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SEED_VERSION, ds: next }));
      } catch {
        get().toast("erro", "Não foi possível salvar no navegador; a alteração vale só nesta sessão.");
      }
      get().toast("sucesso", success);
      return true;
    } catch (e) {
      get().toast("erro", e instanceof DomainError ? e.message : "Erro inesperado. Nada foi alterado.");
      if (!(e instanceof DomainError)) console.error(e);
      return false;
    }
  },
  reset: () => {
    localStorage.removeItem(STORAGE_KEY);
    const ds = generateDataSet();
    set({ ds, modified: false, user: ds.users.find((u) => u.id === get().user.id) ?? ds.users[1] });
    get().toast("sucesso", "Dados de demonstração restaurados.");
  },
  toast: (kind, text) => {
    const id = ++toastId;
    set({ toasts: [...get().toasts, { id, kind, text }] });
    setTimeout(() => get().dismiss(id), 4200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
