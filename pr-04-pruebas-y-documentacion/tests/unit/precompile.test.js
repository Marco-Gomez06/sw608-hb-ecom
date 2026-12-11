// Precompilación en build y caché de plantillas compiladas.
const fs = require('fs');
const os = require('os');
const path = require('path');
const HandlebarsRuntime = require('handlebars/runtime');
const { build, LEVELS } = require('../../scripts/build-templates');
const { getRenderer, manifest, PRECOMPILED } = require('../../src/server/view/renderer');
const { createRenderer } = require('../../src/shared/render');
const i18n = require('../../src/shared/i18n');

describe('precompilación', () => {
  test('genera el módulo y el manifiesto con los tres niveles', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-build-'));
    const m = build({ outDir: dir, quiet: true });
    expect(Object.keys(m.levels)).toEqual(LEVELS);
    expect(Object.keys(m.levels.layouts)).toContain('main');
    expect(Object.keys(m.levels.partials)).toEqual(expect.arrayContaining(['header', 'footer', 'product-card', 'cart-content', 'catalog-results', 'pagination', 'breadcrumbs', 'alert']));
    expect(Object.keys(m.levels.templates)).toEqual(expect.arrayContaining(['home', 'catalog', 'product', 'cart', 'checkout', 'order-confirmation', 'not-found', 'xss-demo']));
    const code = fs.readFileSync(path.join(dir, 'templates.precompiled.js'), 'utf8');
    expect(code).toMatch(/hb\.template\(\{"compiler":\[8,/);
    // el artefacto contiene funciones JS, no el código fuente .hbs
    expect(code).not.toContain('{{> header}}');
  });

  test('el servidor usa el RUNTIME: no existe compile() en tiempo de ejecución', () => {
    expect(HandlebarsRuntime.compile).toBeUndefined();
    const r = getRenderer();
    expect(r.hb.compile).toBeUndefined();
    expect(r.names.templates.length).toBeGreaterThanOrEqual(9);
    expect(fs.existsSync(PRECOMPILED)).toBe(true);
    expect(manifest().count).toBe(r.names.templates.length + r.names.partials.length + r.names.layouts.length);
  });

  test('caché: las funciones compiladas se cargan una sola vez y se reutilizan', () => {
    expect(getRenderer()).toBe(getRenderer());
    const spy = jest.fn(require(PRECOMPILED));
    createRenderer({ Handlebars: HandlebarsRuntime, precompiled: spy, i18n });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('errores claros: plantilla inexistente o módulo ausente', () => {
    expect(() => getRenderer().render('no-existe', {})).toThrow('Plantilla no precompilada: templates/no-existe');
    expect(() => getRenderer().renderPartial('nada', {})).toThrow(/partials\/nada/);
    expect(() => createRenderer({ Handlebars: HandlebarsRuntime, precompiled: null, i18n })).toThrow(/npm run build/);
  });

  test('un error de sintaxis Handlebars detiene el build con el nombre del archivo', () => {
    const Handlebars = require('handlebars');
    const spy = jest.spyOn(Handlebars, 'precompile').mockImplementationOnce(() => { throw new Error('Parse error'); });
    expect(() => build({ outDir: fs.mkdtempSync(path.join(os.tmpdir(), 'hb-bad-')), quiet: true })).toThrow(/src\/views\/layouts\/main\.hbs/);
    spy.mockRestore();
  });
});

describe('arquitectura de tres niveles', () => {
  const r = getRenderer();
  const base = { lang: 'es', currency: 'PEN', now: Date.now(), page: 'not-found', languages: [], currencies: [], cartBadge: { count: 2 }, nav: {}, state: { page: 'x' } };

  test('layout -> partials -> template', () => {
    const html = r.renderPage('not-found', base);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true); // nivel 1: layout
    expect(html).toContain('class="header"'); // nivel 2: partial header
    expect(html).toContain('class="footer"'); // nivel 2: partial footer
    expect(html).toContain('Página no encontrada'); // nivel 3: template
    expect(html).toContain('<script id="__STATE__" type="application/json">{"page":"x"}</script>');
    expect(html).not.toMatch(/<script>(?!<\/)/); // sin scripts inline ejecutables
  });

  test('preventIndent: un partial produce el mismo HTML solo o embebido', () => {
    const ctx = { count: 3, lang: 'es' };
    const alone = r.renderPartial('cart-badge', ctx);
    const page = r.renderPage('not-found', Object.assign({}, base, { cartBadge: { count: 3 } }));
    expect(page).toContain('<span data-region="cart-badge">' + alone + '</span>');
  });
});
