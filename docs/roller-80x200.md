# Roller 80 × 200 cm · diseño 3D y exportación a PDF

Diseño interactivo en React + Three.js + Anime.js para el roll-up / roller físico de **80 cm × 200 cm** (`800 × 2000 mm`) de TilcAI, optimizado para lectura a distancia.

- **Rutas:** `/roller` (alias a español), `/es/roller` y `/en/roller`.
- **Componentes:** [`src/components/roller/RollerPoster.tsx`](../src/components/roller/RollerPoster.tsx), [`GlassScene.ts`](../src/components/roller/GlassScene.ts), [`StyledQr.tsx`](../src/components/roller/StyledQr.tsx) y [`Roller.module.css`](../src/components/roller/Roller.module.css).
- **Enlace rastreado en el QR (sin imprimir la URL de rastreo):** `HTTPS://TILCAI.COM/R/RL01-Q` (ver [`docs/link-analytics.md`](link-analytics.md)).

## 1. Composición y jerarquía para lectura a distancia

Toda la tipografía y marcas se renderizan en la capa frontal del DOM (`z-index: 3`), **siempre por delante** de las figuras 3D transparentes (`z-index: 1`), que se ubican en las franjas de transición entre bloques refractando cintas cromáticas y órbitas punteadas.

| Zona vertical (desde arriba) | Altura física desde el suelo | Contenido |
| ---------------------------- | ---------------------------- | --------- |
| `0 – 250 mm`                 | `1,75 – 2,00 m`              | Firma horizontal blanca original (`public/brand/tilcai-logo-white.png`, `295 mm` de ancho) junto a la píldora glassmorphism **Powered by Stellar** (`public/roller/stellar-logo-white.svg`), sobre campo `#090618` limpio y con más de `115 mm` de área libre entre ambas marcas. |
| `270 – 700 mm`               | `1,30 – 1,73 m` (altura de ojos y cámara) | Tarjeta acrílica tipo Fluent Design (`680 × 430 mm`) con QR estilizado de `370 × 370 mm` (sin URL de rastreo escrita) y llamado a la acción de gran tamaño (`PRUEBA TILCAI` + `Escanea y conecta tu agente`). |
| `720 – 885 mm`               | `1,11 – 1,28 m`              | **Franja 3D de transición A:** toroide, cubo redondeado y esfera de cristal refractivo (`MeshPhysicalMaterial` con `transmission`, `ior: 1.52`, `dispersion` e `iridescence`) que curvan y dispersan las cintas luminosas traseras sin pisar ningún texto. |
| `895 – 1480 mm`              | `0,52 – 1,10 m`              | **Titular monumental frontal:** `TU AGENTE / OPERA. / TÚ DECIDES.` (`148 mm` en `Anton`) y subtítulo directo `Comercio con control humano.` (`36 mm`), sobre fondo noche limpio de máximo contraste. |
| `1500 – 1700 mm`             | `0,30 – 0,50 m`              | **Franja 3D de transición B:** cubo biselado, prisma óptico triangular e icosaedro transparentes con órbita punteada refractando la banda cromática inferior. |
| `1735 – 1815 mm`             | `0,18 – 0,26 m`              | Cápsula frontal `tilcai.com` (`36 mm`) sobre la base de partículas vóxel 3D. |
| `1850 – 2000 mm`             | `0,00 – 0,15 m` (reserva de casete) | Fondo y partículas sin texto ni marcas críticas, para absorber el enrollado y la pinza inferior del mecanismo del roll-up. |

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
