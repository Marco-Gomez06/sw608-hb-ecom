// {{formatDate createdAt}} -> fecha absoluta localizada ("10 de diciembre de 2026, 14:39").
const { localeOf } = require('./locale');

module.exports = function formatDate(date, options) {
  const d = date instanceof Date ? date : new Date(date);
  if (date === null || date === undefined || Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(localeOf(options), {
    dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Lima',
  }).format(d);
};
