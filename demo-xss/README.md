# Demo XSS — criterio de éxito del DSL

Mismo fragmento (una reseña de usuario) generado de dos formas con la misma entrada.

| Caso | Archivo | Mecanismo | Resultado con `<img src=x onerror=…>` |
|---|---|---|---|
| A — JS puro | `vulnerable.html` | `innerHTML` + template literal | Se crea la etiqueta `<img>` y `onerror` **ejecuta JavaScript** |
| B — Handlebars | `src/views/partials/xss-review.hbs` | `{{comment}}` (escape automático) | Se muestra el texto `<img …>`; **no se crea ninguna etiqueta** |

## Cómo reproducirla

1. En la aplicación: `npm run dev` y abrir <http://localhost:3000/demo/xss>. Se puede editar la entrada.
   El caso A corre en un `<iframe sandbox="allow-scripts">` (origen opaco), aislado de la tienda.
2. En consola: `node demo-xss/render.js '<img src=x onerror=alert(1)>'` imprime ambos HTML.
3. Prueba automatizada: `tests/unit/xss.test.js` y `tests/integration/pages.test.js`.

Las reseñas del dataset semilla incluyen un intento de XSS (autor "Hacker"): en la ficha de
producto se muestra como texto gracias al mismo mecanismo.

Ver `docs/03-demostracion-abstraccion.md` §3.4 para el análisis completo y los contextos
donde el escape HTML **no** es suficiente.
