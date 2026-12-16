# Roller 80 × 200 cm · diseño 3D y exportación a PDF

Diseño interactivo en React + Three.js + Anime.js para el roll-up / roller físico de **80 cm × 200 cm** (`800 × 2000 mm`) de TilcAI, optimizado para lectura a distancia.

- **Rutas:** `/roller` (alias a español), `/es/roller` y `/en/roller`.
- **Componentes:** [`src/components/roller/RollerPoster.tsx`](../src/components/roller/RollerPoster.tsx), [`GlassScene.ts`](../src/components/roller/GlassScene.ts), [`StyledQr.tsx`](../src/components/roller/StyledQr.tsx) y [`Roller.module.css`](../src/components/roller/Roller.module.css).
- **Enlace rastreado en el QR (sin imprimir la URL de rastreo):** `HTTPS://TILCAI.COM/R/RL01-Q` (ver [`docs/link-analytics.md`](link-analytics.md)).

## 1. Composición y jerarquía para lectura a distancia

Toda la tipografía y marcas se renderizan en la capa frontal del DOM (`z-index: 3`), **siempre por delante** de las figuras 3D transparentes (`z-index: 1`), que se ubican en las franjas de transición entre bloques refractando cintas cromáticas y órbitas punteadas.

| Zona vertical (desde arriba) | Altura física desde el suelo | Contenido |
| ---------------------------- | ---------------------------- | --------- |
| `0 – 210 mm`                 | `1,79 – 2,00 m`              | Firma horizontal blanca original (`public/brand/tilcai-logo-white.png`, `295 mm` de ancho) junto a la píldora glassmorphism **Powered by Stellar** (`public/roller/stellar-logo-white.svg`), sobre campo `#090618` limpio y con más de `115 mm` de área libre entre ambas marcas. |
| `210 – 692 mm`               | `1,31 – 1,79 m` (altura de ojos y lectura a distancia) | **Titular monumental frontal:** `TU AGENTE / OPERA. / TÚ DECIDES.` (`YOUR AGENT / TRANSACTS. / YOU DECIDE.` en `/en/roller`, `144 mm` en `Anton`) y subtítulo directo (`34 mm`), sobre fondo noche limpio de máximo contraste. |
| `745 – 855 mm`               | `1,14 – 1,25 m`              | **Franja 3D de transición A:** toroide, cubo redondeado y esfera de cristal refractivo (`MeshPhysicalMaterial` con `transmission`, `ior: 1.52`, `dispersion` e `iridescence`) que curvan y dispersan las cintas luminosas traseras entre el titular y la escena de mascotas. |
| `855 – 1509 mm`              | `0,49 – 1,15 m`              | **Escena de mascotas con QR real de TilcAI:** ilustración 3D (`public/roller/mascots-qr-frame.png`) superpuesta con patitas y personaje naranja sobre el QR real estilizado (`344 × 344 mm`, sin URL de rastreo escrita). |
| `1528 – 1676 mm`             | `0,32 – 0,47 m`              | **Barra glassmorphism CTA:** acento vertical cian, título bicolor (`PRUEBA TILCAI` / `TRY TILCAI`) y llamado `Escanea y conecta tu agente` / `Scan to connect your agent` con indicadores `<<<`. |
| `1695 – 1825 mm`             | `0,17 – 0,30 m`              | **Franja 3D inferior y firma:** dos cubos biselados refractivos flanqueando la cápsula frontal `tilcai.com` (`34 mm`, `y = 1732 mm`) sobre las cintas cromáticas inferiores. |
| `1850 – 2000 mm`             | `0,00 – 0,15 m` (reserva de casete) | Partículas vóxel 3D y fondo sin texto ni marcas críticas, para absorber el enrollado y la pinza inferior del mecanismo del roll-up. |

## 2. Exportación a PDF (80 × 200 cm, escala 1:1)

### Opción A · Desde el navegador

1. Abrir `/es/roller` (o `/en/roller`).
2. Elegir la resolución de renderizado 3D en la barra superior (`3`, `4` o `5 px/mm`).
3. Pulsar **Exportar PDF (80 × 200 cm)** y seleccionar **Guardar como PDF**, tamaño `800 × 2000 mm`, sin márgenes y con gráficos de fondo activados.

### Opción B · Desde línea de comandos (PDF directo)

```bash
pnpm roller:pdf
# Contra un servidor ya levantado (sin iniciarlo ni cerrarlo):
node scripts/export-roller-pdf.mjs --url=http://localhost:3001/es/roller
```

Genera `roller/tilcai-roller-80x200cm.pdf` con dimensiones exactas `800 × 2000 mm` (`2268 × 5669 pt`), manteniendo textos, logotipo de Stellar y módulos del QR como vectores nítidos por delante del render 3D.
