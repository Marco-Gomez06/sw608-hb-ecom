// {{t "catalog.title"}} · {{t "catalog.results" count=total}}
// Traduce con los diccionarios JSON compartidos. El idioma sale de @root.lang
// (o del hash lang="en"). Los parámetros del hash se interpolan: "{count} productos".
module.exports = (i18n) => function t(key, options) {
  if (typeof key !== 'string' || key === '') return '';
  const hash = (options && options.hash) || {};
  const root = (options && options.data && options.data.root) || {};
  return i18n.t(hash.lang || root.lang, key, hash);
};
