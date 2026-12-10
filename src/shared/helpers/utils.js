// Helpers utilitarios de presentación.
const SAFE_URL = /^(https?:\/\/|\/(?!\/)|#|\?|mailto:)/i;

module.exports = {
  // {{#if (eq a b)}}
  eq: (a, b) => a === b,
  // Serializa estado para <script type="application/json">: escapa "<" y separadores de línea
  // para que un "</script>" dentro de los datos no cierre la etiqueta.
  json: (obj) => JSON.stringify(obj === undefined ? null : obj)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'),
  // {{concat "order.statuses." status}}: construye claves i18n o ids dinámicos.
  concat: (...args) => args.slice(0, -1).map((a) => (a === undefined || a === null ? '' : String(a))).join(''),
  // {{safeUrl url}}: el escape HTML no bloquea "javascript:" dentro de href;
  // este helper solo permite http(s), rutas relativas, anclas y mailto.
  safeUrl: (url) => (typeof url === 'string' && SAFE_URL.test(url.trim()) ? url.trim() : '#'),
};
