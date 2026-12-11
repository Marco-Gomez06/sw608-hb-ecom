// {{stockBadge stock}} -> badge traducido según inventario (agotado / últimas unidades / en stock).
const LOW_STOCK = 5;

function stockLevel(stock) {
  if (stock <= 0) return 'out';
  if (stock <= LOW_STOCK) return 'low';
  return 'ok';
}

module.exports = (Handlebars, i18n) => {
  function stockBadge(stock, options) {
    const n = Number(stock);
    if (stock === null || stock === undefined || !Number.isFinite(n)) return '';
    const level = stockLevel(n);
    const lang = options && options.data && options.data.root && options.data.root.lang;
    const label = i18n.t(lang, 'stock.' + level, { count: n });
    return new Handlebars.SafeString(
      '<span class="badge badge--' + level + '">' + Handlebars.escapeExpression(label) + '</span>',
    );
  }
  return stockBadge;
};
module.exports.stockLevel = stockLevel;
module.exports.LOW_STOCK = LOW_STOCK;
