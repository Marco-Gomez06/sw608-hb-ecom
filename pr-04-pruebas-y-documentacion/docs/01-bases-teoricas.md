# 1. Bases Teóricas y Fundamentación

## 1.1 Qué es un DSL y cómo se clasifica

Un **lenguaje de dominio específico** (DSL, *Domain-Specific Language*) es un lenguaje de
expresividad limitada, diseñado para un dominio de problema concreto (Fowler, 2010). A cambio
de renunciar a la generalidad de un lenguaje de propósito general (GPL) como JavaScript, ofrece
notación y abstracciones cercanas al dominio, de modo que las soluciones se escriben de forma
más corta, legible y verificable.

| Criterio | Tipos | Ejemplos |
|---|---|---|
| Relación con un lenguaje anfitrión | **Externo** (gramática y herramientas propias) / **Interno** (embebido en un GPL, p. ej. APIs fluidas) | SQL, CSS, Handlebars / jQuery, Mongoose query builder |
| Paradigma | Declarativo / Imperativo | HTML, SQL / Bash |
| Propósito | Consulta, estilo, **plantillas (generación de texto)**, configuración, modelado | SQL, SCSS, **Handlebars**, YAML, UML |
| Forma de ejecución | Interpretado / **Compilado** (traducido a un GPL) | — / Handlebars → funciones JavaScript |

**Handlebars es un DSL externo, declarativo, de plantillas, que se compila a JavaScript.**
Tiene gramática propia (Jison), un parser que produce un AST y un compilador que emite
funciones JS; el dominio que modela es la *generación de documentos HTML a partir de datos*.

## 1.2 Handlebars como DSL de generación de HTML

Handlebars (Yehuda Katz, 2010) extiende Mustache con *helpers*, bloques y partials.
Características relevantes para el proyecto:

- **Lógica mínima (*logic-less*)**: no admite expresiones arbitrarias; solo rutas de datos,
  llamadas a helpers y bloques. Obliga a calcular la lógica de negocio fuera de la vista.
- **Expresiones `{{ruta}}`** con **escape HTML automático**; `{{{ruta}}}` inserta sin escapar.
- **Bloques** `{{#if}}`, `{{#unless}}`, `{{#each}}`, `{{#with}}`, `{{else}}`, con *data
  variables* (`@index`, `@root`) y rutas al contexto padre (`../`).
- **Helpers** (funciones registradas): simples (`{{formatCurrency price}}`), con argumentos
  *hash* (`{{t "catalog.results" count=total}}`), de bloque, y **subexpresiones**
  (`{{t "cart.igv" amount=(formatCurrency igv)}}`).
- **Partials** `{{> nombre contexto clave=valor}}` para composición y reutilización.
- **Compilación y precompilación**: `Handlebars.compile()` en tiempo de ejecución o
  `Handlebars.precompile()` en build; las plantillas precompiladas solo necesitan el
  **runtime** (sin parser ni compilador).

## 1.3 Motor de plantillas, compilación y precompilación

Un **motor de plantillas** combina una plantilla (texto con marcadores) con un contexto de
datos para producir un documento. En Handlebars el ciclo es:

```
fuente .hbs ──parse──▶ AST ──compile──▶ "template spec" (JS) ──Handlebars.template()──▶ función(ctx) ──▶ HTML
```

- **Compilación en runtime**: cada proceso parsea y compila al vuelo (requiere el compilador
  completo, cuesta CPU en la primera petición y expone errores de sintaxis en producción).
- **Precompilación en build**: el paso *parse + compile* se ejecuta una vez en
  `npm run build` (`scripts/build-templates.js`). El artefacto `build/templates.precompiled.js`
  contiene las funciones ya generadas; el servidor y el navegador cargan solo
  `handlebars/runtime`, que **no tiene `compile()`** (verificado en `tests/unit/precompile.test.js`).
- **Caché de plantillas compiladas**: el servidor carga el módulo precompilado una única vez al
  iniciar (`src/server/view/renderer.js`) y reutiliza las mismas funciones en todas las
  solicitudes; el navegador las recibe dentro de `public/js/app.js` (cacheable por HTTP).

## 1.4 Helpers, partials y layouts

| Concepto | Definición | En HB-ECOM |
|---|---|---|
| **Layout** (nivel 1) | Plantilla maestra con la estructura del documento; inserta el cuerpo con `{{{body}}}` | `layouts/main.hbs` |
| **Partial** (nivel 2) | Fragmento reutilizable invocado con `{{> nombre}}` | 22 partials: `header`, `footer`, `product-card`, `catalog-results`, `pagination`, `cart-content`, `cart-summary`, `field`, `alert`, `toast`… |
| **Template** (nivel 3) | Plantilla de una página concreta | 9 templates: `home`, `catalog`, `product`, `cart`, `checkout`, `order-confirmation`, `not-found`, `error`, `xss-demo` |
| **Helper** | Función de presentación registrada en el motor | 10 helpers en `src/shared/helpers/` |

Handlebars no tiene herencia de layouts nativa como Jinja2 (`{% extends %}`); la **herencia se
implementa por composición**: el renderer compartido ejecuta el template de página y pasa su
resultado al layout como `body` (`src/shared/render.js#renderPage`).

## 1.5 Renderizado isomórfico (SSR + activación en cliente)

Una aplicación **isomórfica** (o *universal*) ejecuta el mismo código de vista en servidor y
cliente. Ventajas: primer pintado rápido e indexable (SSR) y actualizaciones parciales sin
recargar (CSR), sin mantener dos implementaciones de la vista.

En frameworks de **Virtual DOM** (React, Vue) la *hidratación* consiste en volver a ejecutar
los componentes en el cliente, reconstruir el árbol virtual, compararlo con el DOM del servidor
y adjuntar los manejadores. **HB-ECOM no hace eso** porque Handlebars produce *strings*, no
un árbol de componentes. El mecanismo implementado es:

1. El servidor ejecuta la plantilla precompilada y envía HTML completo, más un estado mínimo
   en `<script type="application/json" id="__STATE__">`.
2. El navegador carga `app.js` (con `defer`), crea **el mismo renderer** (mismo módulo
   precompilado, mismos helpers, mismo i18n) y **no vuelve a renderizar** la página: solo
   registra manejadores por **delegación de eventos** sobre `document` (atributos
   `data-add-to-cart`, `data-catalog-form`, `data-cart-update`…). Se mide que el arranque
   produce **0 mutaciones** del `<main>` (`HBECOM.bootMutations`).
3. Ante una interacción, el cliente pide a la API el *view model* (el mismo que usó el SSR) y
   ejecuta el **partial** correspondiente para reemplazar solo esa región
   (`[data-region="catalog-results"]`, `cart-content`, `cart-badge`).

Esto se denomina en el proyecto **activación progresiva** (*progressive enhancement*): sin
JavaScript todos los flujos funcionan con formularios HTML normales; con JavaScript se
evitan recargas. La equivalencia se verifica con `?iso=1`, que compara el hash FNV-1a del
HTML del servidor con el generado en el navegador (ver §9 y `tests/unit/isomorphism.test.js`).

## 1.6 Internacionalización (i18n)

La **internacionalización** prepara la aplicación para varios idiomas separando los textos
del código; la **localización** (l10n) aporta los textos y formatos de cada región. HB-ECOM
usa diccionarios JSON jerárquicos (`src/locales/es.json`, `en.json`) y el helper `{{t "clave"}}`
con interpolación (`{count}`) y plurales (`Intl.PluralRules`). Los formatos de moneda y fecha
usan la API estándar `Intl` (`NumberFormat`, `RelativeTimeFormat`, `DateTimeFormat`), presente
tanto en Node como en los navegadores, lo que garantiza resultados idénticos en ambos lados.

## 1.7 Escape automático y XSS

El **Cross-Site Scripting** (XSS) ocurre cuando datos controlados por un atacante se insertan
en una página y el navegador los interpreta como código. Con JavaScript puro es habitual
construir HTML con *template literals* e insertarlo con `innerHTML`, que **interpreta** todo
el texto como markup.

Handlebars, en `{{expresión}}`, aplica `escapeExpression`, que reemplaza
`& < > " ' \` =` por entidades HTML: el texto se muestra pero **no se convierte en
etiquetas**. El escape HTML protege el **contexto de contenido y de atributos entre comillas**,
pero no todos los contextos (OWASP XSS Prevention Cheat Sheet):

| Contexto | ¿Basta el escape HTML? | Medida en HB-ECOM |
|---|---|---|
| Texto entre etiquetas, atributos con comillas | Sí | `{{ }}` en todas las plantillas |
| URL en `href`/`src` (`javascript:…`) | **No** | helper `safeUrl` (solo `http(s)`, rutas relativas, `#`, `mailto:`) |
| Dentro de `<script>` / atributos `on*` | **No** | estado en `<script type="application/json">` serializado con `json` (escapa `< > &`); sin JS inline; CSP `script-src 'self'` |
| Triple llave `{{{ }}}` | **No** (desactiva el escape) | solo para `body` (HTML ya generado por el DSL) y `json` (serializado y escapado); verificado por test |
| Helpers que devuelven `SafeString` | Depende del helper | `ratingStars` y `stockBadge` escapan todo texto interpolado |

### Referencias

- Fowler, M. (2010). *Domain-Specific Languages*. Addison-Wesley.
- Mernik, M., Heering, J., & Sloane, A. M. (2005). When and how to develop domain-specific languages. *ACM Computing Surveys, 37*(4).
- Handlebars.js — <https://handlebarsjs.com/guide/> y <https://handlebarsjs.com/api-reference/>.
- OWASP — *Cross Site Scripting Prevention Cheat Sheet*.
- MDN — `Intl`, `innerHTML` (consideraciones de seguridad), Content-Security-Policy.
