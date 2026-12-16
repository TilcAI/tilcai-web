# Roller 100 × 200 cm · diseño 3D y exportación a PDF

Diseño interactivo en React + Three.js + Anime.js para el roll-up / roller físico de **100 cm × 200 cm** (`1000 × 2000 mm`) de TilcAI, optimizado para lectura a distancia.

- **Rutas:** `/roller` (alias a español), `/es/roller` y `/en/roller`.
- **Componentes:** [`src/components/roller/RollerPoster.tsx`](../src/components/roller/RollerPoster.tsx), [`GlassScene.ts`](../src/components/roller/GlassScene.ts), [`StyledQr.tsx`](../src/components/roller/StyledQr.tsx) y [`Roller.module.css`](../src/components/roller/Roller.module.css).
- **Enlace rastreado en el QR (sin imprimir la URL de rastreo):** `https://tilcai.com/r/rl01-q`, en minúsculas (ver [`docs/link-analytics.md`](link-analytics.md)).
- **Destino del QR:** `https://www.tilcai.com/links`, página de redes y recursos de TilcAI, con las analíticas conservadas. El QR y el PDF siguen siendo los mismos; ver [links.md](links.md).

## Ver el QR en local

Con el servidor de desarrollo en `http://localhost:3001`:

- **Imagen PNG:** [`/roller/qr-rl01.png`](http://localhost:3001/roller/qr-rl01.png) (615 × 615 px, fondo blanco).
- **Vector SVG:** [`/roller/qr-rl01.svg`](http://localhost:3001/roller/qr-rl01.svg) (logo incrustado, sin dependencias externas).
- **Dentro del roller:** [`/es/roller`](http://localhost:3001/es/roller).
- **Prueba de redirección local:** [`/r/rl01-q`](http://localhost:3001/r/rl01-q) → [`/links`](http://localhost:3001/links) (HTTP 200, página de enlaces).

Las imágenes se exportaron del `StyledQr` renderizado en el roller, conservando el payload
`https://tilcai.com/r/rl01-q`. Al escanearlas con un teléfono se abre el dominio público;
la prueba local se hace con el enlace anterior. En desarrollo, la redirección usa el origen
de la petición salvo que se configure `NEXT_PUBLIC_SITE_URL`; producción conserva el
destino público. El PNG final se decodificó con jsQR y devolvió exactamente el payload acordado.
Desde el ajuste solicitado el 2026-12-16, la URL completa se genera en minúsculas; el QR usa
modo byte, versión 4, 33 × 33 módulos y corrección H. Los enlaces anteriores en mayúsculas
siguen resolviendo al mismo código `rl01`.
La sincronización de esta documentación con Notion sigue pendiente por falta de conexión.

## 1. Composición y jerarquía para lectura a distancia

Toda la tipografía y marcas se renderizan en la capa frontal del DOM (`z-index: 3`), **siempre por delante** de las figuras 3D transparentes (`z-index: 1`), que se ubican en las franjas de transición entre bloques refractando cintas cromáticas y órbitas punteadas.

| Zona vertical (desde arriba) | Altura física desde el suelo | Contenido |
| ---------------------------- | ---------------------------- | --------- |
| `0 – 210 mm`                 | `1,79 – 2,00 m`              | Firma horizontal blanca original (`public/brand/tilcai-logo-white.png`, `320 mm` de ancho) junto a la píldora glassmorphism **Powered by Stellar** (`public/roller/stellar-logo-white.svg`), sobre campo `#090618` limpio y con más de `115 mm` de área libre entre ambas marcas. |
| `210 – 692 mm`               | `1,31 – 1,79 m` (altura de ojos y lectura a distancia) | **Titular monumental frontal:** `TU AGENTE / OPERA. / TÚ DECIDES.` (`YOUR AGENT / TRANSACTS. / YOU DECIDE.` en `/en/roller`, `146 mm` en `Anton`) y subtítulo directo (`38 mm`), sobre fondo noche limpio de máximo contraste. |
| `745 – 855 mm`               | `1,14 – 1,25 m`              | **Franja 3D de transición A:** toroide, cubo redondeado y esfera de cristal refractivo (`MeshPhysicalMaterial` con `transmission`, `ior: 1.52`, `dispersion` e `iridescence`) que curvan y dispersan las cintas luminosas traseras entre el titular y la escena de mascotas. |
| `850 – 1508 mm`              | `0,49 – 1,15 m`              | **Escena de mascotas con QR de TilcAI integrado:** ilustración 3D (`public/roller/mascots-qr.png`, `1122 × 1402`, `720 mm` de ancho centrado) con las tres mascotas sosteniendo el QR enlazado a `https://tilcai.com/r/rl01-q` (sin URL de rastreo escrita). |
| `1528 – 1676 mm`             | `0,32 – 0,47 m`              | **Barra glassmorphism CTA:** (`800 × 148 mm`) con acento vertical cian, título bicolor (`PRUEBA TILCAI` / `TRY TILCAI`) y llamado `Escanea y conecta tu agente` / `Scan to connect your agent` con indicadores `<<<`. |
| `1695 – 1825 mm`             | `0,17 – 0,30 m`              | **Franja 3D inferior y firma:** dos cubos biselados refractivos flanqueando la cápsula frontal `tilcai.com` (`34 mm`, `y = 1732 mm`) sobre las cintas cromáticas inferiores. |
| `1850 – 2000 mm`             | `0,00 – 0,15 m` (reserva de casete) | Partículas vóxel 3D y fondo sin texto ni marcas críticas, para absorber el enrollado y la pinza inferior del mecanismo del roll-up. |

## 2. Exportación a PDF (100 × 200 cm, escala 1:1)

### Opción A · Desde el navegador

1. Abrir `/es/roller` (o `/en/roller`).
2. Elegir la resolución de renderizado 3D en la barra superior (`3`, `4` o `5 px/mm`).
3. Pulsar **Exportar PDF (100 × 200 cm)** y seleccionar **Guardar como PDF**, tamaño `1000 × 2000 mm`, sin márgenes y con gráficos de fondo activados.

### Opción B · Desde línea de comandos (PDF directo)

```bash
pnpm roller:pdf
# Contra un servidor ya levantado (sin iniciarlo ni cerrarlo):
node scripts/export-roller-pdf.mjs --url=http://localhost:3001/es/roller
```

Genera `roller/tilcai-roller-100x200cm.pdf` con dimensiones exactas `1000 × 2000 mm` (`2835 × 5669 pt`), manteniendo textos, logotipo de Stellar y la ilustración del QR nítidos por delante del render 3D.
