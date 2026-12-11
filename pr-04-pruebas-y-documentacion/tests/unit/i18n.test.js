const i18n = require('../../src/shared/i18n');
const es = require('../../src/locales/es.json');
const en = require('../../src/locales/en.json');

function keys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => (v && typeof v === 'object' && !('other' in v)
    ? keys(v, prefix + k + '.') : [prefix + k]));
}

describe('i18n', () => {
  test('es y en tienen exactamente las mismas claves', () => {
    expect(keys(en).sort()).toEqual(keys(es).sort());
  });
  test('traduce e interpola', () => {
    expect(i18n.t('es', 'cart.title')).toBe('Tu carrito');
    expect(i18n.t('en', 'cart.title')).toBe('Your cart');
    expect(i18n.t('es', 'pagination.page', { page: 2, pages: 3 })).toBe('Página 2 de 3');
    expect(i18n.t('es', 'pagination.page', { page: 2 })).toBe('Página 2 de {pages}');
  });
  test('idioma desconocido usa el idioma por defecto', () => {
    expect(i18n.t('fr', 'cart.title')).toBe('Tu carrito');
    expect(i18n.resolveLang('fr')).toBe('es');
  });
  test('clave inexistente: devuelve la clave y la registra', () => {
    expect(i18n.t('en', 'missing.key.demo')).toBe('missing.key.demo');
    expect(i18n.missingKeys()).toContain('en:missing.key.demo');
    expect(i18n.t('en', '')).toBe('');
    expect(i18n.has('es', 'cart.title')).toBe(true);
    expect(i18n.has('es', 'catalog.results')).toBe(true);
    expect(i18n.has('es', 'nada')).toBe(false);
  });
  test('pluralización con Intl.PluralRules', () => {
    expect(i18n.t('en', 'product.ratingCount', { count: 1 })).toBe('1 review');
    expect(i18n.t('en', 'product.ratingCount', { count: 2 })).toBe('2 reviews');
    expect(i18n.t('es', 'product.ratingCount', { count: 0 })).toBe('Sin reseñas');
  });
  test('negociación por Accept-Language', () => {
    expect(i18n.fromAcceptLanguage('en-US,en;q=0.9,es;q=0.8')).toBe('en');
    expect(i18n.fromAcceptLanguage('fr-FR,es-PE;q=0.7')).toBe('es');
    expect(i18n.fromAcceptLanguage('de')).toBeNull();
    expect(i18n.fromAcceptLanguage(undefined)).toBeNull();
  });
});
