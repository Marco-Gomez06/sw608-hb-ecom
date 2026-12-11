const Handlebars = require('handlebars');
const i18n = require('../../src/shared/i18n');
const registerHelpers = require('../../src/shared/helpers');
const formatCurrency = require('../../src/shared/helpers/formatCurrency');
const truncateSafe = require('../../src/shared/helpers/truncateSafe');
const { stockLevel } = require('../../src/shared/helpers/stockBadge');
const utils = require('../../src/shared/helpers/utils');

// Instancia aislada con COMPILADOR solo para pruebas (la app usa el runtime + precompilado).
const hb = Handlebars.create();
const registered = registerHelpers(hb, i18n);
const render = (src, ctx = {}) => hb.compile(src)(Object.assign({ lang: 'es', currency: 'PEN' }, ctx));
const NOW = Date.parse('2026-12-10T12:00:00Z');

describe('registro de helpers', () => {
  test('registra los 6 helpers requeridos y los complementarios', () => {
    ['formatCurrency', 'relativeDate', 'ratingStars', 'truncateSafe', 'stockBadge', 't'].forEach((name) => {
      expect(registered).toContain(name);
      expect(typeof hb.helpers[name]).toBe('function');
    });
    expect(registered.length).toBeGreaterThanOrEqual(10);
  });
  test('valida sus dependencias', () => {
    expect(() => registerHelpers(null, i18n)).toThrow(TypeError);
    expect(() => registerHelpers(Handlebars.create(), null)).toThrow(TypeError);
  });
});

describe('formatCurrency', () => {
  test('formatea PEN y USD según idioma', () => {
    expect(render('{{formatCurrency 10}}')).toBe('S/ 10.00');
    expect(render('{{formatCurrency 1234.5 "USD"}}')).toBe('$ 1,234.50');
    expect(render('{{formatCurrency 1234.5 "USD"}}', { lang: 'en' })).toBe('$1,234.50');
    expect(render('{{formatCurrency 99.9}}', { lang: 'en' })).toBe('S/ 99.90');
  });
  test('usa la moneda del contexto si no se indica', () => {
    expect(render('{{formatCurrency 5}}', { currency: 'USD', lang: 'en' })).toBe('$5.00');
  });
  test('maneja entradas inválidas', () => {
    expect(formatCurrency('abc')).toBe('—');
    expect(formatCurrency(null)).toBe('—');
    expect(formatCurrency(Infinity)).toBe('—');
    expect(formatCurrency('12.5', 'EUR')).toBe('S/ 12.50'); // moneda no soportada -> por defecto
  });
});

describe('relativeDate', () => {
  test('fechas relativas en es/en usando @root.now', () => {
    const threeDaysAgo = new Date(NOW - 3 * 86400000).toISOString();
    expect(render('{{relativeDate d}}', { d: threeDaysAgo, now: NOW })).toBe('hace 3 días');
    expect(render('{{relativeDate d}}', { d: threeDaysAgo, now: NOW, lang: 'en' })).toBe('3 days ago');
    expect(render('{{relativeDate d}}', { d: new Date(NOW - 3 * 3600000), now: NOW })).toBe('hace 3 horas');
    expect(render('{{relativeDate d}}', { d: new Date(NOW - 86400000), now: NOW })).toBe('ayer');
    expect(render('{{relativeDate d}}', { d: new Date(NOW - 400 * 86400000), now: NOW, lang: 'en' })).toBe('last year');
  });
  test('entradas inválidas producen cadena vacía', () => {
    expect(render('{{relativeDate d}}', { d: 'no-es-fecha' })).toBe('');
    expect(render('{{relativeDate d}}', {})).toBe('');
  });
});

describe('ratingStars', () => {
  test('genera 5 estrellas con medias y etiqueta accesible traducida', () => {
    const html = render('{{ratingStars 3.6}}');
    expect(html).toContain('aria-label="3.5 de 5 estrellas"');
    expect((html.match(/star--full/g) || []).length).toBe(3);
    expect((html.match(/star--half/g) || []).length).toBe(1);
    expect((html.match(/star--empty/g) || []).length).toBe(1);
    expect(render('{{ratingStars 4}}', { lang: 'en' })).toContain('4.0 out of 5 stars');
  });
  test('acota valores fuera de rango e inválidos', () => {
    expect(render('{{ratingStars 9}}')).toContain('5.0 de 5');
    expect(render('{{ratingStars "x"}}')).toContain('0.0 de 5');
  });
});

describe('truncateSafe', () => {
  test('trunca por palabras y agrega elipsis', () => {
    expect(truncateSafe('Audífonos inalámbricos con cancelación de ruido', 25)).toBe('Audífonos inalámbricos…');
    expect(truncateSafe('abcdefghij', 5)).toBe('abcde…');
    expect(truncateSafe('corto', 50)).toBe('corto');
  });
  test('no rompe emojis (puntos de código) y normaliza espacios', () => {
    expect(truncateSafe('🎧🎧🎧🎧', 2)).toBe('🎧🎧…');
    expect(truncateSafe('  a   b  ', 10)).toBe('a b');
  });
  test('respeta el escape: no corta entidades y el resultado se escapa', () => {
    const html = render('{{truncateSafe text 12}}', { text: '<b>Tom & Jerry</b> forever' });
    expect(html).not.toContain('<b>');
    expect(html).toBe('&lt;b&gt;Tom &amp;…');
  });
  test('valores nulos y longitudes inválidas', () => {
    expect(truncateSafe(null)).toBe('');
    expect(truncateSafe('x'.repeat(130), -1)).toHaveLength(121);
  });
});

describe('stockBadge', () => {
  test('niveles de inventario', () => {
    expect(stockLevel(0)).toBe('out');
    expect(stockLevel(3)).toBe('low');
    expect(stockLevel(20)).toBe('ok');
  });
  test('badge traducido con plural', () => {
    expect(render('{{stockBadge 0}}')).toBe('<span class="badge badge--out">Agotado</span>');
    expect(render('{{stockBadge 1}}')).toContain('¡Última unidad!');
    expect(render('{{stockBadge 3}}', { lang: 'en' })).toBe('<span class="badge badge--low">Only 3 left</span>');
    expect(render('{{stockBadge 50}}')).toContain('badge--ok');
    expect(render('{{stockBadge x}}', {})).toBe('');
  });
});

describe('t (i18n)', () => {
  test('traduce, interpola y pluraliza', () => {
    expect(render('{{t "nav.cart"}}')).toBe('Carrito');
    expect(render('{{t "nav.cart"}}', { lang: 'en' })).toBe('Cart');
    expect(render('{{t "catalog.results" count=1}}')).toBe('1 producto');
    expect(render('{{t "catalog.results" count=36}}', { lang: 'en' })).toBe('36 products');
    expect(render('{{t "catalog.results" count=0}}')).toBe('Ningún producto encontrado');
    expect(render('{{t "nav.cart" lang="en"}}')).toBe('Cart');
  });
  test('claves inexistentes devuelven la clave; clave inválida, vacío', () => {
    expect(render('{{t "no.existe"}}')).toBe('no.existe');
    expect(render('{{t k}}', { k: 42 })).toBe('');
  });
  test('los parámetros interpolados se escapan', () => {
    expect(render('{{t "cart.added" name=n}}', { n: '<script>' })).toBe('«&lt;script&gt;» se agregó al carrito');
  });
});

describe('helpers complementarios', () => {
  test('formatDate', () => {
    expect(render('{{formatDate d}}', { d: '2026-12-10T19:39:00Z' })).toMatch(/10 de diciembre de 2026/);
    expect(render('{{formatDate d}}', { d: 'x' })).toBe('');
  });
  test('safeUrl bloquea javascript:', () => {
    expect(utils.safeUrl('javascript:alert(1)')).toBe('#');
    expect(utils.safeUrl('//evil.com')).toBe('#');
    expect(utils.safeUrl('/productos?x=1')).toBe('/productos?x=1');
    expect(utils.safeUrl('https://uni.edu.pe')).toBe('https://uni.edu.pe');
    expect(utils.safeUrl(undefined)).toBe('#');
  });
  test('json escapa < > & para incrustarse en <script>', () => {
    const out = utils.json({ x: '</script><b>&' });
    expect(out).not.toMatch(/[<>&]/);
    expect(JSON.parse(out)).toEqual({ x: '</script><b>&' });
    expect(utils.json(undefined)).toBe('null');
  });
  test('eq y concat', () => {
    expect(render('{{#if (eq a "x")}}si{{else}}no{{/if}}', { a: 'x' })).toBe('si');
    expect(render('{{concat "a." b c}}', { b: 'b', c: null })).toBe('a.b');
  });
});
