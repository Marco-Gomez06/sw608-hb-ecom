// Verifica que el BUNDLE DEL NAVEGADOR (public/js/app.js) y el SERVIDOR producen
// exactamente el mismo HTML para el mismo contexto. El bundle se ejecuta en un
// contexto aislado (vm) como lo haría el navegador, sin DOM.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { getRenderer } = require('../../src/server/view/renderer');
const fnv1a = require('../../src/shared/hash');
const { viewModels, NOW } = require('./../support/fixtures');

const BUNDLE = path.join(__dirname, '../../public/js/app.js');

function loadBrowserBundle() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(BUNDLE, 'utf8'), sandbox, { filename: 'app.js' });
  return sandbox.HBECOM;
}

// El contexto viaja serializado como JSON (igual que por la API o el estado inicial).
const asJson = (o) => JSON.parse(JSON.stringify(o));

describe('renderizado isomórfico', () => {
  const server = getRenderer();
  const client = loadBrowserBundle();

  test('el bundle expone el renderer compartido sin compilador', () => {
    expect(client.renderer).toBeDefined();
    expect(client.renderer.hb.compile).toBeUndefined();
    expect(client.renderer.names).toEqual(asJson(server.names));
  });

  const cases = [];
  for (const lang of ['es', 'en']) {
    for (const currency of ['PEN', 'USD']) {
      const prefs = { lang, currency, now: NOW };
      const vms = viewModels(prefs);
      const root = Object.assign({ page: 'x', languages: [], currencies: [], cartBadge: { count: 2 }, nav: {}, state: {} }, prefs);
      cases.push(
        ['partial', 'catalog-results', Object.assign({}, vms.catalog, prefs), lang, currency],
        ['partial', 'catalog-filters', Object.assign({}, vms.catalog, prefs), lang, currency],
        ['partial', 'cart-content', Object.assign({}, vms.cart, prefs), lang, currency],
        ['partial', 'cart-badge', Object.assign({ count: 3 }, prefs), lang, currency],
        ['partial', 'toast', Object.assign({ type: 'success', text: '<b>ok</b>', action: { url: '/carrito', labelKey: 'cart.viewCart' } }, prefs), lang, currency],
        ['template', 'catalog', Object.assign({ catalog: vms.catalog }, root), lang, currency],
        ['template', 'product', Object.assign({ product: vms.product }, root), lang, currency],
        ['template', 'cart', Object.assign({ cart: vms.cart }, root), lang, currency],
        ['template', 'order-confirmation', Object.assign({ order: vms.order }, root), lang, currency],
        ['page', 'home', Object.assign({ featured: vms.catalog.products.slice(0, 4), newest: vms.catalog.products.slice(4, 8), categories: [], freeShippingFrom: 199 }, root), lang, currency],
      );
    }
  }

  test.each(cases)('%s "%s" idéntico en servidor y navegador (%s/%s)', (kind, name, ctx) => {
    const json = asJson(ctx);
    const method = kind === 'partial' ? 'renderPartial' : kind === 'page' ? 'renderPage' : 'render';
    const serverHtml = server[method](name, json);
    const clientHtml = client.renderer[method](name, asJson(ctx));
    expect(clientHtml.length).toBeGreaterThan(20);
    expect(clientHtml).toBe(serverHtml);
    expect(client.hash(clientHtml)).toBe(fnv1a(serverHtml));
  });
});
