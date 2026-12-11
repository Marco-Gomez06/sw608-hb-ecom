# 10. Guion de Casos de Prueba y Demo en Vivo

**Entorno de la demo: https://hb-ecom.vercel.app** (despliegue en Vercel con MongoDB Atlas).
La demo se hace sobre la URL pública; `localhost` queda solo como plan B (ver al final).

**Preparación (antes de la exposición)**

1. Abrir https://hb-ecom.vercel.app con DevTools (pestañas *Elements*, *Network*, *Console*) y
   recorrer una vez portada, catálogo y carrito para que la función de Vercel quede "caliente".
2. Restaurar los datos de la demo en Atlas desde una PC con el repo (no hace falta levantar la app):

   ```bash
   MONGO_URI="<cadena de conexión de Atlas>" npm run seed:reset
   ```

3. Tener abierto MongoDB Compass (o `mongosh "<cadena de conexión de Atlas>"`) conectado a la base
   de Atlas, para mostrar `carts`, `orders` y `products`.
4. En una terminal local con el repo, tener listo `npm test` para D-09 y D-18.

| ID | Caso | Módulo | Pasos | Resultado esperado |
|---|---|---|---|---|
| D-01 | Aplicación desplegada | M3 | Abrir https://hb-ecom.vercel.app; en Vercel, mostrar el log del último build; en Compass, las colecciones de Atlas | El log del build muestra `[templates] 32 plantillas precompiladas…`; la tienda responde en la URL pública; Atlas tiene 6 categorías y 36 productos |
| D-02 | Precompilación (no runtime) | M1 | Abrir `build/templates.precompiled.js` y `build/manifest.json`; en *Network* ver que solo se descarga `app.js` (sin `.hbs`); en consola: `HBECOM.renderer.hb.compile` | Funciones JS generadas, 32 plantillas en 3 niveles; `compile` es `undefined` (solo runtime) |
| D-03 | Arquitectura de 3 niveles | M1 | Abrir `layouts/main.hbs`, `templates/catalog.hbs`, `partials/catalog-results.hbs`, `partials/product-card.hbs` | Layout → template → partials (`{{> …}}`) |
| D-04 | Catálogo | M3 | Ir a **Catálogo**; buscar "audífonos"; filtrar "Audio"; precio 100–500; "4 estrellas o más"; "Solo con stock"; ordenar "Precio: menor a mayor"; ir a página 2; botón Atrás | Resultados correctos; URL actualizada; *Network* muestra `GET /api/products?...` (JSON) sin recarga del documento |
| D-05 | Helpers personalizados | M1 | En una tarjeta y en la ficha señalar: precio (`formatCurrency`), estrellas con media (`ratingStars`), descripción truncada (`truncateSafe`), badge "Últimas N unidades"/"Agotado" (`stockBadge`), "Publicado hace 3 días" (`relativeDate`), textos (`t`) | Cada helper visible en la UI; mostrar `src/shared/helpers/index.js` |
| D-06 | Detalle del producto | M3 | Abrir "Audífonos inalámbricos…"; cambiar imagen de la galería; usar − / +; revisar características, reseñas y relacionados | Galería interactiva; cantidad limitada al stock |
| D-07 | Cambio de idioma y moneda | M2 | Pulsar **EN** y luego **USD**; navegar a otra página; recargar | Todo en inglés, precios en $ (S/ 399 → $106.40); persiste (cookies `lang`, `currency`) |
| D-08 | Renderizado isomórfico | M2 | Abrir `/productos?iso=1`; en consola ver `HBECOM.isoCheck` y `HBECOM.bootMutations`; *View source* vs *Elements* | Aviso "Isomorfismo verificado… hash xxxxxxxx"; `ok: true`, `sameString: true`, `sameDom: true`; `bootMutations: 0` (sin re-render ni parpadeo) |
| D-09 | Isomorfismo (prueba) | M2 | `npx jest tests/unit/isomorphism.test.js` | 41 pruebas pasan: HTML idéntico servidor/navegador |
| D-10 | Carrito | M4 | Agregar 2 unidades desde la ficha; en el carrito subir cantidad con +, bajar, eliminar un producto; intentar agregar más unidades que el stock ("Power bank", stock 1) | Toast y contador actualizados sin recarga; totales, envío y "Te faltan S/ … para envío gratis" recalculados; mensaje de stock insuficiente |
| D-11 | Persistencia del carrito | M4 | Cerrar la pestaña y volver a abrir `/carrito`; en Compass/mongosh (Atlas): `db.carts.find()` | El carrito se conserva; documento con `cartId` e ítems |
| D-12 | Checkout: validaciones | M4 | Ir a pagar; enviar con celular "12" y tarjeta `4242 4242 4242 4241`; luego tarjeta `4000 0000 0000 0002` | Campos marcados con mensajes (HTTP 422); luego "El pago fue rechazado…" (402); datos válidos se conservan |
| D-13 | Checkout: compra | M4 | Usar `4242 4242 4242 4242`, venc. `12/30`, CVV `123` (o Yape / contra entrega) | Página de confirmación con número `HB-AAMMDD-XXXXXX`; carrito vacío |
| D-14 | Persistencia en MongoDB | M4 | En Compass/mongosh (Atlas): `db.orders.find().sort({createdAt:-1}).limit(1).pretty()` y `db.products.findOne({slug:"…"}, {stock:1})` | Orden con ítems, totales en PEN, `payment.last4: "4242"` (sin número completo); stock descontado |
| D-15 | Demostración XSS | M1 | Ir a **Demostración XSS** (pie de página); ejecutar con el payload por defecto; probar `<svg onload=alert(1)>`; abrir una ficha con la reseña de "Hacker" | Caso A: barra roja "XSS ejecutado" en el iframe aislado; Caso B: el payload se ve como texto y el "HTML generado" muestra `&lt;img…`; en la ficha la reseña maliciosa aparece como texto |
| D-16 | Sin JavaScript | M2 | DevTools → *Disable JavaScript*; repetir filtro y agregar al carrito | Funciona con recargas completas (formularios HTML) |
| D-17 | Errores | M3 | Abrir `/productos/no-existe` y `/no-existe` | Página 404 traducida |
| D-18 | Pruebas automatizadas | M4 | En la terminal local: `npm test`; E2E contra el despliegue: `BASE_URL=https://hb-ecom.vercel.app npm run test:e2e` (crea una orden real: después correr `seed:reset`) | 118 pruebas pasan, cobertura > 60 %; 9/9 pasos E2E |

## Ensayo y plan de contingencia

- **Ensayo**: recorrer el guion completo sobre https://hb-ecom.vercel.app al menos una vez, sin pausas, con cada integrante en su parte.
- **Datos alterados durante la demo**: `MONGO_URI="<Atlas>" npm run seed:reset` restaura catálogo y vacía pedidos/carritos en Atlas.
- **Plan B, si la URL pública falla** (sin Internet o Vercel caído): levantar la app en local con Docker,
  `docker compose up --build` (y `docker compose --profile seed run --rm seed` para los datos), y seguir
  el mismo guion en `http://localhost:3000`, mostrando `mongosh hb_ecom` en lugar de Atlas.
  Sin Docker: `npm install && npm run build && npm run seed:reset && npm start` con MongoDB local.
- **Puerto ocupado (solo plan B)**: `PORT=3001 npm start`.
- **Si falla el navegador**: mostrar `npm run test:e2e` y las capturas de `docs/prototipos/`.

## Resultados del ensayo

Ensayo del 2026-12-11 sobre https://hb-ecom.vercel.app. Lo hizo Marco con Claude Code, mediante
peticiones HTTP a la URL pública, Chrome sin interfaz (playwright-core) y `npm test` en local.
Para no dejar pedidos en Atlas, no se creó ninguna orden real en la URL pública: D-13, D-14 y el E2E
de D-18 quedan pendientes para el ensayo presencial, seguidos de `seed:reset` sobre Atlas. Los carritos
que se usaron en D-10, D-11 y D-16 se vaciaron al terminar.

| Caso | Fecha | Resultado (OK / Falla) | Observación |
|---|---|---|---|
| D-01 | 2026-12-11 | OK (parcial) | La URL responde 200 y `/health` da `{"status":"ok","db":"up"}`. La API devuelve 36 productos y 6 categorías. No se revisó el log de build de Vercel ni Compass. |
| D-02 | 2026-12-11 | OK | `build/manifest.json` tiene 32 plantillas (1 layout, 9 templates, 22 partials). En Chrome solo se descarga `/js/app.js`, sin ningún `.hbs`, y `HBECOM.renderer.hb.compile` es `undefined`. |
| D-03 | 2026-12-11 | OK | Los 4 archivos existen. `catalog.hbs` incluye `{{> catalog-results}}`, y este incluye `{{> product-grid}}`. |
| D-04 | 2026-12-11 | OK | `GET /api/products` con "audífonos" + Audio + 100–500 + 4★ + con stock + precio ascendente devuelve 2 productos (189 y 399) en orden. La página 2 trae 12 productos ordenados. No se probó el botón Atrás. |
| D-05 | 2026-12-11 | No ensayado | Solo se comprobó que los 5 helpers existen en `src/shared/helpers/index.js`. Falta revisarlos visualmente en la UI. |
| D-06 | 2026-12-11 | OK (parcial) | La ficha de "audifonos-inalambricos-anc" tiene 3 imágenes, stock 24, `maxQty` 10, 1 reseña y 4 relacionados. No se probaron en el navegador la galería ni los botones −/+. |
| D-07 | 2026-12-11 | OK | Con cookies `lang=en; currency=USD` el nombre sale en inglés y el precio es 106.4 (S/ 399 / 3.75). |
| D-08 | 2026-12-11 | OK | En `/productos?iso=1`: `isoCheck.ok: true`, `sameString: true`, `sameDom: true`, hash `854a0fbb` igual en servidor y cliente, `bootMutations: 0`. No se leyó el texto del aviso en pantalla. |
| D-09 | 2026-12-11 | OK | `npx jest tests/unit/isomorphism.test.js`: 41 pruebas pasan. |
| D-10 | 2026-12-11 | OK (API) | Gorra ×2: subtotal 138, envío 15, faltan 61. Con ×3: subtotal 207 y envío 0. Pedir una segunda unidad del Power bank da 409 "No hay stock suficiente… (disponible: 1)". No se revisaron el toast ni el contador en pantalla. |
| D-11 | 2026-12-11 | OK (parcial) | Otra sesión con la misma cookie `hb_cart` ve el mismo carrito (4 unidades). No se abrió Compass. |
| D-12 | 2026-12-11 | OK | Celular "12" y tarjeta `…4241` dan 422 con errores en `phone` y `cardNumber`. La tarjeta `4000 0000 0000 0002` da 402 "El pago fue rechazado…". |
| D-13 | — | No ensayado | Crea una orden real en Atlas. Queda para el ensayo presencial. Localmente lo cubren `shop.test.js` y `orders.test.js`. |
| D-14 | — | No ensayado | Depende de D-13 y de acceso a Atlas desde Compass. |
| D-15 | 2026-12-11 | OK (parcial) | `/demo/xss` carga. En `/productos/barra-de-sonido-dolby` la reseña de "Hacker" sale escapada (`&lt;img src&#x3D;x…`, `&lt;script&gt;…`). No se ejecutaron los casos A/B del iframe. |
| D-16 | 2026-12-11 | OK (HTTP) | El filtro por GET da 200. Agregar con el formulario HTML (`POST /carrito/items`) da 303 → `/carrito` y el producto aparece; eliminarlo deja "Tu carrito está vacío". No se probó con JavaScript desactivado en el navegador. |
| D-17 | 2026-12-11 | OK | `/productos/no-existe` → 404 "Página no encontrada"; `/no-existe` con `lang=en` → 404 "Page not found". |
| D-18 | 2026-12-11 | OK (parcial) | `npm test` en local: 130 pruebas pasan (ya no son 118: se sumaron las de M4), con 96.84 % de líneas cubiertas. El E2E contra el despliegue no se corrió porque crea una orden real. |
