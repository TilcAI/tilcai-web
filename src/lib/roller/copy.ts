import type { RollerCopy } from "@/components/roller/RollerPoster";
import type { Locale } from "@/lib/i18n";

export const ROLLER_LINK_CODE = "rl01";
export const ROLLER_HOST = "tilcai.com";

export const ROLLER_COPY: Record<Locale, RollerCopy> = {
  es: {
    headline: ["TU AGENTE", "OPERA.", "TÚ DECIDES."],
    subheadline: "Comercio con control humano.",
    scanTitle: "PRUEBA TILCAI",
    scanBody: "Escanea y conecta tu agente",
    poweredBy: "Powered by",
    toolbar: {
      size: "ROLLER · 100 CM × 200 CM (1:1)",
      pause: "Pausar animación",
      play: "Reanudar animación",
      quality: "Resolución PDF",
      export: "Exportar PDF (100 × 200 cm)",
      exporting: "Renderizando 3D…",
      hint: "En el diálogo de impresión elige «Guardar como PDF», tamaño 1000 × 2000 mm, sin márgenes y gráficos de fondo activados.",
    },
  },
  en: {
    headline: ["YOUR AGENT", "TRANSACTS.", "YOU DECIDE."],
    subheadline: "Human-controlled agent commerce.",
    scanTitle: "TRY TILCAI",
    scanBody: "Scan to connect your agent",
    poweredBy: "Powered by",
    toolbar: {
      size: "ROLLER · 100 CM × 200 CM (1:1)",
      pause: "Pause motion",
      play: "Resume motion",
      quality: "PDF resolution",
      export: "Export PDF (100 × 200 cm)",
      exporting: "Rendering 3D…",
      hint: "In the print dialog choose “Save as PDF”, page size 1000 × 2000 mm, margins None, and Background graphics enabled.",
    },
  },
};
