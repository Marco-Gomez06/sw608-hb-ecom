# HB-ECOM — E-commerce isomórfico con Handlebars

[![CI](https://github.com/Marco-Gomez06/sw608-hb-ecom/actions/workflows/ci.yml/badge.svg)](https://github.com/Marco-Gomez06/sw608-hb-ecom/actions/workflows/ci.yml)

SW608 Lenguajes de Dominio Específico · UNI · Semestre 2026-II · **Proyecto 5 (Grupo E)**
Stack: **Node.js + Express + MongoDB + Handlebars** (DSL de plantillas).

Tienda online en la que **toda la vista se genera con plantillas Handlebars precompiladas**:
las mismas funciones compiladas se ejecutan en Express (render inicial) y en el navegador
(actualizaciones de catálogo y carrito), con 10 helpers propios, i18n es/en y un checkout
simulado que persiste las órdenes en MongoDB.

| Requisito verificable de la tarjeta | Dónde verlo |
|---|---|
| Plantillas en 3 niveles (layouts → partials → templates) | `src/views/{layouts,partials,templates}` |
| ≥ 6 custom helpers | `src/shared/helpers/` (`formatCurrency`, `relativeDate`, `ratingStars`, `truncateSafe`, `stockBadge`, `t`, + 4) |
| Renderizado isomórfico sin parpadeo | `src/shared/render.js`, `src/client/main.js`, <http://localhost:3000/productos?iso=1> |
| i18n con diccionarios JSON y `{{t "key"}}` | `src/locales/es.json`, `src/locales/en.json`, `src/shared/i18n.js` |
| Caché / precompilación en build | `scripts/build-templates.js` → `build/templates.precompiled.js` |
| Catálogo, ficha, carrito, checkout simulado | `/productos`, `/productos/:slug`, `/carrito`, `/checkout` |
| Criterio de éxito: XSS innerHTML vs Handlebars | <http://localhost:3000/demo/xss>, `demo-xss/` |

La matriz de trazabilidad completa está en [`docs/13-trazabilidad.md`](docs/13-trazabilidad.md).

## Requisitos

- Node.js 20 o superior (probado con Node 22).
- MongoDB 6/7/8 local, Docker, o nada: `npm run db` levanta un MongoDB local persistente
  (`mongodb-memory-server`, datos en `.data/`). Las pruebas automatizadas levantan su propio
  MongoDB y no necesitan instalación.

## Ejecución (clone → install → run)

```bash
git clone https://github.com/Marco-Gomez06/sw608-hb-ecom.git && cd sw608-hb-ecom
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run db                    # opcional, en otra terminal: MongoDB local sin instalar nada
npm run build                 # precompila las plantillas y empaqueta el cliente
npm run seed                  # 6 categorías y 36 productos en MongoDB
npm start                     # http://localhost:3000
```

Desarrollo con recarga automática (recompila al editar `.hbs`, helpers, locales o cliente):

```bash
npm run dev
```

Con Docker (MongoDB + app):

```bash
docker compose up --build -d
docker compose --profile seed run --rm seed    # carga el dataset semilla
```

### Scripts

| Script | Qué hace |
|---|---|
| `npm run build` | `build:templates` + `build:client` |
| `npm run build:templates` | Precompila `src/views/**/*.hbs` → `build/templates.precompiled.js` y `build/manifest.json` |
| `npm run build:client` | Empaqueta `src/client/main.js` (runtime Handlebars + plantillas + helpers + i18n) → `public/js/app.js` |
| `npm run build:prod` | Build minificado |
| `npm start` | Servidor Express (requiere el build) |
| `npm run dev` | Build + watch + reinicio automático |
| `npm run db` | MongoDB local persistente en `127.0.0.1:27017` (dejarlo corriendo en otra terminal) |
| `npm run seed` / `npm run seed:reset` | Carga el dataset (con `--reset` también borra pedidos y carritos) |
| `npm run images` | Regenera las ilustraciones SVG de productos |
| `npm test` | Build + Jest (unitarias + integración con MongoDB real) + cobertura |
| `npm run test:e2e` | Prueba en navegador real (Chrome) contra la app en ejecución |
| `npm run lint` | ESLint |

### Variables de entorno (`.env.example`)

| Variable | Por defecto | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto HTTP |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/hb_ecom` | Conexión a MongoDB |
| `DEFAULT_LANG` | `es` | Idioma si no hay cookie ni `Accept-Language` compatible |
| `DEFAULT_CURRENCY` | `PEN` | Moneda por defecto |
| `USD_RATE` | `3.75` | Soles por 1 USD (los precios se guardan en PEN) |
| `FREE_SHIPPING_THRESHOLD` / `SHIPPING_COST` | `199` / `15` | Reglas de envío (PEN) |
| `PAGE_SIZE` | `12` | Productos por página |
| `COOKIE_SECURE` | `false` | `true` detrás de HTTPS |

## Pruebas

```bash
npm test                 # 130 pruebas, cobertura de src/server + src/shared
npm run test:unit        # solo unitarias
npm run test:integration # solo integración (MongoDB en memoria)

# E2E en navegador (con la app corriendo en otra terminal)
npm run test:e2e         # usa Chrome instalado; o CHROME_PATH=/ruta/a/chrome npm run test:e2e
```

Reporte de cobertura del CI: en la pestaña **Actions**, abrir la ejecución de **CI** y descargar el artifact `coverage-node-20` o `coverage-node-22` (abrir `lcov-report/index.html`).

Resultados y cobertura medidos: ver [`docs/09-implementacion.md`](docs/09-implementacion.md#96-cobertura-de-tests-y-ci).

## Arquitectura en una línea

`routes → controllers → services → repositories → models (MongoDB)`; los **presenters**
convierten entidades en *view models* (el contrato de datos) que consumen las plantillas
Handlebars; `src/shared` (helpers, i18n, render) se ejecuta idéntico en Node y en el navegador.

```
src/
  server/   config · models · repositories · services · presenters · controllers · routes · middleware · view
  shared/   helpers/ · i18n.js · render.js · hash.js        ← isomórfico (servidor + navegador)
  client/   main.js · catalog.js · cart.js · product.js · ui.js · isoCheck.js
  views/    layouts/ (nivel 1) · partials/ (nivel 2) · templates/ (nivel 3)
  locales/  es.json · en.json
scripts/    build-templates.js · build-client.js · dev.js · seed.js · generate-images.js
demo-xss/   vulnerable.html (caso A) · render.js · README.md
tests/      unit/ · integration/ · e2e/ · support/
docs/       documentación académica (entregables 1–7) + trazabilidad
```

## Módulos

| Módulo | Responsable | Carpeta principal |
|---|---|---|
| M1 Núcleo DSL | Gomez Felix Marco Sebastian | `src/views`, `src/shared/helpers`, `scripts/build-templates.js`, `demo-xss` |
| M2 Isomorfismo + i18n | Muñoz Bolaños Pablo Antonio | `src/client`, `src/shared/i18n.js`, `src/locales` |
| M3 Backend + datos + catálogo | Ramirez Veramendi Luis Angel | `src/server`, `scripts/seed.js` |
| M4 Carrito + checkout + calidad | Zuñiga Canto Fabricio Sebastian | `src/server/services/cart*`, `tests`, `.github` |

## Documentación

| # | Entregable | Archivo |
|---|---|---|
| 1 | Bases teóricas | [docs/01-bases-teoricas.md](docs/01-bases-teoricas.md) |
| 2 | Justificación del DSL | [docs/02-justificacion-dsl.md](docs/02-justificacion-dsl.md) |
| 3 | Demostración de abstracción + XSS | [docs/03-demostracion-abstraccion.md](docs/03-demostracion-abstraccion.md) |
| 4 | Metamodelo | [docs/04-metamodelo.md](docs/04-metamodelo.md) |
| 5 | Especificación de requisitos | [docs/05-requisitos.md](docs/05-requisitos.md) |
| 6 | Guion de demo en vivo | [docs/10-guion-pruebas-demo.md](docs/10-guion-pruebas-demo.md) |
| 7 | Repositorio y contribución | [docs/11-contribucion-lecciones.md](docs/11-contribucion-lecciones.md) |
| — | Arquitectura, decisiones, datos/API, implementación | `docs/06` a `docs/09`, [`docs/openapi.yaml`](docs/openapi.yaml) |
| — | Matriz de trazabilidad | [docs/13-trazabilidad.md](docs/13-trazabilidad.md) |

## Despliegue en Vercel

Demo pública: **https://hb-ecom.vercel.app**

- La app Express corre como función serverless (`api/index.js`), que reutiliza `createApp()` y abre la conexión a MongoDB una vez por instancia. `vercel.json` reescribe todas las rutas hacia esa función y sirve `public/` desde el CDN.
- Build: `npm ci` y `npm run build:prod` (precompila las plantillas y empaqueta el cliente).
- Base de datos: MongoDB Atlas (cluster M0 gratuito). En Network Access se permite `0.0.0.0/0` porque Vercel no tiene IPs fijas.
- Variables en Vercel: `MONGO_URI` (cadena de Atlas con la base `hb_ecom`), `NODE_ENV=production`, `COOKIE_SECURE=true` y `SEED_IF_EMPTY=true` (carga el dataset semilla la primera vez, si la base está vacía).
- Rama de producción en Vercel: `deploy/vercel`.
