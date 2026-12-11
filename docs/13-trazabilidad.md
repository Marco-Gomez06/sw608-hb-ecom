# 13. Matriz de Trazabilidad

Requisitos de la tarjeta del **Proyecto 5 (HB-ECOM)** y de la estructura obligatoria de
entregables → implementación → evidencia verificable. Estado verificado el 2026-12-11 en
Windows 11 (Node 22) con `npm test` (118/118), `npm run lint` (sin errores) y
`npm run test:e2e` (9/9 en Chrome) sobre MongoDB real (`npm run db`). Demo pública en
<https://hb-ecom.vercel.app> (ver `docs/09` §9.7).

## Requisitos verificables de la tarjeta

| Requisito | Implementación | Archivo o ubicación | Estado | Evidencia |
|---|---|---|---|---|
| Tres niveles de plantillas (layouts → partials → templates, `{{> partial}}`) | 1 layout, 22 partials, 9 templates; herencia por composición `layout(body=template)` | `src/views/layouts/`, `src/views/partials/`, `src/views/templates/`, `src/shared/render.js` | Cumplido | `tests/unit/precompile.test.js` ("arquitectura de tres niveles", "preventIndent"); `build/manifest.json` |
| Mínimo 6 custom helpers (moneda PEN/USD, fechas relativas, estrellas, truncado seguro, badges de stock) | `formatCurrency`, `relativeDate`, `ratingStars`, `truncateSafe`, `stockBadge`, `t` + `formatDate`, `safeUrl`, `eq`, `concat`, `json` (10) | `src/shared/helpers/` | Cumplido | `tests/unit/helpers.test.js` (22 pruebas, cobertura 99 %) |
| Renderizado isomórfico: la misma plantilla compilada corre en Express y en el navegador | Renderer compartido con el mismo módulo precompilado en Node (`handlebars/runtime`) y en `public/js/app.js` | `src/shared/render.js`, `src/server/view/renderer.js`, `src/client/main.js`, `scripts/build-client.js` | Cumplido | `tests/unit/isomorphism.test.js` (40 casos idénticos byte a byte ejecutando el bundle real); `/productos?iso=1` |
| Hidratación sin parpadeo | Arranque sin re-render (delegación de eventos), estado JSON, CSS en `<head>`, `@media (scripting)` | `src/client/main.js`, `src/views/layouts/main.hbs`, `public/css/main.css` | Cumplido | `npm run test:e2e`: `bootMutations = 0` y DOM igual al HTML del servidor |
| i18n con diccionarios JSON y `{{t "key"}}`, es/en | Diccionarios jerárquicos, interpolación, plurales, fallback, detección y persistencia | `src/locales/es.json`, `src/locales/en.json`, `src/shared/i18n.js`, `src/shared/helpers/t.js`, `src/server/middleware/preferences.js`, `partials/switcher.hbs` | Cumplido | `tests/unit/i18n.test.js` (paridad de claves), `tests/integration/pages.test.js` (cookie + Accept-Language), E2E paso i18n |
| Caché de plantillas compiladas (precompilación en build, no en runtime) | `Handlebars.precompile` en `npm run build`; runtime sin compilador; módulo cargado una vez | `scripts/build-templates.js`, `build/templates.precompiled.js`, `src/server/view/renderer.js` | Cumplido | `tests/unit/precompile.test.js` (`hb.compile === undefined`, carga única, error de sintaxis detiene el build) |
| Flujos completos: catálogo | Búsqueda, filtros (categoría, precio, rating, stock), orden, paginación, SSR + cliente | `catalogService`, `productRepository`, `presenters.catalog`, `templates/catalog.hbs`, `partials/catalog-*.hbs`, `src/client/catalog.js` | Cumplido | `pages.test.js` (catálogo), `shop.test.js` (API de catálogo), E2E paso catálogo |
| Ficha de producto | Galería, precio, descripción, características, rating, disponibilidad, cantidad, agregar, relacionados, reseñas | `templates/product.hbs`, `presenters.productDetail`, `src/client/product.js` | Cumplido | `pages.test.js` ("ficha de producto"), E2E paso carrito |
| Carrito | Agregar/eliminar/modificar, validación de stock, subtotales, envío, IGV, total, persistencia en MongoDB por cookie | `cartService`, `models/Cart.js`, `partials/cart-content.hbs`, `cart-summary.hbs`, `src/client/cart.js` | Cumplido | `shop.test.js` ("carrito", 3 pruebas), E2E pasos 4–5 |
| Checkout simulado | Formulario, validaciones, 3 métodos de pago simulados, número de pedido, reserva de stock, orden en MongoDB, confirmación | `checkoutService`, `models/Order.js`, `templates/checkout.hbs`, `templates/order-confirmation.hbs` | Cumplido | `shop.test.js` ("checkout", 4 pruebas), E2E paso checkout |
| Demostración XSS (innerHTML/template literals vs escape de Handlebars) | Página comparativa con iframe aislado, script de consola, reseña maliciosa en el dataset, CSP | `/demo/xss`, `demo-xss/`, `partials/xss-review.hbs`, `templates/xss-demo.hbs` | Cumplido | `tests/unit/xss.test.js`, `pages.test.js` (demo y reseña escapada), E2E paso XSS, `docs/03` §3.4 |
| Segregación estricta lógica de negocio / markup | Capas + presenters; plantillas sin acceso a datos; contexto serializable | `src/server/{services,presenters}` | Cumplido | Isomorfismo con contextos `JSON.stringify` (R8 del metamodelo) |
| Persistencia real en MongoDB (sin arrays en memoria) | Mongoose con validaciones e índices; seed | `src/server/models/`, `scripts/seed.js` | Cumplido | Integración con `mongodb-memory-server` (mongod real); D-14 del guion |

## Entregables obligatorios

| # | Entregable | Archivo | Estado |
|---|---|---|---|
| 1 | Bases teóricas y fundamentación | `docs/01-bases-teoricas.md` | Cumplido |
| 2 | Justificación del DSL | `docs/02-justificacion-dsl.md` | Cumplido |
| 3 | Demostración de abstracción (con y sin DSL, LOC y legibilidad) | `docs/03-demostracion-abstraccion.md`, `docs/examples/product-card.vanilla.js` | Cumplido |
| 4 | Metamodelo (UML, metaclases, metasociaciones, restricciones, mapeo a sintaxis concreta) | `docs/04-metamodelo.md` | Cumplido |
| 5 | Especificación de requisitos (CU con ID/actor/pre/post + 3 HU Given/When/Then) | `docs/05-requisitos.md` | Cumplido |
| 6 | Demo en vivo guiada por guion de casos de prueba | `docs/10-guion-pruebas-demo.md` | Cumplido |
| 7 | Repositorio Git con historial por integrante | Repositorio + `docs/11-contribucion-lecciones.md` | **Parcial**: el historial por integrante depende de los commits de cada miembro del grupo (ver nota) |

## Rúbrica — criterio D (calidad)

| Descriptor | Evidencia |
|---|---|
| Tests automatizados que cubren el núcleo (≥ 60 % del módulo crítico) | 96.8 % de líneas en `src/server` + `src/shared`; servicios 98.45 % (`docs/09` §9.6) |
| README reproducible (clone → install → run) | `README.md`; probado desde cero en contenedor Linux con Node 22 y en Windows 11 (`.gitattributes` fuerza LF para que el HTML generado sea idéntico en ambos) |
| Demo desplegada (criterio E) | <https://hb-ecom.vercel.app> — `api/index.js`, `vercel.json`, `docs/09` §9.7 |
| Estructura modular | `docs/06-arquitectura-c4.md`, `docs/contratos.md` |
| Especificación de requisitos completa | `docs/05-requisitos.md` |
| CI | `.github/workflows/ci.yml` (lint → build → test) |

**Nota sobre el entregable 7.** La rúbrica evalúa commits sustantivos de cada integrante. Los
integrantes deben completar `docs/00-grupo.md` y `docs/11-contribucion-lecciones.md` y aportar
sus propios commits por módulo (ramas `feature/*` y PRs). No se registraron commits a nombre de
otras personas.
