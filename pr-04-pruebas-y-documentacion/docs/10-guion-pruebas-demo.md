# 10. Guion de Casos de Prueba y Demo en Vivo

**Preparación (antes de la exposición)**

```bash
npm install && npm run build && npm run seed:reset && npm start
```

Navegador en `http://localhost:3000` con DevTools (pestañas *Elements*, *Network*, *Console*).
Tener abierta una terminal con `mongosh hb_ecom` (o MongoDB Compass).

| ID | Caso | Módulo | Pasos | Resultado esperado |
|---|---|---|---|---|
| D-01 | Inicio de la aplicación | M3 | Mostrar terminal: `npm run build`, `npm run seed`, `npm start` | `[templates] 32 plantillas precompiladas…`, `[seed] 6 categorías y 36 productos`, `[mongo] conectado`, `HB-ECOM en http://localhost:3000` |
| D-02 | Precompilación (no runtime) | M1 | Abrir `build/templates.precompiled.js` y `build/manifest.json`; en *Network* ver que solo se descarga `app.js` (sin `.hbs`); en consola: `HBECOM.renderer.hb.compile` | Funciones JS generadas, 32 plantillas en 3 niveles; `compile` es `undefined` (solo runtime) |
| D-03 | Arquitectura de 3 niveles | M1 | Abrir `layouts/main.hbs`, `templates/catalog.hbs`, `partials/catalog-results.hbs`, `partials/product-card.hbs` | Layout → template → partials (`{{> …}}`) |
| D-04 | Catálogo | M3 | Ir a **Catálogo**; buscar "audífonos"; filtrar "Audio"; precio 100–500; "4 estrellas o más"; "Solo con stock"; ordenar "Precio: menor a mayor"; ir a página 2; botón Atrás | Resultados correctos; URL actualizada; *Network* muestra `GET /api/products?...` (JSON) sin recarga del documento |
| D-05 | Helpers personalizados | M1 | En una tarjeta y en la ficha señalar: precio (`formatCurrency`), estrellas con media (`ratingStars`), descripción truncada (`truncateSafe`), badge "Últimas N unidades"/"Agotado" (`stockBadge`), "Publicado hace 3 días" (`relativeDate`), textos (`t`) | Cada helper visible en la UI; mostrar `src/shared/helpers/index.js` |
| D-06 | Detalle del producto | M3 | Abrir "Audífonos inalámbricos…"; cambiar imagen de la galería; usar − / +; revisar características, reseñas y relacionados | Galería interactiva; cantidad limitada al stock |
| D-07 | Cambio de idioma y moneda | M2 | Pulsar **EN** y luego **USD**; navegar a otra página; recargar | Todo en inglés, precios en $ (S/ 399 → $106.40); persiste (cookies `lang`, `currency`) |
| D-08 | Renderizado isomórfico | M2 | Abrir `/productos?iso=1`; en consola ver `HBECOM.isoCheck` y `HBECOM.bootMutations`; *View source* vs *Elements* | Aviso "Isomorfismo verificado… hash xxxxxxxx"; `ok: true`, `sameString: true`, `sameDom: true`; `bootMutations: 0` (sin re-render ni parpadeo) |
| D-09 | Isomorfismo (prueba) | M2 | `npx jest tests/unit/isomorphism.test.js` | 41 pruebas pasan: HTML idéntico servidor/navegador |
| D-10 | Carrito | M4 | Agregar 2 unidades desde la ficha; en el carrito subir cantidad con +, bajar, eliminar un producto; intentar agregar más unidades que el stock ("Power bank", stock 1) | Toast y contador actualizados sin recarga; totales, envío y "Te faltan S/ … para envío gratis" recalculados; mensaje de stock insuficiente |
| D-11 | Persistencia del carrito | M4 | Cerrar la pestaña y volver a abrir `/carrito`; en mongosh: `db.carts.find()` | El carrito se conserva; documento con `cartId` e ítems |
| D-12 | Checkout: validaciones | M4 | Ir a pagar; enviar con celular "12" y tarjeta `4242 4242 4242 4241`; luego tarjeta `4000 0000 0000 0002` | Campos marcados con mensajes (HTTP 422); luego "El pago fue rechazado…" (402); datos válidos se conservan |
| D-13 | Checkout: compra | M4 | Usar `4242 4242 4242 4242`, venc. `12/30`, CVV `123` (o Yape / contra entrega) | Página de confirmación con número `HB-AAMMDD-XXXXXX`; carrito vacío |
| D-14 | Persistencia en MongoDB | M4 | `db.orders.find().sort({createdAt:-1}).limit(1).pretty()` y `db.products.findOne({slug:"…"}, {stock:1})` | Orden con ítems, totales en PEN, `payment.last4: "4242"` (sin número completo); stock descontado |
| D-15 | Demostración XSS | M1 | Ir a **Demostración XSS** (pie de página); ejecutar con el payload por defecto; probar `<svg onload=alert(1)>`; abrir una ficha con la reseña de "Hacker" | Caso A: barra roja "XSS ejecutado" en el iframe aislado; Caso B: el payload se ve como texto y el "HTML generado" muestra `&lt;img…`; en la ficha la reseña maliciosa aparece como texto |
| D-16 | Sin JavaScript | M2 | DevTools → *Disable JavaScript*; repetir filtro y agregar al carrito | Funciona con recargas completas (formularios HTML) |
| D-17 | Errores | M3 | Abrir `/productos/no-existe` y `/no-existe` | Página 404 traducida |
| D-18 | Pruebas automatizadas | M4 | `npm test` y (con la app corriendo) `npm run test:e2e` | 118 pruebas pasan, cobertura > 60 %; 9/9 pasos E2E |

## Ensayo y plan de contingencia

- **Sin MongoDB local**: `docker compose up -d mongo` o usar Docker Compose completo; las pruebas no necesitan MongoDB instalado.
- **Sin Internet**: todo funciona offline (imágenes SVG locales, sin CDNs).
- **Puerto ocupado**: `PORT=3001 npm start`.
- **Datos alterados durante la demo**: `npm run seed:reset` restaura catálogo y vacía pedidos/carritos.
- **Si falla el navegador**: mostrar `npm run test:e2e` y las capturas de `docs/prototipos/`.
