import GlassyDashboard from "@/components/ui/glassy-dashboard";
import { useStore } from "@/app/store";

/**
 * Rota interna /referencia: exibe o layout obrigatório fornecido pelo usuário, sem alterações,
 * para comparação visual pelo auditor de qualidade visual. A imagem de fundo é a local do projeto.
 */
export default function Referencia() {
  const theme = useStore((s) => s.theme);
  return (
    <GlassyDashboard
      backgroundImage="/images/fundo-revenda.jpg"
      backgroundCredit={{ label: "Foto: Dextar Studio / Unsplash", href: "https://unsplash.com/photos/ccgjEBvHTIU" }}
      workspaceName="REFERÊNCIA"
      initialTheme={theme}
    />
  );
}
