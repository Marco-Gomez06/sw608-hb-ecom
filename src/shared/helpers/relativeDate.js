// {{relativeDate createdAt}} -> "hace 3 días" / "3 days ago"
// `now` se toma del contexto raíz (@root.now) para que servidor y navegador
// produzcan exactamente el mismo texto con el mismo contexto.
const { localeOf, rootOf } = require('./locale');

const UNITS = [
  ['year', 31536000], ['month', 2592000], ['week', 604800],
  ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1],
];

function toTime(value) {
  if (value === null || value === undefined || value === '') return NaN;
  const d = value instanceof Date ? value : new Date(value);
  return d.getTime();
}

module.exports = function relativeDate(date, options) {
  const time = toTime(date);
  if (Number.isNaN(time)) return '';
  const rootNow = toTime((options && options.hash && options.hash.now) || rootOf(options).now);
  const now = Number.isNaN(rootNow) ? Date.now() : rootNow;
  const diffSec = Math.round((time - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(localeOf(options), { numeric: 'auto' });
  for (const [unit, secs] of UNITS) {
    if (Math.abs(diffSec) >= secs || unit === 'second') {
      return rtf.format(Math.round(diffSec / secs), unit);
    }
  }
  return '';
};
