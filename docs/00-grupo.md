# 0. Acerca del Grupo

**Curso:** SW608 Lenguajes de Dominio Específico · UNI · Semestre 2026-II
**Grupo:** E · **Proyecto 5:** HB-ECOM — E-commerce isomórfico con Handlebars
**Docente:** Ing. Jorge Medianero Acosta

El proyecto se dividió en cuatro módulos, uno por integrante. Cada módulo tiene un
responsable que lo implementa, lo prueba, lo documenta y lo defiende en la exposición.
Los PRs se integran en `dev` con la revisión de al menos otro integrante
(ver `.github/PULL_REQUEST_TEMPLATE.md`).

| # | Integrante | Módulo | Rol en el equipo | GitHub |
|---|---|---|---|---|
| 1 | Gomez Felix, Marco Sebastian | M1 · Núcleo DSL | Coordinador e integrador | [@Marco-Gomez06](https://github.com/Marco-Gomez06) |
| 2 | Muñoz Bolaños, Pablo Antonio | M2 · Isomorfismo + i18n | Responsable de frontend e internacionalización | [@PabloDev-eng](https://github.com/PabloDev-eng) |
| 3 | Ramirez Veramendi, Luis Angel | M3 · Backend + datos + catálogo | Responsable de backend, datos y despliegue | [@xAngelRV](https://github.com/xAngelRV) |
| 4 | Zuñiga Canto, Fabricio Sebastian | M4 · Carrito + checkout + calidad | Responsable de calidad (QA) y CI | [@tenunbuendia162](https://github.com/tenunbuendia162) |

## 0.1 Integrante 1 — Gomez (M1 · Núcleo DSL)

- **Rol:** coordinador del grupo e integrador. Define las convenciones del DSL (nombres de
  partials, firma de los helpers), revisa e integra los PRs en `dev` y lidera el ensayo de la demo.
- **Módulo:** arquitectura de plantillas en tres niveles (`src/views/layouts`, `partials`,
  `templates`), helpers propios (`src/shared/helpers/`), precompilación en build
  (`scripts/build-templates.js`) y demostración XSS (`/demo/xss`, `demo-xss/`).
- **Defiende en la demo:** D-02, D-03, D-05 y D-15 (`docs/10-guion-pruebas-demo.md`).
- **GitHub:** [@Marco-Gomez06](https://github.com/Marco-Gomez06)

## 0.2 Integrante 2 — Muñoz (M2 · Isomorfismo + i18n)

- **Rol:** responsable de frontend e internacionalización. Cuida que el servidor y el
  navegador generen el mismo HTML y que ambos idiomas estén completos.
- **Módulo:** renderer compartido (`src/shared/render.js`), cliente del navegador
  (`src/client/`), verificación `?iso=1`, i18n (`src/shared/i18n.js`, `src/locales/`) y
  preferencias de idioma/moneda (`src/server/middleware/preferences.js`).
- **Defiende en la demo:** D-07, D-08, D-09 y D-16.
- **GitHub:** [@PabloDev-eng](https://github.com/PabloDev-eng)

## 0.3 Integrante 3 — Ramirez (M3 · Backend + datos + catálogo)

- **Rol:** responsable de backend, base de datos y despliegue. Mantiene el modelo de datos,
  el dataset semilla y el entorno donde se presenta la demo.
- **Módulo:** modelos Mongoose, repositorios, `catalogService`, `pricingService`, presenters,
  rutas del catálogo y la API (`src/server/`), seed (`scripts/seed.js`, `scripts/data/`),
  Docker (`Dockerfile`, `docker-compose.yml`).
- **Defiende en la demo:** D-01, D-04, D-06 y D-17.
- **GitHub:** [@xAngelRV](https://github.com/xAngelRV)

## 0.4 Integrante 4 — Zuñiga (M4 · Carrito + checkout + calidad)

- **Rol:** responsable de calidad (QA) e integración continua. Mantiene la suite de pruebas,
  la cobertura y el workflow de CI, y ejecuta el guion de pruebas antes de cada entrega.
- **Módulo:** `cartService`, `checkoutService` (validaciones, Luhn, pago simulado, reserva de
  stock), rutas de carrito/checkout, pruebas (`tests/`) y CI (`.github/workflows/ci.yml`).
- **Defiende en la demo:** D-10, D-11, D-12, D-13, D-14 y D-18.
- **GitHub:** [@tenunbuendia162](https://github.com/tenunbuendia162)

## 0.5 Forma de trabajo

- **Ramas:** `main` (entregas), `dev` (integración), `feature/m<N>-<tema>` por tarea.
- **Commits:** Conventional Commits (`feat`, `fix`, `test`, `docs`, `build`, `ci`), en español.
- **PRs:** hacia `dev`, con la plantilla del repositorio, `npm run lint` y `npm test` en verde
  y la aprobación de otro integrante.
- **Contribución real:** el historial de cada integrante se resume en
  `docs/11-contribucion-lecciones.md` a partir de `git shortlog -sn` y de los PRs.
