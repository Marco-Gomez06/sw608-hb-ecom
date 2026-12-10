# HB-ECOM · Tareas del equipo (Grupo E)

Cada tarea es trabajo nuevo que el proyecto todavía no tiene y que suma a la nota
(criterio D: commits sustantivos y PRs; criterio E: demo desplegada y defensa del módulo).
Cada uno la hace en su propia rama, con sus commits y su PR hacia `dev`.

## Antes de empezar (todos)

```bash
git clone https://github.com/Marco-Gomez06/sw608-hb-ecom.git
cd sw608-hb-ecom
git checkout dev && git pull
npm install
npm run build && npm test        # deben pasar todas las pruebas
git checkout -b feature/m<N>-<tema>
```

Reglas:
- Commits pequeños con Conventional Commits en español (`feat: …`, `test: …`, `docs: …`).
- Antes del PR: `npm run lint` y `npm test` en verde.
- PR hacia `dev` usando la plantilla; pide revisión a otro integrante y revisa tú el PR de alguien más.
- Configura tu nombre real en git: `git config user.name "Apellido Nombre"`.

---

## Marco Gomez · M1 Núcleo DSL (coordinador)

Rama: `feature/hb-ecom-integral` (ya existe, falta push)

1. Hacer push de la rama y abrir el PR hacia `dev`. Integrarlo primero para que los demás partan de él.
2. Revisar e integrar los PRs de los compañeros (dejar comentarios reales en la revisión).
3. Ensayar y dominar D-02, D-03, D-05 y D-15 del guion (`docs/10`).
4. Al final, completar `docs/11` (tablas 11.1 y 11.2 con `git shortlog -sn` y los PRs) y escribir tus lecciones.

## Pablo Muñoz · M2 Isomorfismo + i18n

Rama: `feature/m2-i18n-check`

1. **Verificador de traducciones** (`scripts/check-locales.js`):
   - Comprobar que `src/locales/es.json` y `en.json` tienen exactamente las mismas claves (incluidos los plurales `zero/one/other`).
   - Recorrer `src/views/**/*.hbs` y `src/client/**/*.js`, extraer cada `{{t "clave"}}` / `t('clave')` y fallar si alguna clave no existe en los dos idiomas.
   - Salir con código 1 y listar las claves faltantes si hay errores.
   - Agregar el script `"i18n:check"` en `package.json` y un paso `npm run i18n:check` en `.github/workflows/ci.yml`.
2. **Prueba** en `tests/unit/i18n.test.js` que ejecute el verificador sobre los locales reales.
3. Comprobar que el verificador detecta un error: quitar temporalmente una clave de `en.json`, ver que falla y restaurarla (contarlo en el PR).
4. Ensayar y dominar D-07, D-08, D-09 y D-16. Debes poder explicar `src/shared/render.js`, `src/client/main.js` (0 mutaciones al arrancar) y `?iso=1`.
5. Escribir tus lecciones aprendidas en `docs/11` (sección Muñoz), en un commit propio.

## Luis Ramirez · M3 Backend + datos + catálogo

Rama: `feature/m3-despliegue`

1. **Endpoint de salud** `GET /health`:
   - Responde `200 {"status":"ok","db":"up"}` si Mongoose está conectado (`mongoose.connection.readyState === 1`) y `503` si no.
   - Agregar la ruta en `src/server/routes/`, una prueba en `tests/integration/pages.test.js` y documentarla en `docs/openapi.yaml`.
2. **Despliegue público** (criterio E de la rúbrica):
   - Crear un cluster gratuito en MongoDB Atlas (M0), un usuario y permitir el acceso de red.
   - Crear un Web Service en Render conectado al repo (rama `dev` o `main`):
     - Build: `npm ci && npm run build:prod`
     - Start: `npm start`
     - Health check: `/health`
     - Variables: `MONGO_URI` (Atlas), `NODE_ENV=production`, `COOKIE_SECURE=true`
   - Cargar los datos con `MONGO_URI=<atlas> npm run seed` desde tu PC.
   - Recorrer la URL pública con el guion D-04 a D-14 y anotar cualquier fallo.
3. Agregar al `README.md` una sección **Despliegue** con los pasos y la URL pública (sin contraseñas).
4. Ensayar y dominar D-01, D-04, D-06 y D-17. Debes poder explicar modelos, repositorios, presenters y el seed.
5. Escribir tus lecciones aprendidas en `docs/11` (sección Ramirez), en un commit propio.

## Fabricio Zuñiga · M4 Carrito + checkout + calidad

Rama: `feature/m4-ci-concurrencia`

1. **Prueba de concurrencia de stock** en `tests/integration/shop.test.js`:
   - Dos carritos distintos con la última unidad de un producto (stock 1).
   - Lanzar los dos `POST /api/checkout` a la vez con `Promise.all`.
   - Esperado: exactamente una orden creada (201), la otra rechazada por stock, y el stock final en 0 (nunca negativo).
2. **Pruebas de validación faltantes** en `tests/unit/services.test.js`:
   - Yape con celular inválido.
   - Tarjeta vencida.
   - Cantidad mayor que 99.
   - Pago contra entrega que queda en estado "pending".
   - Revisa primero cuáles ya existen y agrega solo las que falten.
3. **CI más completo** (`.github/workflows/ci.yml`):
   - Matriz Node 20 y 22.
   - Subir el reporte `coverage/` como artifact (`actions/upload-artifact`).
   - Agregar el badge del workflow en el `README.md`.
4. Ejecutar el guion completo de `docs/10` antes de la exposición y registrar los resultados (fecha, OK/falla) en una tabla nueva al final de ese archivo.
5. Ensayar y dominar D-10 a D-14 y D-18. Debes poder explicar Luhn, la reserva de stock con compensación y la cobertura.
6. Escribir tus lecciones aprendidas en `docs/11` (sección Zuñiga), en un commit propio.

---

## Orden sugerido

1. Marco sube `feature/hb-ecom-integral` y se integra en `dev`.
2. Los tres crean su rama desde ese `dev` y trabajan en paralelo (no tocan los mismos archivos, salvo `README.md`, `package.json` y `ci.yml`, que se resuelven al integrar).
3. PRs revisados de forma cruzada: Muñoz → Ramirez, Ramirez → Zuñiga, Zuñiga → Muñoz; Marco revisa todos.
4. Ensayo completo de la demo sobre la URL pública.
5. Marco completa las tablas de `docs/11` y cada uno sus lecciones.
