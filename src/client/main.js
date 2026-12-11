// Punto de entrada del navegador (empaquetado por esbuild en public/js/app.js).
//
// Isomorfismo: el navegador crea el MISMO renderer que el servidor
// (src/shared/render.js) con el MISMO módulo de plantillas precompiladas y los
// MISMOS helpers/i18n. En la carga inicial NO se vuelve a renderizar nada: el HTML
// del servidor se conserva tal cual y solo se registran manejadores de eventos
// (delegación sobre document). Las plantillas se ejecutan en el cliente únicamente
// cuando el usuario interactúa (filtros, paginación, carrito).
import Handlebars from 'handlebars/runtime';
import precompiled from '../../build/templates.precompiled.js';
import i18n from '../shared/i18n.js';
import { createRenderer } from '../shared/render.js';
import fnv1a from '../shared/hash.js';
import { readState } from './state.js';
import { createUi } from './ui.js';
import { initCatalog } from './catalog.js';
import { initCart } from './cart.js';
import { initProduct } from './product.js';
import { verifyIsomorphism } from './isoCheck.js';

const renderer = createRenderer({ Handlebars, precompiled, i18n });
const api = { renderer, i18n, hash: fnv1a, version: Handlebars.VERSION };
globalThis.HBECOM = api;

function boot() {
  const main = document.getElementById('main');
  let mutations = 0;
  const observer = new MutationObserver((list) => { mutations += list.length; });
  if (main) observer.observe(main, { childList: true, subtree: true, characterData: true });

  const state = readState(document);
  const ui = createUi({ renderer, state, document });
  initProduct({ document });
  initCatalog({ ui, document, window });
  initCart({ ui, document });

  api.state = state;
  api.ui = ui;
  // Evidencia de "hidratación" sin re-render: mutaciones del <main> durante el arranque.
  Promise.resolve().then(() => {
    observer.disconnect();
    api.bootMutations = mutations;
    document.documentElement.dataset.hydrated = 'true';
    if (state.iso) api.isoCheck = verifyIsomorphism({ renderer, state, document, ui, hash: fnv1a });
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
