# 5. Especificación de Requisitos

## 5.1 Caso de uso principal (ID, actor, pre/postcondiciones)

| Campo | Contenido |
|---|---|
| **ID** | CU-01 |
| **Nombre** | Comprar productos en la tienda en línea |
| **Actor principal** | Cliente (visitante anónimo de la tienda) |
| **Actores secundarios** | Pasarela de pago simulada; MongoDB (sistema de persistencia) |
| **Descripción** | El cliente busca productos, los agrega al carrito, ajusta cantidades y confirma la compra con un pago simulado, obteniendo un número de pedido. |
| **Precondiciones** | 1. El servidor está en ejecución y conectado a MongoDB. 2. Las plantillas fueron precompiladas (`npm run build`). 3. Existe al menos un producto con stock > 0 (dataset semilla). |
| **Postcondiciones (éxito)** | 1. Existe un documento `Order` en MongoDB con número único `HB-AAMMDD-XXXXXX`, ítems, totales, datos del cliente y del pago (solo últimos 4 dígitos). 2. El stock de cada producto se redujo en la cantidad comprada. 3. El carrito del cliente quedó vacío. 4. El cliente ve la página de confirmación en su idioma. |
| **Postcondiciones (fallo)** | No se crea la orden, el stock no cambia y el carrito se conserva. |

**Flujo principal**

1. El cliente abre la tienda; el sistema muestra el inicio renderizado en el servidor en el idioma detectado (cookie o `Accept-Language`).
2. El cliente busca o filtra en el catálogo (categoría, precio, calificación, stock, orden); el sistema actualiza los resultados con la plantilla `catalog-results` sin recargar.
3. El cliente abre la ficha de un producto; el sistema muestra galería, precio, características, disponibilidad, reseñas y relacionados.
4. El cliente elige la cantidad y pulsa **Agregar al carrito**; el sistema valida el stock, guarda el carrito en MongoDB y actualiza el contador.
5. El cliente abre el carrito y modifica cantidades o elimina productos; el sistema recalcula subtotales, envío, IGV incluido y total.
6. El cliente pulsa **Ir a pagar**; el sistema muestra el formulario de checkout con el resumen del pedido.
7. El cliente ingresa datos de contacto, dirección y método de pago (tarjeta, Yape/Plin o contra entrega) y confirma.
8. El sistema valida los datos, simula el pago, reserva el stock de forma atómica, persiste la orden y vacía el carrito.
9. El sistema muestra la confirmación con el número de pedido.

**Flujos alternativos**

| ID | Paso | Condición | Comportamiento |
|---|---|---|---|
| FA-01 | 2 | Sin resultados | Se muestra estado vacío con opción "Limpiar filtros". |
| FA-02 | 3 | Slug inexistente | Página 404 traducida. |
| FA-03 | 3–4 | Producto agotado | Badge "Agotado" y sin botón de compra; la API responde 409 si se intenta agregar. |
| FA-04 | 4–5 | Cantidad solicitada > stock | Mensaje "No hay stock suficiente para «…» (disponible: N)"; el carrito no cambia. |
| FA-05 | 6 | Carrito vacío | Redirección al carrito con estado vacío. |
| FA-06 | 8 | Datos inválidos | Se vuelve a mostrar el formulario (HTTP 422) con los campos marcados y mensajes por campo; los datos válidos se conservan, los de tarjeta no. |
| FA-07 | 8 | Tarjeta rechazada (4000 0000 0000 0002) | HTTP 402 y alerta "El pago fue rechazado…"; no se toca el stock. |
| FA-08 | 8 | Otro cliente agotó el stock | El carrito se ajusta al stock real; si una reserva falla se revierten las anteriores (HTTP 409). |
| FA-09 | 1–9 | JavaScript desactivado | Todos los pasos funcionan con formularios HTML y recargas (progressive enhancement). |
| FA-10 | 1–9 | El cliente cambia idioma o moneda | Se persiste en cookie y todas las vistas, precios y mensajes se muestran en la nueva preferencia. |
| FA-11 | cualquiera | MongoDB no disponible | HTTP 503 con página/JSON "Servicio no disponible temporalmente". |

## 5.2 Historias de usuario (3) con Given/When/Then

### HU-01 — Filtrar el catálogo sin recargar

> **Como** cliente **quiero** filtrar y ordenar el catálogo **para** encontrar rápidamente lo que busco.

- **Escenario 1 — filtro por categoría**
  **Given** estoy en `/productos` con 36 productos
  **When** selecciono la categoría "Audio"
  **Then** veo "6 productos", la URL cambia a `/productos?category=audio` y la página no se recarga.
- **Escenario 2 — orden por precio**
  **Given** filtré por "Audio"
  **When** elijo "Precio: menor a mayor"
  **Then** los precios aparecen en orden ascendente y al pulsar "Atrás" vuelvo al estado anterior.
- **Escenario 3 — sin resultados**
  **Given** estoy en el catálogo
  **When** busco "zzzz"
  **Then** veo "No encontramos productos con esos criterios" y un enlace "Limpiar filtros".

*Pruebas*: `tests/integration/pages.test.js` (catálogo), `tests/integration/shop.test.js` (API), paso 3 de `npm run test:e2e`.

### HU-02 — Gestionar el carrito con validación de stock

> **Como** cliente **quiero** agregar productos y ajustar cantidades **para** comprar exactamente lo que necesito.

- **Escenario 1 — agregar**
  **Given** el producto "Teclado mecánico RGB 75 %" tiene 31 unidades
  **When** agrego 2 unidades
  **Then** el contador del carrito muestra 2 y el subtotal es S/ 698.00.
- **Escenario 2 — stock insuficiente**
  **Given** "Power bank 20 000 mAh" tiene 1 unidad y ya está en mi carrito
  **When** intento agregar otra unidad
  **Then** veo "No hay stock suficiente para «Power bank 20 000 mAh» (disponible: 1)" y el carrito no cambia.
- **Escenario 3 — persistencia**
  **Given** agregué productos al carrito
  **When** cierro el navegador y vuelvo dentro de 30 días
  **Then** mi carrito conserva los mismos productos (cookie `hb_cart` + colección `carts`).

*Pruebas*: `tests/integration/shop.test.js` → "carrito".

### HU-03 — Pagar en mi idioma y recibir un número de pedido

> **Como** cliente angloparlante **quiero** completar el checkout en inglés y en dólares **para** entender lo que pago.

- **Escenario 1 — idioma y moneda**
  **Given** estoy en la tienda en español y soles
  **When** pulso "EN" y "USD"
  **Then** todos los textos se muestran en inglés, los precios en dólares (S/ 399 → $106.40) y la preferencia persiste al navegar.
- **Escenario 2 — validación**
  **Given** tengo productos en el carrito y estoy en el checkout
  **When** envío el formulario con el celular "12"
  **Then** el campo se marca con "Enter a 9-digit Peruvian mobile number" (HTTP 422) y no se crea ninguna orden.
- **Escenario 3 — compra exitosa**
  **Given** completé datos válidos con la tarjeta de prueba 4242 4242 4242 4242
  **When** confirmo el pago
  **Then** veo "Thank you for your purchase…", un número `HB-AAMMDD-XXXXXX`, la orden queda guardada en MongoDB con `currency: "USD"`, el stock se descuenta y el carrito queda vacío.

*Pruebas*: `tests/integration/shop.test.js` → "checkout", `tests/integration/pages.test.js` → "i18n", pasos 6–7 de `npm run test:e2e`.

## 5.3 Contexto, actores y reglas de negocio

| ID | Regla |
|---|---|
| RN-01 | Los precios se almacenan en PEN e incluyen IGV (18 %); el resumen informa la porción de IGV contenida. |
| RN-02 | Conversión a USD con tipo de cambio configurable (`USD_RATE`, 3.75 por defecto), redondeo a 2 decimales. |
| RN-03 | Envío gratis desde S/ 199; si no, S/ 15. |
| RN-04 | Cantidad por línea: entero entre 1 y 99, nunca mayor al stock disponible. |
| RN-05 | Stock bajo: 1–5 unidades ("Últimas N unidades"); 0 = agotado. |
| RN-06 | Producto "Nuevo" si se publicó hace menos de 30 días. |
| RN-07 | Carrito identificado por cookie httpOnly; expira tras 30 días sin actividad (índice TTL). |
| RN-08 | Pago simulado: tarjeta válida por Luhn, vencimiento futuro y CVV de 3–4 dígitos; 4000 0000 0000 0002 siempre se rechaza; Yape exige celular de 9 dígitos que empiece con 9; contra entrega queda "pendiente". |
| RN-09 | Nunca se almacena el número completo de tarjeta (solo `last4`). |
| RN-10 | Solo quien hizo el pedido (mismo carrito) puede ver la página de confirmación. |

## 5.4 Requisitos funcionales por módulo

### Módulo 1 / Integrante 1 (M1 · Núcleo DSL) — [APELLIDO]

- RF-M1-01 Arquitectura de plantillas en 3 niveles (1 layout, 22 partials, 9 templates).
- RF-M1-02 Diez helpers registrados en un único módulo compartido (6 exigidos + `formatDate`, `safeUrl`, `eq`, `concat`, `json`).
- RF-M1-03 Precompilación en build con manifiesto; sin compilación en runtime.
- RF-M1-04 Demostración XSS reproducible (página, script y pruebas).

### Módulo 2 / Integrante 2 (M2 · Isomorfismo + i18n) — [APELLIDO]

- RF-M2-01 Bundle del navegador con el runtime, las plantillas precompiladas, helpers e i18n compartidos.
- RF-M2-02 Activación sin re-render inicial y actualización de regiones con partials.
- RF-M2-03 Verificación isomórfica `?iso=1` (hash y DOM).
- RF-M2-04 i18n es/en con diccionarios JSON, detección, selector y persistencia; claves faltantes visibles.

### Módulo 3 / Integrante 3 (M3 · Backend + datos + catálogo) — [APELLIDO]

- RF-M3-01 Modelos Mongoose `Category`, `Product`, `Cart`, `Order` con validaciones e índices.
- RF-M3-02 Catálogo con búsqueda, filtros (categoría, precio, rating, stock), orden y paginación.
- RF-M3-03 Ficha de producto con galería, características, reseñas y relacionados.
- RF-M3-04 Dataset semilla de 6 categorías y 36 productos bilingües.

### Módulo 4 / Integrante 4 (M4 · Carrito + checkout + calidad) — [APELLIDO]

- RF-M4-01 Carrito persistente con validación de stock (API JSON y formularios sin JS).
- RF-M4-02 Checkout simulado con validaciones, pago simulado, reserva atómica de stock y orden persistida.
- RF-M4-03 Pruebas unitarias, de integración y E2E; CI en GitHub Actions.

## 5.5 Listado consolidado

| ID | Requisito | Prioridad | Estado |
|---|---|---|---|
| RF-01 | Listar productos con imagen, nombre, descripción, precio PEN/USD, rating, stock y categoría | Alta | Implementado |
| RF-02 | Buscar, filtrar, ordenar y paginar el catálogo | Alta | Implementado |
| RF-03 | Ficha de producto completa con cantidad seleccionable y relacionados | Alta | Implementado |
| RF-04 | Agregar, modificar y eliminar productos del carrito con validación de stock | Alta | Implementado |
| RF-05 | Calcular subtotales, envío, IGV incluido y total | Alta | Implementado |
| RF-06 | Checkout simulado con 3 métodos de pago y validaciones | Alta | Implementado |
| RF-07 | Persistir órdenes y generar número de pedido | Alta | Implementado |
| RF-08 | Cambiar idioma (es/en) y moneda (PEN/USD) con persistencia | Alta | Implementado |
| RF-09 | Mismo HTML en servidor y navegador con plantillas precompiladas | Alta | Implementado |
| RF-10 | Demostración comparativa de XSS | Alta | Implementado |
| RF-11 | Funcionamiento sin JavaScript | Media | Implementado |
| RF-12 | Páginas de error 404/500/503 traducidas | Media | Implementado |

## 5.6 Atributos de calidad (escenarios)

### Módulo 1 / Integrante 1 (M1 · Núcleo DSL) — [APELLIDO]

- **Seguridad**: dado un comentario con `<img onerror>`, cuando se muestra en la ficha, el navegador no crea la etiqueta (escape automático + CSP `script-src 'self'`).
- **Mantenibilidad**: cambiar la tarjeta de producto requiere editar un solo archivo `.hbs`.

### Módulo 2 / Integrante 2 (M2 · Isomorfismo + i18n) — [APELLIDO]

- **Rendimiento percibido**: el HTML inicial llega completo; el arranque del cliente produce 0 mutaciones del DOM (sin parpadeo).
- **Consistencia**: para el mismo view model, servidor y navegador generan HTML idéntico (40 casos de prueba).

### Módulo 3 / Integrante 3 (M3 · Backend + datos + catálogo) — [APELLIDO]

- **Rendimiento**: consultas con índices en `category`, `price`, `rating`, `createdAt` y `featured`.
- **Robustez**: parámetros de consulta inválidos se descartan (no se inyectan en MongoDB).

### Módulo 4 / Integrante 4 (M4 · Carrito + checkout + calidad) — [APELLIDO]

- **Integridad**: el stock nunca queda negativo (decremento condicional atómico + reversión).
- **Calidad**: cobertura ≥ 60 % del módulo crítico (medida: ver §9.6).

## 5.7 Prototipos de interfaz (ver `docs/prototipos/`)

Capturas de la aplicación implementada (escritorio y móvil) en `docs/prototipos/`.
