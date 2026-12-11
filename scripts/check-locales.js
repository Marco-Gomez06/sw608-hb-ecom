// Verificador de traducciones: comprueba que las claves que usan las vistas (.hbs) y el
// cliente (src/client/*.js) existan en todos los idiomas, y que los idiomas tengan las
// mismas claves. Uso: npm run i18n:check  (sale con código 1 si hay errores).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PLURAL_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];

// Un objeto con formas de plural ({ one, other }) es una sola clave, no un grupo.
const isPlural = (v) => v && typeof v === 'object' && 'other' in v
  && Object.keys(v).every((k) => PLURAL_FORMS.includes(k));

function flatten(dict, prefix = '') {
  return Object.entries(dict).flatMap(([k, v]) => (v && typeof v === 'object' && !isPlural(v)
    ? flatten(v, prefix + k + '.') : [prefix + k]));
}

// Formas de uso reconocidas:
//   {{t "clave" …}}   (t "clave" …)   labelKey="clave" / titleKey="clave" (hash de partial)
//   labelKey: 'clave' (objetos en JS)  helpers.t('clave' …)
const PATTERNS = [
  /\{\{~?\s*t\s+["']([\w.-]+)["']/g,
  /\(\s*t\s+["']([\w.-]+)["']/g,
  /\b\w*Key\s*[=:]\s*["']([\w-]+(?:\.[\w-]+)+)["']/g,
  /\bhelpers\.t\(\s*["']([\w.-]+)["']/g,
];

function extractKeys(text) {
  const found = new Set();
  PATTERNS.forEach((re) => {
    for (const m of text.matchAll(re)) found.add(m[1]);
  });
  return [...found];
}

// Función pura. dictionaries: { es: {...}, en: {...} }; sources: [{ file, text }].
// Devuelve { missing: [{ key, langs, files }], mismatched: [{ key, missingIn }], unused: [clave] }.
function checkLocales({ dictionaries, sources }) {
  const langs = Object.keys(dictionaries);
  const keysByLang = Object.fromEntries(langs.map((l) => [l, new Set(flatten(dictionaries[l]))]));
  const allKeys = new Set(langs.flatMap((l) => [...keysByLang[l]]));

  const used = new Map(); // clave -> archivos
  sources.forEach(({ file, text }) => {
    extractKeys(text).forEach((key) => {
      if (!used.has(key)) used.set(key, []);
      if (!used.get(key).includes(file)) used.get(key).push(file);
    });
  });

  const missing = [...used.entries()]
    .map(([key, files]) => ({ key, langs: langs.filter((l) => !keysByLang[l].has(key)), files }))
    .filter((m) => m.langs.length > 0)
    .sort((a, b) => a.key.localeCompare(b.key));

  const mismatched = [...allKeys]
    .map((key) => ({ key, missingIn: langs.filter((l) => !keysByLang[l].has(key)) }))
    .filter((m) => m.missingIn.length > 0)
    .sort((a, b) => a.key.localeCompare(b.key));

  const unused = [...allKeys].filter((k) => !used.has(k)).sort();
  return { missing, mismatched, unused };
}

function walk(dir, ext) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walk(full, ext);
    return e.name.endsWith(ext) ? [full] : [];
  });
}

function loadRepo(root = ROOT) {
  const localesDir = path.join(root, 'src/locales');
  const dictionaries = Object.fromEntries(fs.readdirSync(localesDir).filter((f) => f.endsWith('.json'))
    .map((f) => [path.basename(f, '.json'), JSON.parse(fs.readFileSync(path.join(localesDir, f), 'utf8'))]));
  const files = [...walk(path.join(root, 'src/views'), '.hbs'), ...walk(path.join(root, 'src/client'), '.js')];
  const sources = files.map((f) => ({ file: path.relative(root, f).replace(/\\/g, '/'), text: fs.readFileSync(f, 'utf8') }));
  return { dictionaries, sources };
}

function main() {
  const repo = loadRepo();
  const { missing, mismatched, unused } = checkLocales(repo);
  const log = console.log;
  missing.forEach((m) => log(`ERROR  clave usada que falta en [${m.langs.join(', ')}]: ${m.key}  (${m.files.join(', ')})`));
  mismatched.forEach((m) => log(`ERROR  clave que falta en [${m.missingIn.join(', ')}]: ${m.key}`));
  if (unused.length) {
    log(`aviso  ${unused.length} claves no aparecen en vistas ni en el cliente (pueden usarse desde el servidor):`);
    log('       ' + unused.join(', '));
  }
  const errors = missing.length + mismatched.length;
  log(`\ni18n:check · ${Object.keys(repo.dictionaries).join('/')} · ${repo.sources.length} archivos · `
    + `${errors} errores, ${unused.length} avisos`);
  return errors > 0 ? 1 : 0;
}

if (require.main === module) process.exitCode = main();

module.exports = { checkLocales, extractKeys, flatten, loadRepo };
