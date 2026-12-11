# 6. Arquitectura — Modelo C4

## Módulo 1 / Integrante 1 (M1 · Núcleo DSL) — [APELLIDO]

Componentes: `src/views/**` (32 unidades .hbs), `src/shared/helpers/**`, `scripts/build-templates.js`,
`demo-xss/`. Salida: `build/templates.precompiled.js` (módulo CommonJS `function (hb) → { layouts, partials, templates }`).

## Módulo 2 / Integrante 2 (M2 · Isomorfismo + i18n) — [APELLIDO]

Componentes: `src/shared/render.js` (renderer compartido), `src/shared/i18n.js` + `src/locales/*.json`,
`src/client/**`, `scripts/build-client.js` (esbuild → `public/js/app.js`).

## Módulo 3 / Integrante 3 (M3 · Backend + datos + catálogo) — [APELLIDO]

Componentes: `src/server/{config,models,repositories}`, `services/catalogService.js`,
`presenters/`, `controllers/`, `routes/`, `scripts/seed.js`.

## Módulo 4 / Integrante 4 (M4 · Carrito + checkout + calidad) — [APELLIDO]

Componentes: `services/{cartService,checkoutService,pricingService}.js`, `middleware/cartId.js`,
`tests/**`, `.github/workflows/ci.yml`.

## Documentación consolidada (Contexto · Contenedores · Componentes)

### Nivel 1 — Contexto

```mermaid
flowchart LR
  cliente([Cliente<br/>navegador web]) -- "HTTP: páginas HTML y API JSON" --> hb[HB-ECOM<br/>tienda isomórfica]
  hb -- "Mongoose / MongoDB wire protocol" --> mongo[(MongoDB)]
  hb -. "pago simulado (interno)" .-> pago[Pasarela simulada]
  dev([Equipo de desarrollo]) -- "npm run build: precompila .hbs" --> hb
```

### Nivel 2 — Contenedores

```mermaid
flowchart TB
  subgraph Navegador
    html[HTML del SSR + CSS]
    app["public/js/app.js<br/>runtime Handlebars + plantillas precompiladas<br/>+ helpers + i18n + controladores de UI"]
  end
  subgraph "Servidor Node.js"
    express["Express app<br/>routes · controllers · middleware"]
    domain["services · repositories · presenters"]
    view["renderer (runtime + build/templates.precompiled.js)"]
  end
  build["Build (npm run build)<br/>build-templates.js · build-client.js"]
  db[(MongoDB<br/>categories · products · carts · orders)]
  build -- genera --> view
  build -- genera --> app
  html -- "GET páginas" --> express
  app -- "fetch /api/* (JSON view models)" --> express
  express --> domain --> db
  express --> view
```

### Nivel 3 — Componentes del servidor

```mermaid
flowchart LR
  R[routes/pages.js<br/>routes/api.js] --> C[controllers<br/>pagesController · apiController]
  M[middleware<br/>security · cookies · preferences · cartId · errors] --> C
  C --> S[services<br/>catalog · cart · checkout · pricing]
  S --> Rep[repositories<br/>product · category · cart · order]
  Rep --> Mod[models Mongoose]
  C --> P[presenters<br/>productCard · productDetail · cart · catalog · order]
  P --> S
  C --> V[view/pageContext → res.renderPage]
  V --> SR[shared/render.js]
  SR --> H[shared/helpers]
  SR --> I[shared/i18n]
  SR --> T[(build/templates.precompiled.js)]
```

### Secuencia: filtrar el catálogo (isomorfismo)

```mermaid
sequenceDiagram
  participant U as Usuario
  participant B as Navegador (app.js)
  participant S as Express
  participant DB as MongoDB
  U->>S: GET /productos
  S->>DB: find + count
  S->>S: presenters.catalog() → view model
  S->>S: renderPage('catalog') con plantillas precompiladas
  S-->>B: HTML completo + #__STATE__
  Note over B: boot(): NO re-render, solo delegación de eventos (0 mutaciones)
  U->>B: marca "Audio"
  B->>S: GET /api/products?category=audio
  S->>DB: find + count
  S-->>B: { data: view model, meta: {lang, currency, now} }
  B->>B: renderPartial('catalog-results', data) — MISMA función compilada
  B->>B: reemplaza solo [data-region=catalog-results]; pushState
```
