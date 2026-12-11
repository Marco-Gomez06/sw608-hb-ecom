// {{ratingStars rating}} -> estrellas accesibles (llenas, medias y vacías).
// Devuelve SafeString porque genera markup, pero todo texto interpolado se escapa.
module.exports = (Handlebars, i18n) => function ratingStars(value, options) {
  const raw = Number(value);
  const rating = Number.isFinite(raw) ? Math.min(5, Math.max(0, Math.round(raw * 2) / 2)) : 0;
  const lang = options && options.data && options.data.root && options.data.root.lang;
  const label = i18n.t(lang, 'rating.label', { value: rating.toFixed(1) });
  const stars = [];
  for (let i = 1; i <= 5; i += 1) {
    const kind = rating >= i ? 'full' : rating >= i - 0.5 ? 'half' : 'empty';
    stars.push('<span class="star star--' + kind + '" aria-hidden="true">★</span>');
  }
  return new Handlebars.SafeString(
    '<span class="stars" role="img" aria-label="' + Handlebars.escapeExpression(label) + '">' + stars.join('') + '</span>',
  );
};
