import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Utilitário padrão do shadcn para compor classes. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
