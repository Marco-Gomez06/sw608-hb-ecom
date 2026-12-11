# 11. Contribución Git y Lecciones Aprendidas

> Esta sección se completa al final, cuando todos los PRs estén integrados en `dev`.
> Los datos salen del propio repositorio; no se escriben a mano.

## 11.1 Resumen de commits por integrante (`git shortlog -sn`)

Comando (desde `dev` actualizado):

```bash
git shortlog -sn --no-merges origin/dev
git log origin/dev --no-merges --format='%an | %ad | %s' --date=short
```

| Integrante | Módulo | Commits | Principales aportes (enlazar commits/PRs) |
|---|---|---|---|
| Gomez | M1 · Núcleo DSL | _pendiente_ | _pendiente_ |
| Muñoz | M2 · Isomorfismo + i18n | 6 | PR #14 (`feature/m2-i18n-check`): verificador de traducciones `npm run i18n:check` (`fa08fac`) y su paso en el CI (`11737f7`), pruebas del verificador (`1377dda`), pruebas de idioma y moneda no soportados (`2b5c246`), más plantillas y un caso con contenido peligroso en la prueba de isomorfismo (`db05602`) y `docs/11`. Los commits se subieron desde la cuenta `Marco-Gomez06` |
| Ramirez | M3 · Backend + datos + catálogo | 6 | PR #3 (`04512af`: datos semilla, estilos CSS, imágenes SVG y demo XSS); `feature/m3-health` (endpoint `GET /health`, pruebas de `/health` y casos borde de catálogo, OpenAPI y `docs/11`) |
| Zuñiga | M4 · Carrito + checkout + calidad | 6 | PR #12 (`feature/m4-ci-concurrencia`): prueba de concurrencia del stock (`084b0ec`), pruebas de pedido contra entrega, en USD y del límite de envío gratis (`cd58ffd`), CI con matriz Node 20/22 y artifact de cobertura (`c290546`), badge del CI en el README (`f88dd66`), resultados del ensayo de la demo (`6e3499a`) y `docs/11`. Los commits se subieron desde la cuenta `Marco-Gomez06` |

## 11.2 Ramas y PRs

Estado al 2026-12-11 (`git branch -r`, `git log origin/dev --merges`):

| Rama | Autor | PR | Revisor | Estado |
|---|---|---|---|---|
| `feature/m1-handlebars-core` | Gomez | — | — | Estructura inicial (ya contenida en `dev`) |
| `feature/01-nucleo-isomorfico` | Gomez | #1 | _por confirmar_ | Integrado en `dev` |
| `feature/03-datos-estilos-y-xss` | Ramirez | #3 | _por confirmar_ | Integrado en `dev` |
| `deploy/vercel` | Gomez | — | — | Rama de producción en Vercel; integrada en `feature/hb-ecom-integral` |
| `feature/hb-ecom-integral` | Gomez | _#_ | _pendiente_ | Al día con `dev`; PR hacia `dev` pendiente |
| `feature/m2-i18n-check` | Muñoz | #14 | Ramirez (revisión cruzada) | PR hacia `dev` |
| `feature/m3-despliegue` | Ramirez | _#_ | _pendiente_ | Por crear |
| `feature/m3-health` | Ramirez | _pendiente_ | Zuñiga | Lista para PR hacia `dev` |
| `feature/m4-ci-concurrencia` | Zuñiga | #12 | Muñoz (revisión cruzada) | PR hacia `dev` |

## 11.3 Lecciones aprendidas

Cada integrante escribe las suyas, en sus palabras y en su propio commit
(3 a 5 viñetas concretas: qué problema apareció, cómo se resolvió y qué haría distinto).

### Gomez (M1 · Núcleo DSL)

- **Un partial no siempre produce el mismo string.** Al comparar regiones SSR con las
  re-renderizadas en el cliente, un mismo partial salía con distinta indentación según dónde
  estuviera embebido. Se resolvió precompilando con `preventIndent: true` (ADR-01). Lo que haría
  distinto: fijar las opciones del compilador desde el primer día y cubrirlas con una prueba.
- **Handlebars no tiene herencia de plantillas.** No existe `extends`, así que la estructura en
  tres niveles se armó por composición: `layout(body = template(ctx))` (ADR-02). Aprendí que en un
  DSL deliberadamente limitado conviene diseñar la convención (nombres de partials, firma de
  helpers) antes de escribir plantillas, porque cambiarla después toca las 32 unidades.
- **El estado global de Handlebars rompe el isomorfismo.** Registrar helpers sobre la instancia
  global hacía que las pruebas se contaminaran entre sí. Pasamos a `Handlebars.create()` con un
  Registry (`registerHelpers()`) y a fábricas `(Handlebars, i18n) => helper` para los helpers con
  dependencias. Cada prueba y cada entorno tiene su instancia aislada.
- **Precompilar no es solo rendimiento, es contrato.** Comprobar en
  `tests/unit/precompile.test.js` que el runtime no tiene compilador (`hb.compile === undefined`)
  y que un error de sintaxis detiene el build convirtió un requisito de la tarjeta en algo que se
  verifica solo.
- **Integrar es un trabajo en sí mismo.** Como coordinador, juntar todo en una rama grande
  (`feature/hb-ecom-integral`) hizo más lenta la revisión. Lo que haría distinto: abrir PRs
  pequeños por capa desde el inicio para que los compañeros pudieran revisar y partir de `dev` antes.

### Muñoz (M2 · Isomorfismo + i18n)

- **"Mismo HTML" solo se garantiza si es la misma función.** Mantener dos formas de renderizar
  (servidor y navegador) terminaba en diferencias sutiles. La solución fue un único
  `createRenderer({ Handlebars, precompiled, i18n })` usado en Node y en el bundle (ADR-03), y la
  verificación `?iso=1` para comprobarlo en la demo.
- **El tiempo también rompe el isomorfismo.** `relativeDate` ("hace 3 días") daba textos
  distintos en servidor y cliente porque cada uno usaba su propio reloj. Se resolvió pasando `now`
  en el contexto y leyéndolo con `@root.now` (ADR-06). Lección: todo dato no determinista (fecha,
  aleatorios, locale del sistema) debe entrar por el contexto.
- **No hace falta re-renderizar para "hidratar".** El SSR ya es el HTML final; el cliente solo
  activa delegación de eventos y actualiza regiones concretas (ADR-04). Así se evita el parpadeo y
  se puede afirmar que al arrancar hay 0 mutaciones del DOM.
- **La CSP obliga a pensar cómo se pasa el estado.** `window.__STATE__ = …` exige
  `unsafe-inline`; usar `<script type="application/json">` permitió una CSP estricta (ADR-05).
- **Las traducciones se desincronizan sin que nadie lo note.** Con dos idiomas y plurales
  `zero/one/other` es fácil dejar claves huérfanas. Lo que haría distinto: tener el verificador de
  locales en CI desde el principio, no al final.
- **Un verificador de traducciones tiene que distinguir error de aviso.** `npm run i18n:check`
  falla solo si una clave usada en vistas o en el cliente no existe, o si los idiomas no coinciden.
  Las 47 claves que solo usa el servidor (`errors.*`, `validation.*`) se listan como aviso; si
  fueran error, el CI fallaría siempre y nadie le haría caso. Las claves que se pasan como variable
  (`{{t labelKey}}`) no se pueden revisar estáticamente, por eso también se buscan en los hashes
  `labelKey="…"`.

### Ramirez (M3 · Backend + datos + catálogo)

- **Las plantillas no deben conocer Mongoose.** Pasar documentos directamente a las vistas
  acoplaba el HTML al esquema. Los presenters / view models (ADR-08) dieron un contrato estable,
  y la API JSON devuelve esos mismos objetos, así que cliente y servidor consumen lo mismo.
- **Guardar una sola moneda evita inconsistencias.** Los precios se almacenan en PEN y se
  convierten solo al presentar (ADR-09). Si se guardara el precio ya convertido, una orden podría
  quedar con un total distinto al del catálogo.
- **Una búsqueda por regex es una entrada del usuario.** La búsqueda parcial por nombre, marca y
  etiquetas usa regex, y hubo que escaparla para que caracteres como `(` o `.*` no rompieran la
  consulta ni la volvieran costosa (ADR-10).
- **Las actualizaciones de dependencias traen sorpresas.** Al subir a Mongoose 9 (driver 7) para
  quedar con 0 vulnerabilidades, la conexión fallaba dentro de Jest porque el driver carga `os` con
  `import()` dinámico. Se resolvió inyectándolo con `runtimeAdapters: { os }` en
  `src/server/config/db.js`. Lección: actualizar en una rama aparte y correr las pruebas de
  integración con MongoDB real antes de integrar.
- **Un seed reproducible ahorra horas.** El dataset bilingüe y las imágenes SVG generadas en local
  hacen que cualquiera levante la tienda sin Internet ni datos externos; lo que haría distinto es
  versionar el seed junto con los cambios de esquema desde el primer modelo.
- **Un endpoint `/health` debe ser ligero y probarse también en fallo.** En `GET /health` solo
  se consulta `mongoose.connection.readyState` sin ejecutar queries para no cargar la base de datos.
  Al probar el caso `503`, `readyState` resultó no configurable en el prototipo de Mongoose, por lo
  que se sobrescribió en la instancia durante la prueba y se restauró en `finally`.

### Zuñiga (M4 · Carrito + checkout + calidad)

- **Sin transacciones también se puede reservar stock de forma segura.** MongoDB standalone no
  soporta transacciones multi-documento, así que la reserva usa un decremento condicional
  `updateOne({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })` y revierte lo ya
  reservado si un ítem falla (Compensating Transaction, ADR-12). Lección: el stock nunca debe
  validarse primero y descontarse después en dos pasos.
- **La validación vive en un solo lugar.** Validar en cliente y servidor duplicaba reglas (Luhn,
  vencimiento de tarjeta, celular Yape) que se desincronizaban. Quedó solo en el servidor
  (ADR-13); el cliente usa atributos HTML para el feedback inmediato.
- **Progressive enhancement duplica rutas, no lógica.** Cada acción tiene ruta HTML (POST +
  redirect 303) y ruta JSON (ADR-14); ambas llaman al mismo servicio, así que la tienda funciona
  sin JavaScript y las pruebas cubren las dos.
- **Las pruebas con mocks no bastan para la base de datos.** Las de integración con MongoDB real
  detectaron problemas (índices, conexión en Jest) que los mocks ocultaban. Lo que haría distinto:
  probar los casos borde de pago (tarjeta vencida, cantidad > 99, contra entrega en `pending`)
  desde que se escribe cada regla, no al final.
- **Una prueba de concurrencia tiene que poder fallar.** Con `Promise.all`, dos y cinco clientes pagan
  a la vez por las últimas unidades; con el decremento condicional solo ganan tantos como unidades hay.
  Para comprobar que la prueba mide algo, se reemplazó temporalmente `decrementStock` por "leer y
  luego escribir": la prueba falló (se vendió de más), lo que confirma que detecta la condición de carrera.
- **El CI debe probar las versiones que se usan de verdad.** La matriz Node 20/22 y el artifact de
  cobertura por versión permiten ver en el PR si algo depende de la versión de Node.
- **Una suite en verde no reemplaza el guion de demo.** Los 130 tests y los 9 E2E dan confianza,
  pero el recorrido manual del guion (`docs/10`) sigue siendo el que revela problemas de entorno.

### Lecciones del grupo

- **Acordar convenciones antes de repartir módulos** (nombres de partials, firma de helpers,
  contrato de view models) permitió trabajar en paralelo sin pisarnos.
- **Los ADRs ayudaron a defender las decisiones**: cada "¿por qué no X?" de la exposición ya tenía
  una alternativa descartada y un motivo escrito (`docs/07`).
- **Las pruebas fueron el idioma común**: un PR solo entraba con `npm run lint` y `npm test` en
  verde, lo que evitó discusiones sobre si algo "funcionaba en mi máquina".
- **Lo que haríamos distinto**: ramas y PRs pequeños desde la primera semana, revisión cruzada
  continua y el despliegue público mucho antes de la fecha de la demo.
