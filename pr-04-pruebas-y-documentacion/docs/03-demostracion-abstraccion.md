# 3. Demostración de Abstracción

Se compara el mismo componente real de la tienda —la **tarjeta de producto**— escrito con el
DSL y sin él. Ambas versiones producen el mismo HTML para el mismo *view model*.

## 3.1 Ejemplo con el DSL (Handlebars)

`src/views/partials/product-card.hbs` (24 líneas, completo):

```handlebars
<article class="card">
  <a class="card__media" href="{{url}}" tabindex="-1" aria-hidden="true">
    <img src="{{image}}" alt="" loading="lazy" width="480" height="480">
    {{#if discount}}<span class="tag tag--sale">-{{discount}}%</span>{{else if isNew}}<span class="tag tag--new">{{t "product.new"}}</span>{{/if}}
  </a>
  <div class="card__body">
    {{#if category}}<p class="card__category">{{category.name}} · {{brand}}</p>{{/if}}
    <h3 class="card__title"><a href="{{url}}">{{name}}</a></h3>
    <p class="card__desc">{{truncateSafe description 90}}</p>
    <div class="card__rating">{{ratingStars rating}}<span class="muted">({{ratingCount}})</span></div>
    <div class="card__footer">
      {{> price}}
      {{stockBadge stock}}
    </div>
    {{#if inStock}}
    <form class="card__add" action="/carrito/items" method="post" data-add-to-cart>
      <input type="hidden" name="productId" value="{{id}}">
      <input type="hidden" name="slug" value="{{slug}}">
      <input type="hidden" name="qty" value="1">
      <button class="btn btn--ghost btn--block" type="submit" data-label-busy="{{t "product.adding"}}">{{> icon name="cart"}}<span>{{t "product.add"}}</span></button>
    </form>
    {{/if}}
  </div>
</article>
```

Se usa en **4 lugares** (inicio: destacados y novedades; catálogo; relacionados) y en
**2 entornos** (servidor y navegador) sin duplicarse: `{{> product-card}}`.

## 3.2 Ejemplo sin el DSL (JS puro / template literals)

`docs/examples/product-card.vanilla.js` (57 líneas de código). Extracto:

```js
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#x27;').replace(/`/g, '&#x60;').replace(/=/g, '&#x3D;');
}
// … money(), stars(), badge(), truncate() reimplementados a mano …
function productCard(p, { lang, currency }) {
  const tag = p.discount ? `<span class="tag tag--sale">-${p.discount}%</span>`
    : p.isNew ? `<span class="tag tag--new">${escapeHtml(T[lang].new)}</span>` : '';
  const oldPrice = p.compareAtPrice ? `<s class="price__old">${escapeHtml(money(p.compareAtPrice, currency))}</s> ` : '';
  return `
<article class="card">
  <a class="card__media" href="${escapeHtml(p.url)}" tabindex="-1" aria-hidden="true">
    …
    <h3 class="card__title"><a href="${escapeHtml(p.url)}">${escapeHtml(p.name)}</a></h3>
    <p class="card__desc">${escapeHtml(truncate(p.description, 90))}</p>
    …`;
}
```

## 3.3 Comparativa: líneas de código y legibilidad

Medido sobre los archivos del repositorio (`grep -cv '^\s*$'`, sin comentarios):

| Métrica | Handlebars | JS puro | Diferencia |
|---|---|---|---|
| Líneas del componente | **24** | **57** | −58 % |
| Bytes | 1 236 | 3 669 | −66 % |
| Llamadas de escape escritas a mano | **0** (automático) | **18** `escapeHtml(...)` | una omisión = XSS |
| Interpolaciones `${}` / `{{}}` | 25 `{{ }}` | 27 `${ }` | similar, pero en JS cada una decide si escapa |
| Ternarios / concatenaciones condicionales | 0 (bloques `{{#if}}`) | 5 | |
| Reutilización servidor + cliente | 1 archivo precompilado | 2 copias o bundler con duplicación de helpers | |

| Criterio | Handlebars | JS puro |
|---|---|---|
| **Legibilidad** | La estructura HTML se lee de arriba abajo; condiciones como bloques | HTML fragmentado en strings y ternarios; difícil de visualizar |
| **Reutilización** | Partials (`{{> price}}`, `{{> icon}}`) y helpers registrados una vez | Funciones sueltas que hay que importar en cada módulo |
| **Separación de responsabilidades** | El lenguaje impide lógica de negocio en la vista | Nada lo impide |
| **Mantenibilidad** | Cambiar la tarjeta = editar un `.hbs`; el build regenera servidor y cliente | Cambiar en dos lugares o sincronizar manualmente |
| **Seguridad** | Escape por defecto; excepciones explícitas y auditables (`{{{ }}}`) | Inseguro por defecto |
| **i18n / formato** | `{{t "clave"}}`, `{{formatCurrency}}` comunes a toda la app | Diccionarios y formateadores ad hoc |

Los helpers (68 líneas en total para `formatCurrency`, `ratingStars`, `truncateSafe` y
`stockBadge`) se escriben **una vez** y los usan todas las plantillas; la versión JS necesita
reimplementar su equivalente en cada componente o en un módulo compartido que, a diferencia
de Handlebars, no se integra con el escape.

## 3.4 Demo XSS: innerHTML vs. Handlebars (ver `demo-xss/`)

**Criterio de éxito del DSL.** Página en vivo: <http://localhost:3000/demo/xss>.

**Entrada controlada** (comentario de una reseña):

```html
<img src=x onerror="document.body.insertAdjacentHTML('beforeend','<p class=pwned>XSS ejecutado: JavaScript del atacante</p>')">
```

**Caso A — JavaScript puro** (`demo-xss/vulnerable.html`):

```js
list.innerHTML = `
<li class="review">
  <strong>${review.author}</strong>
  <p>${review.comment}</p>
</li>`;
```

HTML resultante (el navegador crea una etiqueta `<img>` real y ejecuta `onerror`):

```html
<li class="review">
  <strong>Ana <b>Torres</b></strong>
  <p><img src=x onerror="document.body.insertAdjacentHTML(...)"></p>
</li>
```

**Caso B — Handlebars** (`src/views/partials/xss-review.hbs`):

```handlebars
{{#with review}}
<li class="review">
  <strong>{{author}}</strong>
  <p>{{comment}}</p>
</li>
{{/with}}
```

HTML resultante (salida real del renderer, ver `tests/unit/xss.test.js`):

```html
<li class="review">
  <strong>Ana &lt;b&gt;Torres&lt;/b&gt;</strong>
  <p>&lt;img src&#x3D;x onerror&#x3D;&quot;document.body.insertAdjacentHTML(&#x27;beforeend&#x27;, …)&quot;&gt;</p>
</li>
```

**Diferencia.** `innerHTML` pasa el texto al parser HTML, que crea elementos y atributos de
evento. Handlebars convierte `& < > " ' \` =` en entidades *antes* de producir el string, por
lo que el parser solo ve texto. Evidencia visual: en la página de demo el caso A muestra la
barra roja "XSS ejecutado" dentro del iframe y el caso B muestra el payload como texto
(capturas en `docs/prototipos/`).

**Aislamiento.** El caso A se sirve en `/demo/xss/vulnerable` con CSP propia
`sandbox allow-scripts` y se embebe con `<iframe sandbox="allow-scripts">`: corre en un
**origen opaco**, sin acceso a las cookies ni al DOM de la tienda. El resto de la app usa
`Content-Security-Policy: script-src 'self'`, que además bloquearía cualquier `onerror` inline.

**Reproducción.** (1) Navegador: `/demo/xss`, editar la entrada y "Ejecutar demostración".
(2) Consola: `node demo-xss/render.js '<svg onload=alert(1)>'`. (3) Pruebas:
`tests/unit/xss.test.js`, `tests/integration/pages.test.js` y el paso XSS de `npm run test:e2e`.

**Además, en la tienda real** el dataset incluye una reseña maliciosa
(`<img src=x onerror=…> <script>alert(document.cookie)</script>`) que en la ficha de
producto se muestra como texto.

**Cuándo el escape automático NO basta** (ver tabla en §1.7): URLs `javascript:` (helper
`safeUrl`), datos dentro de `<script>` (helper `json` + bloque `application/json`), atributos
sin comillas, `{{{triple}}}` y helpers que devuelven `SafeString` sin escapar sus partes.
