# 8. Modelo de Datos y Diseño de API

## Módulo 1 / Integrante 1 (M1 · Núcleo DSL) — [APELLIDO]

No define colecciones. Consume *view models* (ver "Contratos de vista" abajo).

## Módulo 2 / Integrante 2 (M2 · Isomorfismo + i18n) — [APELLIDO]

Consume `GET /api/products`, `GET /api/cart` y las rutas de carrito; todas devuelven `{ data, meta: { lang, currency, now } }`.

## Módulo 3 / Integrante 3 (M3 · Backend + datos + catálogo) — [APELLIDO]

Colecciones `categories` y `products`; endpoints `GET /api/products`, `GET /api/products/:slug`.

## Módulo 4 / Integrante 4 (M4 · Carrito + checkout + calidad) — [APELLIDO]

Colecciones `carts` y `orders`; endpoints `/api/cart*` y `POST /api/checkout`.

## Diccionario de datos consolidado

```mermaid
erDiagram
  CATEGORY ||--o{ PRODUCT : "category (ObjectId)"
  PRODUCT ||--o{ REVIEW : "reviews (embebido)"
  CART }o--o{ PRODUCT : "items.product (ObjectId)"
  ORDER }o--o{ PRODUCT : "items.product (ObjectId) + snapshot"
  CATEGORY { string slug UK; object name "es,en"; string icon; number order }
  PRODUCT { string slug UK; string sku UK; object name "es,en"; object description "es,en"; object features "es[],en[]"; string brand; number price "PEN"; number compareAtPrice; int stock; ObjectId category FK; string[] images; number rating; int ratingCount; bool featured; date createdAt }
  REVIEW { string author; int rating "1-5"; string comment; date createdAt }
  CART { string cartId UK "uuid cookie"; object[] items "product, qty 1-99"; date updatedAt "TTL 30d" }
  ORDER { string number UK; object[] items; number subtotal; number shipping; number total; string currency; number exchangeRate; string lang; object customer; object shippingAddress; object payment "method,status,last4,transactionId"; string status; string cartId }
```

| Colección | Índices | Validaciones destacadas |
|---|---|---|
| `categories` | `slug` único | `slug` `^[a-z0-9-]+$`; nombre es/en obligatorio |
| `products` | `slug`, `sku` únicos; `category`; `price`; `rating`; `createdAt`; `{featured, rating}` | `price ≥ 0`; `stock` entero ≥ 0; `rating` 0–5; ≥ 1 imagen; reseñas con rating 1–5 y longitudes máximas |
| `carts` | `cartId` único; TTL sobre `updatedAt` (30 días) | `qty` entero 1–99 |
| `orders` | `number` único; `cartId` | ≥ 1 ítem; `payment.method ∈ {card, yape, cash}`; `currency ∈ {PEN, USD}` |

Las órdenes guardan un **snapshot** (nombre, precio unitario, imagen) para que cambios futuros
del catálogo no alteren pedidos históricos; los importes se guardan en PEN junto con la moneda
y el tipo de cambio usados al mostrarlos.

## Contratos de vista (view models)

| View model | Producido por | Usado por |
|---|---|---|
| `ProductCardVM` `{ id, slug, url, name, description, brand, image, price, compareAtPrice, discount, rating, ratingCount, stock, inStock, isNew, createdAt, category{slug,name,icon,url} }` | `presenters.productCard` | `product-card`, `product-grid` |
| `ProductDetailVM` = card + `{ sku, images[{src,n,active}], features[], reviews[], maxQty, related[] }` | `presenters.productDetail` | `templates/product` |
| `CatalogVM` `{ total, query, hasFilters, products[], pagination{page,pages,items,prev,next}, categories[], sortOptions[], ratingOptions[], url }` | `presenters.catalog` | `catalog-results`, `catalog-filters` |
| `CartVM` `{ isEmpty, count, items[{id,slug,url,name,image,qty,maxQty,stock,unitPrice,lineTotal,adjusted}], subtotal, shipping, freeShipping, missingForFreeShipping, total, igv }` | `presenters.cart` | `cart-content`, `cart-summary`, `checkout` |
| `OrderVM` | `presenters.order` | `order-confirmation`, `order-items` |

Todos los importes del view model ya están en la moneda elegida; la plantilla solo los formatea.

## API REST (JSON)

| Método | Ruta | Cuerpo | Respuesta | Errores |
|---|---|---|---|---|
| GET | `/api/products` | query: `q, category, minPrice, maxPrice, minRating, inStock, sort, page` | 200 `{ data: CatalogVM, meta }` | 503 |
| GET | `/api/products/:slug` | — | 200 `{ data: ProductDetailVM, meta }` | 404 |
| GET | `/api/cart` | — | 200 `{ data: CartVM, meta }` | — |
| POST | `/api/cart/items` | `{ productId, qty }` | 201 `{ data: CartVM, message, meta }` | 400, 404, 409 |
| PATCH | `/api/cart/items/:productId` | `{ qty }` (0 = eliminar) | 200 | 400, 404, 409 |
| DELETE | `/api/cart/items/:productId` | — | 200 | 404 |
| POST | `/api/checkout` | datos del cliente + pago | 201 `{ data: { number, url, order } }` | 400 (carrito vacío), 402 (rechazo), 409 (stock), 422 (validación) |

Formato de error: `{ "error": { "status", "code" (clave i18n), "message" (traducido), "details"?: { campo: mensaje } } }`.

### Rutas HTML (SSR y formularios sin JavaScript)

`GET /`, `GET /productos`, `GET /productos/:slug`, `GET /carrito`, `POST /carrito/items`,
`POST /carrito/items/:productId` (`action=update|remove`), `GET /checkout`, `POST /checkout`,
`GET /pedido/:number`, `GET /demo/xss`, `GET /demo/xss/vulnerable`. Parámetros globales:
`?lang=es|en`, `?currency=PEN|USD` (persisten en cookie y redirigen a la URL limpia),
`?iso=1` (verificación isomórfica).

## Estrategia de poblamiento (seed)

`npm run seed` (`scripts/seed.js`) inserta 6 categorías y 36 productos bilingües desde
`scripts/data/catalog.js`: precios entre S/ 69 y S/ 3 899, 12 con precio anterior (descuento),
4 agotados y 7 con stock bajo (para `stockBadge`), fechas de publicación entre 2 y 200 días
(para `relativeDate` y "Nuevo"), 0–4 reseñas por producto con tildes, eñes, comillas, `&` y un
intento de XSS. `--reset` también vacía pedidos y carritos. Las imágenes son SVG locales
generados por `npm run images`.

## Especificación OpenAPI consolidada (`docs/openapi.yaml`)

Ver [`openapi.yaml`](openapi.yaml).
