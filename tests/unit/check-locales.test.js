// Verificador de traducciones (scripts/check-locales.js) con diccionarios y fuentes en memoria.
const { checkLocales, extractKeys, loadRepo } = require('../../scripts/check-locales');

const dictionaries = {
  es: { nav: { home: 'Inicio' }, cart: { items: { one: '{count} producto', other: '{count} productos' } } },
  en: { nav: { home: 'Home' }, cart: { items: { one: '{count} item', other: '{count} items' } } },
};
const src = (text, file = 'vista.hbs') => [{ file, text }];

describe('check-locales', () => {
  test('los locales, vistas y cliente reales del repo pasan sin errores', () => {
    const { missing, mismatched } = checkLocales(loadRepo());
    expect(missing).toEqual([]);
    expect(mismatched).toEqual([]);
  });

  test('una clave usada que no existe aparece en missing', () => {
    const r = checkLocales({ dictionaries, sources: src('<a>{{t "nav.home"}}</a> {{t "no.existe"}}') });
    expect(r.missing).toEqual([{ key: 'no.existe', langs: ['es', 'en'], files: ['vista.hbs'] }]);
  });

  test('una clave en es pero no en en aparece en mismatched', () => {
    const es = Object.assign({}, dictionaries.es, { solo: { es: 'Solo en español' } });
    const r = checkLocales({ dictionaries: { es, en: dictionaries.en }, sources: [] });
    expect(r.mismatched).toEqual([{ key: 'solo.es', missingIn: ['en'] }]);
  });

  test('una clave plural ({ one, other }) cuenta como existente', () => {
    const r = checkLocales({ dictionaries, sources: src('{{t "cart.items" count=3}}') });
    expect(r.missing).toEqual([]);
    expect(r.unused).toEqual(['nav.home']);
  });

  test('detecta las formas de uso {{t …}}, (t …), labelKey y helpers.t', () => {
    const hbs = '{{t "a.uno"}} {{#if (eq x (t "a.dos"))}}{{/if}} {{> field labelKey="a.tres"}}';
    const js = "ui.toast(msg, { action: { labelKey: 'a.cuatro' } }); renderer.hb.helpers.t('a.cinco', {});";
    expect(extractKeys(hbs).sort()).toEqual(['a.dos', 'a.tres', 'a.uno']);
    expect(extractKeys(js).sort()).toEqual(['a.cinco', 'a.cuatro']);
    // labelKey con una variable (sin comillas) no es una clave literal
    expect(extractKeys('{{t labelKey}} {{> switcher labelKey=item.key}}')).toEqual([]);
  });
});
