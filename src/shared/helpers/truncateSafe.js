// {{truncateSafe description 120}}
// Trunca TEXTO PLANO por puntos de código (no rompe emojis ni entidades HTML) y
// devuelve un string normal: Handlebars lo escapa después con {{ }}. Así nunca se
// corta una entidad (&amp;) ni se deja una etiqueta abierta.
module.exports = function truncateSafe(text, length) {
  if (text === null || text === undefined) return '';
  const str = String(text).replace(/\s+/g, ' ').trim();
  const max = Number.isInteger(length) && length > 0 ? length : 120;
  const chars = Array.from(str);
  if (chars.length <= max) return str;
  let cut = chars.slice(0, max).join('');
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > max * 0.6) cut = cut.slice(0, lastSpace);
  return cut.replace(/[\s.,;:!?-]+$/, '') + '…';
};
