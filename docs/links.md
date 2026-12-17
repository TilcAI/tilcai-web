# Enlaces de TilcAI · 2026-12-16

Página tipo Linktree para quienes escanean el QR del roller o buscan los canales del proyecto.

## Rutas y contenido

- `/links`: página en español, servida con HTTP 200 mediante un rewrite a `/es/links`.
- `/es/links`: variante española con canonical público `/links`.
- `/en/links`: versión en inglés.
- Enlaces: web principal, Instagram (`https://www.instagram.com/tilcai`), X,
  comunidad en Telegram, demo, correo de contacto, documentación, organización de GitHub
  y roadmap.

Los destinos de contacto se leen de `contact` en [`src/lib/site.ts`](../src/lib/site.ts), que
también alimenta el footer del sitio. Las rutas internas se obtienen de `paths` en ese mismo
archivo. Para añadir otro canal, verificar su URL y añadir su tarjeta a
[`src/app/[lang]/links/page.tsx`](../src/app/[lang]/links/page.tsx).

## Presentación y acceso

Columna centrada de hasta 520 px sobre el fondo 3D y acabado Fluent glassmorphism del roller (`src/components/links/LinksBackdrop.tsx` con helpers compartidos en `src/components/roller/rollerTheme.ts`: degradado nocturno `#090618`, rejilla geométrica, cintas cromáticas, figuras 3D refractivas en los flancos y partículas vóxel en la base), conservando el isotipo oficial de TilcAI, las tipografías del sitio (`Plus Jakarta Sans` y `JetBrains Mono`) y tarjetas translúcidas de alto contraste.
En la barra superior izquierda, el botón interactivo circular de solo icono QR (`44×44` px en `src/components/links/LinksQrTrigger.tsx`, con `aria-label` accesible) muestra centrado un mini QR compacto de TilcAI (`QrIcon` de `22×22` px dentro de una placa de `28×28` px) y abre un visor modal a pantalla completa (`role="dialog"`, `aria-modal="true"`) con «Enlaces oficiales» / «Official links» en la barra del modal y el código QR (`StyledQr` para `https://tilcai.com/r/rl01-q`). Su disposición en `src/app/[lang]/links/links.module.css` se adapta en columna vertical para móvil y en diseño de dos columnas optimizado para pantallas 16:9 (`@media (min-width: 800px) and (min-aspect-ratio: 11 / 10)`), cerrándose con `Escape`, el botón de cierre o el fondo, y devolviendo el foco al disparador.
La tarjeta de la web es la acción destacada; los recursos de desarrollo aparecen en una fila
de dos tarjetas. Incluye selector ES/EN, enlace para saltar al contenido, foco visible,
etiquetas de navegación y respeto a `prefers-reduced-motion` (un solo cuadro estático sin animación). Las tarjetas y el selector
tienen objetivos de al menos 44 px de altura. Los enlaces externos se abren en otra pestaña
con `rel="noopener noreferrer"` y un aviso accesible. El correo usa `mailto:`.

La página se genera estáticamente con el layout y las fuentes locales existentes. Las
tarjetas no precargan las páginas de destino. Los estilos están aislados en
[`links.module.css`](../src/app/[lang]/links/links.module.css).
El sitemap incluye las dos variantes públicas y los metadatos declaran canonical y alternates.

## QR y analíticas

El enlace `https://tilcai.com/r/rl01-q` conserva su payload y registra el escaneo mediante el
handler existente antes de redirigir con **302** a `/links`. La página responde **200**, sin
un segundo salto a la portada. UTM y `tl_visit` permanecen en la URL de llegada, mientras
el canonical siempre apunta a la URL pública limpia. Ver [link-analytics.md](link-analytics.md).

## Verificación y entrega

- HTTP 200 en `/links`, `/es/links` y `/en/links`, con contenido y canonical del idioma correcto.
- Los enlaces del QR, en minúsculas y mayúsculas, terminan en `/links` con los parámetros conservados.
- Revisión visual en 1440, 390 y 320 px: sin desbordamiento horizontal ni tarjetas recortadas;
  objetivos táctiles de al menos 44 px y sin excepciones de JavaScript.
- 11 pruebas de enlaces y roller, `tsc --noEmit` y compilación de producción correctas.
- Disponible en desarrollo en `http://localhost:3001/links`; pendiente de despliegue público.
- Sincronización con Notion pendiente: no hay MCP de Notion conectado a esta sesión.
