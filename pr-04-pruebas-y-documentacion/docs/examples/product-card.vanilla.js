// Equivalente SIN DSL del partial src/views/partials/product-card.hbs
// (JavaScript puro con template literals). Solo para la comparación del §3.
// Debe reimplementar a mano: escape, formato de moneda, estrellas, badge e i18n,
// y repetirse en el servidor y en el cliente si se quiere el mismo HTML en ambos.
const T = { es: { new: 'Nuevo', add: 'Agregar al carrito', adding: 'Agregando…', out: 'Agotado', low: 'Últimas {count} unidades', ok: 'En stock', stars: '{value} de 5 estrellas' } };

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#x27;').replace(/`/g, '&#x60;').replace(/=/g, '&#x3D;');
}

function money(amount, currency) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(amount);
}

function stars(rating, lang) {
  const r = Math.min(5, Math.max(0, Math.round(rating * 2) / 2));
  let html = `<span class="stars" role="img" aria-label="${escapeHtml(T[lang].stars.replace('{value}', r.toFixed(1)))}">`;
  for (let i = 1; i <= 5; i++) {
    const kind = r >= i ? 'full' : r >= i - 0.5 ? 'half' : 'empty';
    html += `<span class="star star--${kind}" aria-hidden="true">★</span>`;
  }
  return html + '</span>';
}

function badge(stock, lang) {
  const level = stock <= 0 ? 'out' : stock <= 5 ? 'low' : 'ok';
  return `<span class="badge badge--${level}">${escapeHtml(T[lang][level].replace('{count}', stock))}</span>`;
}

function truncate(text, max) {
  const chars = Array.from(String(text));
  return chars.length <= max ? text : chars.slice(0, max).join('').trim() + '…';
}

function productCard(p, { lang, currency }) {
  const tag = p.discount ? `<span class="tag tag--sale">-${p.discount}%</span>`
    : p.isNew ? `<span class="tag tag--new">${escapeHtml(T[lang].new)}</span>` : '';
  const oldPrice = p.compareAtPrice ? `<s class="price__old">${escapeHtml(money(p.compareAtPrice, currency))}</s> ` : '';
  const addForm = !p.inStock ? '' : `
    <form class="card__add" action="/carrito/items" method="post" data-add-to-cart>
      <input type="hidden" name="productId" value="${escapeHtml(p.id)}">
      <input type="hidden" name="slug" value="${escapeHtml(p.slug)}">
      <input type="hidden" name="qty" value="1">
      <button class="btn btn--ghost btn--block" type="submit" data-label-busy="${escapeHtml(T[lang].adding)}">${CART_ICON}<span>${escapeHtml(T[lang].add)}</span></button>
    </form>`;
  return `
<article class="card">
  <a class="card__media" href="${escapeHtml(p.url)}" tabindex="-1" aria-hidden="true">
    <img src="${escapeHtml(p.image)}" alt="" loading="lazy" width="480" height="480">
    ${tag}
  </a>
  <div class="card__body">
    ${p.category ? `<p class="card__category">${escapeHtml(p.category.name)} · ${escapeHtml(p.brand)}</p>` : ''}
    <h3 class="card__title"><a href="${escapeHtml(p.url)}">${escapeHtml(p.name)}</a></h3>
    <p class="card__desc">${escapeHtml(truncate(p.description, 90))}</p>
    <div class="card__rating">${stars(p.rating, lang)}<span class="muted">(${escapeHtml(p.ratingCount)})</span></div>
    <div class="card__footer">
      <p class="price">${oldPrice}<span class="price__now">${escapeHtml(money(p.price, currency))}</span></p>
      ${badge(p.stock, lang)}
    </div>${addForm}
  </div>
</article>`;
}

const CART_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg>';

module.exports = { productCard };
