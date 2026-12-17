# Enlaces con analíticas de interacción · lineamientos

Cómo crear, imprimir y medir un enlace de `tilcai.com` para una pieza concreta (roller, banner,
flyer, sticker, merch, publicación). Implementación: [`src/app/r/[code]/route.ts`](../src/app/r/[code]/route.ts),
[`src/lib/links/`](../src/lib/links/) y pruebas en [`test/links.test.ts`](../test/links.test.ts).

## 1. Anatomía del enlace

```
QR (lo que se escanea)      https://tilcai.com/r/rl01-q
Texto impreso (se teclea)   tilcai.com/r/rl01
                                         │ │ │  └─ canal: -q = QR · -n = NFC · sin sufijo = tecleado
                                         │ │ └──── edición de la pieza (01–99)
                                         │ └────── tipo de pieza (2 letras, tabla abajo)
                                         └──────── prefijo fijo de enlaces rastreados
```

| Código | Pieza                   | Código | Pieza                    |
| ------ | ----------------------- | ------ | ------------------------ |
| `rl`   | roller / roll-up        | `mc`   | merch (gorra, camiseta…) |
| `bn`   | banner                  | `pt`   | póster                   |
| `fl`   | flyer                   | `sl`   | slide de presentación    |
| `st`   | sticker                 | `so`   | publicación en redes     |
| `em`   | email                   |        |                          |

Reglas:

1. **Un código por pieza física o ubicación, nunca reutilizado.** Si se reimprime con cambios
   (otro texto, otro evento, otra ciudad), es una edición nueva: `rl02`. Así cada cifra
   corresponde a una sola pieza.
2. **El QR usa la URL en minúsculas:** `https://tilcai.com/r/rl01-q`, por indicación del
   usuario (2026-12-16). Sustituye la recomendación anterior de mayúsculas. Se codifica en
   modo byte; este enlace con corrección H ocupa una matriz de 33 × 33 módulos (versión 4).
   El servidor también acepta los enlaces anteriores en mayúsculas.
3. **Nada de parámetros en el QR.** Las UTM las añade el servidor al redirigir; el QR queda corto
   y la campaña se puede corregir después sin reimprimir.
4. **Corrección de errores H** (30 %) cuando el QR lleva el isotipo al centro; **M** si no.
5. **Tamaño mínimo del QR** = distancia de lectura ÷ 10 (a 3 m, 30 cm de lado) y nunca menos de
   2,5 cm. Margen silencioso de 4 módulos. Módulos oscuros sobre fondo claro (contraste ≥ 7:1);
   los QR invertidos no los leen todas las cámaras.
6. **Probar antes de imprimir:** escanear la prueba impresa al 100 % con iOS (cámara) y Android
   (cámara y Google Lens), y comprobar que la visita aparece en el resumen marcada `preLaunch`.

## 2. Alta de un enlace

1. Añadir la entrada en [`src/lib/links/registry.ts`](../src/lib/links/registry.ts):

   ```ts
   {
     code: "rl01",
     destination: "/links",             // ruta del sitio, sin dominio ni UTM
     campaign: "roller_glass_2026",     // utm_campaign: iniciativa + año, snake_case
     source: "roller_80x200",           // utm_source: la pieza
     medium: "print",                   // utm_medium: print | merch | social | email | partner
     description: "Roller 80 × 200 cm, edición 01…",  // sin datos personales
     liveFrom: "2026-12-15",            // antes de esta fecha, las visitas son pruebas
     liveUntil: undefined,              // opcional: después, se marcan `expired`
   }
   ```

2. `pnpm test` valida formato y unicidad del código.
3. Generar el QR con `qrPayload("tilcai.com", code)` (componente `StyledQr` de
   [`src/components/roller/StyledQr.tsx`](../src/components/roller/StyledQr.tsx)) y verificarlo con un
   lector (ver §6).
4. Desplegar **antes** de imprimir: el enlace debe responder desde el primer escaneo.

## 3. Qué se registra en cada interacción

Esquema `tilcai.link-visit/1` (ver `LinkVisit` en [`spec.ts`](../src/lib/links/spec.ts)):

| Campo                         | Origen                                                  | Para qué                                     |
| ----------------------------- | ------------------------------------------------------- | -------------------------------------------- |
| `at`                          | reloj del servidor, ISO 8601 UTC                        | cuándo se escaneó                            |
| `localHour`, `timezone`       | `x-vercel-ip-timezone`                                  | hora local: afluencia por franja del evento  |
| `ipTruncated`                 | `x-forwarded-for` (primer salto), /24 en IPv4, /48 IPv6 | red y zona aproximada                        |
| `ipHash`                      | HMAC-SHA256(`LINKS_IP_SALT`, IP)                        | contar redes únicas sin guardar la IP        |
| `ip`                          | IP completa, **solo con `LINKS_STORE_RAW_IP=1`**        | auditoría puntual (ver §4)                   |
| `channel`                     | sufijo del código                                       | QR vs. tecleado vs. NFC                      |
| `visitorId`, `returning`      | cookie propia `tl_vid` (aleatoria, 1 año, HttpOnly)     | primer escaneo vs. repetido                  |
| `device` (tipo, SO, navegador, app) | `user-agent`, de forma gruesa                     | móvil/tablet/escritorio, iOS/Android, bots   |
| `language`                    | `accept-language`                                       | idioma del visitante                         |
| `country`, `region`, `city`   | cabeceras geo del hosting                               | procedencia                                  |
| `referer`                     | `referer` (vacío en escaneos)                           | detectar enlaces compartidos                 |
| `preLaunch`, `expired`        | `liveFrom` / `liveUntil`                                | separar pruebas y piezas retiradas           |

El visitante se redirige con **302** (nunca 301: el navegador lo cachearía y el siguiente
escaneo no se contaría), `Cache-Control: no-store` y la URL de destino con
`utm_source`, `utm_medium`, `utm_campaign`, `utm_content=<código>_<canal>` y `tl_visit=<id>`
para unir la visita con lo que pase después en la web (Google Analytics, formularios, demo).

## 4. Privacidad

La IP es un dato personal en casi todas las legislaciones (RGPD, Ley 1581 de Colombia,
LFPDPPP de México, LGPD de Brasil, Ley 25.326 de Argentina…). Por eso:

- **Por defecto** se guardan la IP truncada y su hash con sal; la IP completa **no**.
- `LINKS_STORE_RAW_IP=1` guarda la IP completa: activarlo solo con una base legal, un aviso
  visible en la pieza o en la web («Al escanear registramos fecha, dispositivo y dirección IP con
  fines estadísticos») y un plazo de conservación (recomendado ≤ 90 días).
- `LINKS_IP_SALT` es secreto y se rota por campaña: así los hash no se pueden cruzar entre
  campañas.
- No se usa huella digital del dispositivo ni se guarda el user-agent completo.
- Las visitas de bots (vistas previas de WhatsApp, Telegram, rastreadores) se registran pero
  quedan fuera de las cifras.

## 5. Dónde quedan los datos

| Variable                 | Efecto                                                                  |
| ------------------------ | ----------------------------------------------------------------------- |
| `LINKS_WEBHOOK_URL`      | cada visita se envía por POST (JSON). Ruta duradera en Vercel/serverless: base de datos, n8n/Make, Google Apps Script → Sheets. |
| `LINKS_WEBHOOK_SECRET`   | se envía como `Authorization: Bearer …` al webhook                       |
| `LINKS_STORE_FILE`       | JSON lines en disco, para un servidor de larga vida (contenedor, VPS)    |
| `LINKS_STORE_CAPACITY`   | visitas en memoria (por defecto 5000)                                   |
| `LINKS_DASHBOARD_TOKEN`  | protege `GET /api/links/summary` (abierto en desarrollo sin token)      |
| `LINKS_IP_SALT`          | sal del hash de IP                                                      |
| `LINKS_STORE_RAW_IP`     | `1` para guardar la IP completa (ver §4)                                |

Resumen: `curl -H "Authorization: Bearer $LINKS_DASHBOARD_TOKEN" "https://www.tilcai.com/api/links/summary?code=rl01"`
devuelve visitas, visitantes y redes únicas, recurrentes, y reparto por canal, día, hora local,
dispositivo, SO, país y ciudad (`&raw=1` añade las visitas).

> Sin webhook ni archivo, en hosting serverless las visitas viven en memoria y se pierden al
> reiniciarse la función: configurar `LINKS_WEBHOOK_URL` antes de imprimir.

## 6. Enlace del roller (edición 01)

| Dato           | Valor                                                     |
| -------------- | --------------------------------------------------------- |
| Código         | `rl01`                                                    |
| QR             | `https://tilcai.com/r/rl01-q` (QR versión 4, 33 × 33, corrección H, isotipo al centro) |
| Texto impreso  | `tilcai.com/r/rl01`                                       |
| Destino        | `https://www.tilcai.com/links?utm_source=roller_80x200&utm_medium=print&utm_campaign=roller_glass_2026&utm_content=rl01_qr&tl_visit=…` |
| Diseño         | `/es/roller` · exportación PDF 100 × 200 cm (ver [`roller-80x200.md`](roller-80x200.md)) |

Verificación del QR: `pnpm roller:pdf` y luego decodificar el PDF rasterizado con zxing
(`python3 -c "import zxingcpp…"`) o escanear la pantalla con el móvil.

### Página de redes y recursos · 2026-12-16

`https://www.tilcai.com/links` sirve la página de enlaces de TilcAI con HTTP **200**. Sustituye
la redirección provisional a `/es`. El recorrido es `/r/rl01-q` → `/links`; el salto sigue
siendo **302**, registra la interacción y conserva los parámetros UTM y `tl_visit`.
El QR del roller y su PDF mantienen el payload en minúsculas.

`next.config.ts` reescribe `/links` a `/es/links` sin cambiar la URL visible. La versión
inglesa es `/en/links`. Implementación, contenido y verificaciones: [links.md](links.md).
Estos cambios aún no se han desplegado. La sincronización de esta documentación con Notion
queda pendiente porque no hay MCP de Notion disponible en esta sesión.

Para verificar el recorrido completo en local, `src/app/r/[code]/route.ts` usa el origen de la
petición cuando `NODE_ENV=development` y no hay `NEXT_PUBLIC_SITE_URL` configurada. En producción
se mantiene `https://www.tilcai.com` como origen por defecto. El payload impreso no cambia:
escanearlo abre el dominio público. La prueba local con el navegador termina en `/links` con
HTTP **200**, conservando UTM y `tl_visit`. Las imágenes PNG y SVG del QR están disponibles en
`/roller/qr-rl01.png` y `/roller/qr-rl01.svg` (ver [roller-80x200.md](roller-80x200.md)).

### URL en minúsculas · 2026-12-16

Por indicación del usuario, `qrPayload()` genera `https://tilcai.com/r/rl01-q` en minúsculas.
Se actualizaron los ejemplos de esta guía y se regeneraron el PNG (615 × 615 px), el SVG
y el PDF del roller. El QR pasa a versión 4, 33 × 33 módulos, modo byte y corrección H.
El código sigue siendo `rl01`, canal `qr`, destino `/links`; los enlaces antiguos en
mayúsculas se aceptan por compatibilidad.

Verificación: jsQR decodificó el PNG final y ZXing decodificó el QR rasterizado del PDF
con las mascotas superpuestas, devolviendo exactamente `https://tilcai.com/r/rl01-q`.
Se revisó visualmente el PDF de una página de 1000 × 2000 mm; las 11 pruebas de enlaces y
roller y `tsc --noEmit` pasaron. Las rutas en minúsculas y mayúsculas completan el recorrido
local a `/links` con las analíticas conservadas. La sincronización con Notion sigue
pendiente por falta de conexión.
