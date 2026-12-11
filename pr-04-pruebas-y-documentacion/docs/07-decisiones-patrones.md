# 7. Decisiones de Diseño y Patrones (arquitectura + GoF)

## Módulo 1 / Integrante 1 (M1 · Núcleo DSL) — [APELLIDO]

- **ADR-01 Precompilación en build con `knownHelpers` y `preventIndent`.** Las 32 unidades se compilan una vez; `preventIndent` garantiza que un partial produce el mismo string solo o embebido (requisito para comparar regiones).
- **ADR-02 Herencia por composición** (`layout(body = template(ctx))`) porque Handlebars no tiene `extends`.
- **Patrón Registry**: `registerHelpers()` registra todos los helpers en una instancia aislada (`Handlebars.create()`), sin estado global.
- **Patrón Factory**: helpers que necesitan dependencias (`ratingStars`, `stockBadge`, `t`) se construyen con `(Handlebars, i18n) => helper`.

## Módulo 2 / Integrante 2 (M2 · Isomorfismo + i18n) — [APELLIDO]

- **ADR-03 Un único renderer compartido** (`createRenderer({ Handlebars, precompiled, i18n })`): misma función en Node y en el bundle → equivalencia por construcción.
- **ADR-04 Activación sin re-render** en lugar de hidratación tipo Virtual DOM: el SSR ya es HTML final; el cliente solo usa delegación de eventos y actualiza *regiones*.
- **ADR-05 Estado inicial como datos (`type="application/json"`)** para permitir una CSP sin `unsafe-inline`.
- **ADR-06 `now` en el contexto**: `relativeDate` usa `@root.now` para que servidor y navegador generen el mismo texto.
- **Patrón Observer** (delegación de eventos sobre `document`) y **Mediator** (`ui.js` centraliza regiones, toasts y API).

## Módulo 3 / Integrante 3 (M3 · Backend + datos + catálogo) — [APELLIDO]

- **ADR-07 Arquitectura en capas** routes → controllers → services → repositories → models.
- **ADR-08 Presenters / View Models**: el contrato de datos de las plantillas es independiente de Mongoose; la API JSON devuelve los mismos view models.
- **ADR-09 Precios en PEN** y conversión al presentar (evita inconsistencias en órdenes).
- **ADR-10 Búsqueda por regex escapada** sobre nombre/marca/etiquetas (permite coincidencias parciales; el dataset es pequeño) e índices para filtros y orden.
- **Patrón Repository** y **Data Mapper** (Mongoose).

## Módulo 4 / Integrante 4 (M4 · Carrito + checkout + calidad) — [APELLIDO]

- **ADR-11 Carrito en MongoDB** identificado por cookie httpOnly (persistencia entre sesiones, TTL 30 días).
- **ADR-12 Reserva de stock atómica sin transacciones**: `updateOne({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })` con reversión (patrón **Compensating Transaction**), porque un MongoDB standalone no soporta transacciones multi-documento.
- **ADR-13 Validación solo en el servidor** (una sola fuente de verdad); el cliente usa atributos HTML (`required`, `type="email"`) para feedback inmediato.
- **ADR-14 Progressive enhancement**: cada interacción tiene ruta HTML (POST + redirect 303) y ruta JSON.
- **Patrón Strategy** implícito en los métodos de pago (`card`, `yape`, `cash`).

## Listado consolidado

| ADR | Decisión | Alternativa descartada | Motivo |
|---|---|---|---|
| 01 | Precompilar en build | `Handlebars.compile` por request / caché en memoria tras compilar | Requisito de la tarjeta; runtime sin compilador |
| 03 | Renderer compartido | Render distinto en cliente | Garantiza mismo HTML |
| 04 | Activación sin re-render | Re-render total en el cliente | Parpadeo y trabajo duplicado |
| 05 | JSON en `<script type="application/json">` | `window.__STATE__ = …` inline | CSP estricta |
| 07 | Capas + presenters | Lógica en controladores | Separación de responsabilidades |
| 11 | Carrito en MongoDB | `localStorage` / sesión en memoria | Persistencia real y validación de stock en servidor |
| 12 | Decremento condicional + compensación | Transacciones | Funciona en MongoDB standalone |
| — | esbuild para el bundle | Webpack | Una dependencia, sin configuración |
| — | SVG generados para imágenes | Imágenes externas | Reproducible sin Internet |
