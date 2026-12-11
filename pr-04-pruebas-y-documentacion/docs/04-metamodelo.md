# 4. Metamodelo del DSL

El metamodelo describe la **sintaxis abstracta** del subconjunto de Handlebars que usa
HB-ECOM: qué conceptos existen, cómo se relacionan y qué restricciones deben cumplir. Se
deriva del AST real de Handlebars 4.7 (`Program`, `MustacheStatement`, `BlockStatement`,
`PartialStatement`, `ContentStatement`, `SubExpression`, `PathExpression`, `Hash`…) y se
extiende con los conceptos propios del proyecto (Layout, nivel de plantilla, TranslationKey,
Region, ViewModel).

## 4.1 Sintaxis abstracta (metaclases)

| Metaclase | Descripción | Atributos | Ejemplo en el proyecto |
|---|---|---|---|
| **TemplateUnit** *(abstracta)* | Archivo `.hbs` compilado a una función | `name`, `source`, `level` | — |
| **Layout** | Nivel 1: documento completo; tiene exactamente un `BodySlot` | — | `layouts/main.hbs` |
| **Partial** | Nivel 2: fragmento reutilizable | — | `partials/product-card.hbs` |
| **PageTemplate** | Nivel 3: contenido de una página | `route` | `templates/catalog.hbs` |
| **Program** | Secuencia ordenada de sentencias (cuerpo de una unidad o de un bloque) | `body: Statement[*]` | contenido de cada `.hbs` |
| **Statement** *(abstracta)* | Elemento de un programa | `loc` | — |
| **Content** | Texto/HTML literal | `value: String` | `<article class="card">` |
| **Comment** | Comentario `{{!-- --}}` | `value` | — |
| **Mustache** | Expresión de salida | `escaped: Boolean` | `{{name}}`, `{{{body}}}` |
| **Block** | Sentencia con programa interno y alternativo | `program`, `inverse` | `{{#each products}}…{{else}}…{{/each}}` |
| **PartialCall** | Inclusión de un partial | `name`, `context?`, `hash?` | `{{> product-card}}`, `{{> quantity id="buy-qty" max=maxQty}}` |
| **Expression** *(abstracta)* | Algo evaluable | — | — |
| **PathExpression** | Ruta en el contexto | `parts[*]`, `depth`, `data: Boolean` | `product.name`, `../currency`, `@root.lang`, `@index` |
| **Literal** | Valor constante | `value: String\|Number\|Boolean` | `"cart"`, `90`, `true` |
| **SubExpression** | Llamada anidada a helper | — | `(formatCurrency igv)`, `(eq type "error")` |
| **HelperCall** | Invocación: `Mustache` o `SubExpression` cuyo `path` resuelve a un `Helper` | `params[*]`, `hash` | `{{t "catalog.results" count=total}}` |
| **Hash / HashPair** | Argumentos con nombre | `key`, `value: Expression` | `count=total` |
| **Helper** | Función registrada en el motor | `name`, `kind: simple\|block`, `returnsSafeString` | `formatCurrency`, `ratingStars`, `if`, `each` |
| **BuiltInHelper** ⊂ Helper | Helpers del lenguaje | — | `if`, `unless`, `each`, `with`, `lookup` |
| **CustomHelper** ⊂ Helper | Helpers del proyecto | `module` | 10 en `src/shared/helpers/` |
| **TranslationKey** | Clave jerárquica de i18n usada como literal del helper `t` | `key`, `params[*]` | `"cart.igv"` + `amount` |
| **Dictionary** | Diccionario JSON por idioma | `lang` | `es.json`, `en.json` |
| **Context** | Objeto de datos con que se ejecuta una unidad | `root`, `data (@index, @root)` | view model + `lang`, `currency`, `now` |
| **ViewModel** | Estructura de datos que define el contrato servidor↔cliente | campos tipados | `CatalogVM`, `CartVM`, `ProductVM`, `OrderVM` |
| **Region** | Zona del DOM actualizable en el cliente con un Partial | `name` | `data-region="catalog-results"` |

## 4.2 Diagrama UML de metaclases y metasociaciones

```mermaid
classDiagram
  direction LR
  class TemplateUnit {
    <<abstract>>
    name: String
    source: String
    level: 1..3
  }
  class Layout
  class Partial
  class PageTemplate { route: String }
  TemplateUnit <|-- Layout
  TemplateUnit <|-- Partial
  TemplateUnit <|-- PageTemplate
  TemplateUnit "1" *-- "1" Program : body

  class Program
  class Statement { <<abstract>> }
  Program "1" *-- "0..*" Statement : body {ordered}
  class Content { value: String }
  class Comment { value: String }
  class Mustache { escaped: Boolean }
  class Block
  class PartialCall
  Statement <|-- Content
  Statement <|-- Comment
  Statement <|-- Mustache
  Statement <|-- Block
  Statement <|-- PartialCall
  Block "1" *-- "1" Program : program
  Block "1" *-- "0..1" Program : inverse

  class Expression { <<abstract>> }
  class PathExpression { parts: String[*]; depth: Int; data: Boolean }
  class Literal { value }
  class SubExpression
  Expression <|-- PathExpression
  Expression <|-- Literal
  Expression <|-- SubExpression
  Mustache "1" *-- "1" Expression : path
  Mustache "1" *-- "0..*" Expression : params
  Block "1" *-- "1" PathExpression : helper
  Block "1" *-- "0..*" Expression : params
  SubExpression "1" *-- "1" PathExpression : helper
  SubExpression "1" *-- "0..*" Expression : params
  class Hash
  class HashPair { key: String }
  Hash "1" *-- "1..*" HashPair
  HashPair "1" *-- "1" Expression : value
  Mustache "1" *-- "0..1" Hash
  Block "1" *-- "0..1" Hash
  SubExpression "1" *-- "0..1" Hash
  PartialCall "1" *-- "0..1" Expression : context
  PartialCall "1" *-- "0..1" Hash
  PartialCall "0..*" --> "1" Partial : invokes

  class Helper { name: String; kind: simple|block; returnsSafeString: Boolean }
  class BuiltInHelper
  class CustomHelper { module: String }
  Helper <|-- BuiltInHelper
  Helper <|-- CustomHelper
  PathExpression "0..*" --> "0..1" Helper : resolvesTo

  class TranslationKey { key: String }
  class Dictionary { lang: es|en }
  Literal "0..1" --> "0..1" TranslationKey : when arg of t
  TranslationKey "1..*" --> "2" Dictionary : definedIn

  class Context
  class ViewModel
  TemplateUnit "1" ..> "1" Context : rendered with
  Context "1" o-- "1" ViewModel : root
  class Region { name: String }
  Region "1" --> "1" Partial : rendered by
  PageTemplate "1" --> "0..*" Region : declares
  Layout "1" --> "1" PageTemplate : wraps (body)
```

Lectura de las metasociaciones principales:

- **Composición** `TemplateUnit ◆— Program ◆— Statement`: cada archivo es un programa, una lista
  ordenada de sentencias; los `Block` contienen a su vez un `program` y opcionalmente un
  `inverse` (la rama `{{else}}`), lo que da la estructura recursiva del lenguaje.
- **Invocación** `PartialCall → Partial`: es la única forma de composición entre unidades
  (nivel 3 → nivel 2, nivel 2 → nivel 2). El Layout envuelve al PageTemplate por la ranura `body`.
- **Resolución** `PathExpression → Helper`: un identificador en posición de llamada
  (`{{formatCurrency price}}`) se resuelve contra el registro de helpers; si no, contra el contexto.
- **i18n** `Literal → TranslationKey → Dictionary`: el primer parámetro literal de `t` debe
  existir en ambos diccionarios.
- **Isomorfismo** `Region → Partial` y `Context ◆ ViewModel`: el mismo partial y el mismo view
  model producen la región en servidor y en navegador.

## 4.3 Restricciones (OCL informal)

| ID | Restricción | Cómo se garantiza |
|---|---|---|
| R1 | Un `Layout` contiene exactamente un `Mustache` no escapado con `path = body`. | Revisión + `tests/unit/xss.test.js` (lista de `{{{ }}}` permitidos) |
| R2 | `Mustache.escaped = false` solo si `path ∈ {body, json}`. | `tests/unit/xss.test.js` |
| R3 | Todo `PartialCall.name` referencia un `Partial` existente. | Handlebars lanza "The partial … could not be found" al ejecutar; las pruebas renderizan todas las páginas y partials |
| R4 | No hay ciclos en el grafo `PartialCall → Partial`. | Revisión (sin recursión en las plantillas) |
| R5 | Todo `HelperCall` referencia un `Helper` registrado (`knownHelpers` en precompilación). | `scripts/build-templates.js` + pruebas de render |
| R6 | El primer parámetro de `t` es un `Literal` o `SubExpression` cuyo valor es una `TranslationKey` definida en **todos** los `Dictionary`. | `tests/unit/i18n.test.js` (paridad de claves es/en) y fallback visible |
| R7 | Un `CustomHelper` con `returnsSafeString = true` escapa todo texto interpolado. | `ratingStars`, `stockBadge` + `tests/unit/helpers.test.js` |
| R8 | Las plantillas no acceden a la base de datos ni ejecutan lógica de negocio: el `Context` solo contiene `ViewModel`s planos serializables a JSON. | Arquitectura (presenters) + `tests/unit/isomorphism.test.js` serializa los contextos con `JSON.stringify` |
| R9 | Para todo `Region r` y contexto `c`: `render_servidor(r.partial, c) = render_navegador(r.partial, c)`. | `tests/unit/isomorphism.test.js`, `?iso=1`, `npm run test:e2e` |
| R10 | Todas las `TemplateUnit` se compilan en build; en runtime no existe el compilador. | `handlebars/runtime` + `precompile.test.js` (`hb.compile === undefined`) |
| R11 | `PageTemplate` solo invoca `Partial` (no otros `PageTemplate` ni `Layout`). | Revisión de `templates/` |

## 4.4 Mapeo a sintaxis concreta (`{{...}}`, `{{> }}`, `{{#each}}`)

| Metaclase / combinación | Sintaxis concreta | Ejemplo real (archivo) |
|---|---|---|
| Content | texto/HTML | `<div class="card__footer">` (`product-card.hbs`) |
| Mustache (escaped) + PathExpression | `{{ruta}}` | `{{product.name}}` (`product.hbs`) |
| Mustache (no escapado) | `{{{ruta}}}` | `{{{body}}}` (`main.hbs`) |
| PathExpression con `depth` | `../ruta` | `{{formatCurrency unitPrice ../currency}}` (`order-items.hbs`) |
| PathExpression con `data` | `@root.x`, `@index` | `{{t "catalog.price" currency=@root.currency}}` |
| HelperCall (simple) | `{{helper arg1 arg2}}` | `{{formatCurrency price}}`, `{{stockBadge stock}}` |
| HelperCall + Hash | `{{helper arg clave=valor}}` | `{{t "catalog.results" count=total}}` |
| SubExpression | `(helper args)` | `{{t "cart.igv" amount=(formatCurrency igv)}}` |
| Block (built-in `if` + inverse) | `{{#if x}}…{{else}}…{{/if}}` | `{{#if inStock}}<form…>{{/if}}` |
| Block encadenado | `{{else if y}}` | `{{#if discount}}…{{else if isNew}}…{{/if}}` |
| Block (`each`) + inverse | `{{#each lista}}…{{else}}…{{/each}}` | `{{#each items}}<li>…</li>{{/each}}` (`pagination.hbs`) |
| Block (`with`) | `{{#with obj}}…{{/with}}` | `{{#with product}}` (`product.hbs`) |
| Block (`unless`) | `{{#unless x}}` | `{{#unless count}} is-empty{{/unless}}` |
| Helper built-in `lookup` | `(lookup obj clave)` | `{{lookup errors name}}` (`field.hbs`) |
| PartialCall sin contexto | `{{> nombre}}` | `{{> header}}` |
| PartialCall con contexto | `{{> nombre ctx}}` | `{{> catalog-results catalog}}` |
| PartialCall con Hash | `{{> nombre k=v}}` | `{{> field name="email" type="email" labelKey="checkout.email" required=true}}` |
| PartialCall paramétrico (polimorfismo) | `{{> icon name="…"}}` | `{{> icon name="cart"}}` |
| TranslationKey | literal de `t` | `{{t "checkout.placeOrder" amount=(formatCurrency ../cart.total)}}` |
| Layout ⟶ PageTemplate | composición en `render.js` | `layout({ ...ctx, body: template(ctx) })` |
| Region | atributo HTML + partial | `<div data-region="cart-content">{{> cart-content cart}}</div>` |

### Ejemplo de árbol de sintaxis abstracta

`{{t "cart.freeShippingHint" amount=(formatCurrency missingForFreeShipping)}}` (`cart-summary.hbs`):

```
Mustache(escaped=true)
├── path: PathExpression(parts=[t])            ──resolvesTo──▶ CustomHelper "t"
├── params: [ Literal("cart.freeShippingHint") ──▶ TranslationKey ──definedIn──▶ es.json, en.json ]
└── hash: Hash
    └── HashPair(key="amount")
        └── SubExpression
            ├── path: PathExpression(parts=[formatCurrency]) ──▶ CustomHelper "formatCurrency"
            └── params: [ PathExpression(parts=[missingForFreeShipping]) ]
```
