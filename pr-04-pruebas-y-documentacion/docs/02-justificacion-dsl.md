# 2. Justificación del DSL

¿Por qué Handlebars es mejor que JavaScript puro / template literals para este problema?

El problema de HB-ECOM es **producir el mismo HTML, de forma segura, en dos entornos
(Express y navegador), en dos idiomas y dos monedas**, a partir de datos de MongoDB. Las
alternativas evaluadas:

| Alternativa | Problema principal |
|---|---|
| Template literals + `innerHTML` | Sin escape por defecto (XSS), HTML mezclado con lógica, difícil de reutilizar |
| DOM API (`createElement`) | Muy verbosa; no sirve en el servidor sin un DOM emulado |
| Framework de componentes (React/Vue) | Desplaza al DSL exigido; hidratación con Virtual DOM fuera del alcance |
| **Handlebars precompilado** | Declarativo, escape automático, runtime pequeño y compartido servidor/cliente |

## 2.1 Separación lógica de negocio vs. markup

Handlebars es *logic-less*: una plantilla **no puede** consultar MongoDB, calcular el IGV ni
convertir monedas, porque el lenguaje no tiene expresiones aritméticas ni acceso a módulos.
Eso **fuerza** la arquitectura pedida por la tarjeta:

- `services/` calcula (totales, envío, stock, validaciones de checkout);
- `presenters/` arma el *view model* (precio ya convertido, textos en el idioma elegido);
- `views/` solo **declara** cómo se ve ese view model.

Con template literals nada impide escribir `${items.reduce((s, i) => s + i.price * i.qty, 0) * 1.18}`
en medio del HTML; en Handlebars esa línea no compila.

## 2.2 Seguridad: escape automático

`{{comment}}` escapa siempre; para insertar HTML sin escapar hay que pedirlo **explícitamente**
con `{{{ }}}`, lo que hace auditable cada excepción (en HB-ECOM hay exactamente dos y un test
lo verifica). Con `innerHTML` y template literals la situación es la inversa: todo se inserta
sin escapar salvo que el programador recuerde escapar cada interpolación. La demostración
reproducible está en `/demo/xss` (§3.4).

## 2.3 Mantenibilidad y reutilización (layouts, partials, helpers)

- **Un cambio, un lugar**: la tarjeta de producto (`partials/product-card.hbs`) se usa en el
  inicio, el catálogo, los productos relacionados y, en el navegador, al filtrar. Con JS
  puro habría que mantener una función de servidor y otra de cliente.
- **Helpers como vocabulario del dominio**: `formatCurrency`, `stockBadge`, `ratingStars`,
  `relativeDate`, `t` convierten conceptos del e-commerce en palabras del lenguaje.
- **Plantillas legibles por no programadores**: la estructura HTML es visible tal cual; un
  diseñador puede modificar `checkout.hbs` sin tocar JavaScript.

## 2.4 Isomorfismo con un único artefacto

El compilador de Handlebars emite **funciones JavaScript puras** que solo dependen de un
runtime de ~20 KB. Eso permite compilar **una sola vez** en el build y ejecutar el mismo
artefacto en Node y en el navegador, garantizando por construcción que ambos producen el
mismo HTML (verificado byte a byte en 40 casos de prueba y en el navegador con `?iso=1`).

## 2.5 Costos y límites reconocidos

- Handlebars no tiene herencia de bloques como Jinja2: se resolvió con composición
  `layout(body = template(ctx))`.
- Lógica de presentación compleja (paginación con "…", URLs de filtros) se calcula en los
  presenters, no en la plantilla: más archivos, pero plantillas más simples.
- El escape HTML no cubre todos los contextos (URLs, scripts): se complementó con `safeUrl`,
  `json` y una CSP estricta.
