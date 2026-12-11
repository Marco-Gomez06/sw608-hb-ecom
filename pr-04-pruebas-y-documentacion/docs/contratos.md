# Contratos entre módulos

## Estructura de carpetas

```
src/server/   config · models · repositories · services · presenters · controllers · routes · middleware · view · errors
src/shared/   helpers/ · i18n.js · render.js · hash.js      (debe ejecutarse en Node y en el navegador: sin fs, sin mongoose)
src/client/   código solo de navegador (ES modules, empaquetado por esbuild)
src/views/    layouts/ · partials/ · templates/   (.hbs)
src/locales/  es.json · en.json
scripts/      build · dev · seed · images
tests/        unit/ · integration/ · e2e/ · support/
```

Regla: `shared` no importa de `server` ni de `client`; `client` no importa de `server`.

## Contexto de vista: `{ lang, user, cart, products[], meta }`

Contexto raíz de toda página (lo arma `src/server/view/pageContext.js`):

```js
{
  lang: 'es' | 'en', currency: 'PEN' | 'USD', now: Number /* epoch ms */,
  page: 'home' | 'catalog' | 'product' | 'cart' | 'checkout' | 'order-confirmation' | 'not-found' | 'error' | 'xss-demo',
  title?: String, titleKey?: String, breadcrumbs?: [{ label | labelKey, url? }], alert?: { type, message },
  languages: [{ code, label, short, active, url }], currencies: [{ code, label, active, url }],
  cartBadge: { count }, nav: { [page]: true },
  state: { page, lang, currency, now, iso? },   // serializado en #__STATE__
  // + datos de la página: featured/newest/categories | catalog | product | cart | form | order
}
```

Los partials renderizados en el cliente reciben `Object.assign({}, viewModel, { lang, currency, now })`.
Los view models se documentan en `docs/08-modelo-datos-api.md`. **Todos los importes llegan ya
convertidos** a `currency`; las plantillas solo formatean.

## Registro de helpers (`src/shared/helpers/index.js`)

| Helper | Firma | Devuelve |
|---|---|---|
| `formatCurrency` | `amount [currency]` | string (`S/ 10.00`, `$10.00`); `—` si es inválido |
| `relativeDate` | `date` (usa `@root.now`) | string (`hace 3 días`) |
| `ratingStars` | `rating` | SafeString con 5 `<span class="star star--full|half|empty">` y `aria-label` |
| `truncateSafe` | `text [length=120]` | string plano (se escapa al imprimir) |
| `stockBadge` | `stock` | SafeString `<span class="badge badge--ok|low|out">` |
| `t` | `"clave" [k=v…] [lang="en"]` | string traducido e interpolado |
| `formatDate` | `date` | string localizado (zona America/Lima) |
| `safeUrl` | `url` | la URL si es http(s)/relativa/#/mailto, si no `#` |
| `eq` | `a b` | boolean |
| `concat` | `a b …` | string |
| `json` | `obj` | JSON con `< > &` escapados (solo para `#__STATE__`) |

Un helper nuevo se agrega en un archivo propio, se registra en `index.js` y se añade a
`HELPER_NAMES` (lo usa la precompilación como `knownHelpers`).

## Convención de claves i18n

- Jerárquicas por pantalla/componente: `nav.*`, `catalog.*`, `product.*`, `cart.*`, `checkout.*`, `order.*`, `errors.*`, `validation.*`, `xss.*`.
- Interpolación con llaves simples: `"Página {page} de {pages}"` ↔ `{{t "pagination.page" page=n pages=total}}`.
- Plurales como objeto `{ "zero"?, "one", "other" }` y parámetro `count`.
- Toda clave debe existir en `es.json` y `en.json` (lo verifica `tests/unit/i18n.test.js`). Una clave inexistente se muestra literal y se registra en consola.

## Rutas y API

Ver `docs/08-modelo-datos-api.md` y `docs/openapi.yaml`. Respuestas JSON: `{ data, meta: { lang, currency, now }, message? }`;
errores: `{ error: { status, code, message, details? } }`.
