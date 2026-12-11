# 9. Avance de Implementación

## 9.1 Repositorio y ejecución (clone → install → run)

Ver [README](../README.md#ejecución-clone--install--run). Resumen:
`cp .env.example .env && npm install && npm run build && npm run seed && npm start`.

### Proceso de compilación (precompilación + bundle)

```
src/views/layouts/*.hbs   ┐
src/views/partials/*.hbs  ├─ scripts/build-templates.js ─ Handlebars.precompile(src, { preventIndent, knownHelpers })
src/views/templates/*.hbs ┘        │
                                   ├─▶ build/templates.precompiled.js   (32 funciones, module.exports = (hb) => ({ layouts, partials, templates }))
                                   └─▶ build/manifest.json              (sha1, bytes y nivel de cada plantilla)

src/client/main.js ── scripts/build-client.js (esbuild, IIFE) ──▶ public/js/app.js
   importa: handlebars/runtime + build/templates.precompiled.js + src/shared/{render,helpers,i18n,hash} + src/locales/*.json
```

- **Servidor**: `src/server/view/renderer.js` hace `require('handlebars/runtime')` y
  `require('build/templates.precompiled.js')` **una vez** (caché en memoria). Si el build no
  existe, el servidor no arranca y lo indica.
- **Navegador**: `public/js/app.js` contiene el **mismo** módulo precompilado. Tamaño medido:
  322 KB sin minificar (con *sourcemap*), **166 KB minificado, 35 KB gzip** (`npm run build:prod`).
- **Desarrollo**: `npm run dev` observa `src/views`, `src/shared`, `src/client` y
  `src/locales`, recompila y `node --watch` reinicia el servidor al cambiar `build/`.
- Los artefactos (`build/`, `public/js/app.js`) no se versionan: se regeneran en `npm run build`,
  en `npm test` (`pretest`) y en el `Dockerfile`.

## Módulo 1 / Integrante 1 (M1 · Núcleo DSL) — Gomez

- 3 niveles: `layouts/main.hbs`; 22 partials (`header`, `footer`, `switcher`, `cart-badge`, `breadcrumbs`, `alert`, `toast`, `empty-state`, `icon`, `price`, `product-card`, `product-grid`, `catalog-filters`, `catalog-results`, `pagination`, `review`, `quantity`, `cart-content`, `cart-summary`, `field`, `order-items`, `xss-review`); 9 templates.
- 10 helpers en `src/shared/helpers/`: `formatCurrency`, `relativeDate`, `ratingStars`, `truncateSafe`, `stockBadge`, `t` (exigidos) + `formatDate`, `safeUrl`, `eq`, `concat`, `json`.
- Precompilación: `scripts/build-templates.js`. Demo XSS: `/demo/xss`, `demo-xss/`.

## Módulo 2 / Integrante 2 (M2 · Isomorfismo + i18n) — Muñoz

- `src/shared/render.js`: `createRenderer({ Handlebars, precompiled, i18n })` → `render`, `renderPartial`, `renderPage`.
- `src/client/`: `main.js` (arranque sin re-render, mide mutaciones), `catalog.js` (filtros/orden/paginación/historial), `cart.js` (agregar/actualizar/eliminar), `product.js` (galería, cantidad, envío de checkout), `ui.js` (regiones, toasts, API), `isoCheck.js` (`?iso=1`).
- i18n: `src/shared/i18n.js` + `src/locales/{es,en}.json` (claves en paridad, plurales, interpolación); `middleware/preferences.js` (query → cookie → Accept-Language → defecto).

### Mecanismo de inicialización (no es hidratación de Virtual DOM)

1. El layout incluye `<script src="/js/app.js" defer>` y el estado en `<script id="__STATE__" type="application/json">`.
2. `boot()` crea el renderer compartido, registra **delegación de eventos** en `document` y **no toca el DOM**. Un `MutationObserver` sobre `<main>` registra las mutaciones durante el arranque: **0** (`window.HBECOM.bootMutations`, comprobado por `npm run test:e2e`).
3. Sin parpadeo: el CSS se carga en `<head>`; el HTML del SSR es el definitivo; los botones solo útiles sin JS se ocultan con `@media (scripting: enabled)` (CSS, no JS).
4. Las regiones (`catalog-results`, `catalog-filters`, `cart-content`, `cart-badge`, `toasts`) se re-renderizan solo tras una interacción, con el view model de la API y el mismo partial que usó el servidor.

### Verificación de isomorfismo

- **Automática (Node)**: `tests/unit/isomorphism.test.js` ejecuta el bundle real `public/js/app.js` en un contexto `vm` aislado y compara, para 40 combinaciones (10 plantillas × es/en × PEN/USD), el HTML del navegador con el del servidor: **idéntico byte a byte** y mismo hash.
- **En el navegador**: `/productos?iso=1` o `/carrito?iso=1`. El servidor envía el contexto de la región y el hash FNV-1a del HTML que generó; el navegador ejecuta la misma plantilla, compara hash y DOM y muestra un aviso ("Isomorfismo verificado…"), sin reemplazar nada. Resultado en `window.HBECOM.isoCheck`.

## Módulo 3 / Integrante 3 (M3 · Backend + datos + catálogo) — Ramirez

- Modelos: `Category`, `Product` (reseñas embebidas, textos `{es,en}`), `Cart`, `Order`.
- Repositorios: consultas encapsuladas (`search`, `findRelated`, `countByCategory`, `decrementStock` atómico).
- Servicios: `catalogService` (normaliza la query, convierte rangos de precio a PEN), `pricingService`.
- Presenters: view models por idioma/moneda. Seed: `scripts/seed.js` + `scripts/data/catalog.js`.

## Módulo 4 / Integrante 4 (M4 · Carrito + checkout + calidad) — Zuñiga

- `cartService` (agregar/actualizar/eliminar con stock), `checkoutService` (validación, Luhn, vencimiento, pago simulado, número de pedido, reserva con compensación, persistencia).
- Rutas HTML para uso sin JavaScript y API JSON.
- Pruebas (Jest + Supertest + mongodb-memory-server) y E2E (playwright-core + Chrome).

## 9.6 Cobertura de tests y CI

Ejecutado el 2026-12-10 con `npm test` (Node 22, MongoDB 8 en memoria):

| Suite | Archivo | Pruebas |
|---|---|---|
| Helpers | `tests/unit/helpers.test.js` | 22 |
| i18n | `tests/unit/i18n.test.js` | 6 |
| Isomorfismo servidor/navegador | `tests/unit/isomorphism.test.js` | 41 |
| Precompilación, caché, 3 niveles | `tests/unit/precompile.test.js` | 7 |
| Servicios, presenters, errores | `tests/unit/services.test.js` | 15 |
| XSS | `tests/unit/xss.test.js` | 4 |
| Páginas SSR (MongoDB real) | `tests/integration/pages.test.js` | 10 |
| API, carrito, checkout, órdenes, fallas de BD | `tests/integration/shop.test.js` | 13 |
| **Total** | | **118 pasan, 0 fallan** |

Cobertura (Istanbul, `collectCoverageFrom: src/server/**, src/shared/**`; umbral configurado 60 %):

| Métrica | Valor |
|---|---|
| Sentencias | 95.73 % |
| Ramas | 88.41 % |
| Funciones | 95.21 % |
| Líneas | **96.8 %** |

Módulo crítico (`src/server/services`): 97.21 % sentencias / 98.45 % líneas;
`src/shared/helpers`: 99.21 % / 99.09 %. El código de `src/client/` no se mide con Jest (depende
del DOM); se verifica con `npm run test:e2e` (9/9 pasos en Chrome: arranque sin mutaciones,
isomorfismo, filtros, carrito, checkout, i18n, XSS, sin errores JS) y su núcleo de render es el
mismo módulo compartido cubierto arriba.

**CI**: `.github/workflows/ci.yml` ejecuta `npm ci → lint → build → test` en cada push/PR.

**Dependencias**: `npm audit --omit=dev` → 0 vulnerabilidades (Mongoose 9 / driver MongoDB 7.9). Quedan avisos moderados solo en herramientas de desarrollo (cadena de Jest).

## 9.7 Despliegue (URL pública / contenedor)

Contenedor: `Dockerfile` (build minificado y `npm prune --omit=dev`) y `docker-compose.yml`
(MongoDB 7 con healthcheck + app + servicio `seed` opcional).

URL pública: **<https://hb-ecom.vercel.app>** (Vercel + MongoDB Atlas M0).

- `api/index.js` es la entrada serverless: reutiliza el mismo `createApp()` que `npm start` y abre
  la conexión a MongoDB una vez por instancia. Si no puede conectarse responde `503`.
- `vercel.json` instala también las devDependencies (`npm ci --include=dev`, para esbuild), ejecuta
  `npm run build:prod`, sirve `public/` desde el CDN y reescribe el resto de rutas hacia la función.
- Con `SEED_IF_EMPTY=true` la función carga el dataset semilla si la base está vacía o tiene
  productos sin categoría. Un documento de bloqueo por despliegue (`seedlocks`) evita que varias
  instancias lo ejecuten a la vez.
- Rama de producción en Vercel: `deploy/vercel`. Pasos y variables en la sección
  **Despliegue en Vercel** del `README.md`.
