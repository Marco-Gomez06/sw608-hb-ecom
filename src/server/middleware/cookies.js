// Parser mínimo de cookies (evita una dependencia extra para un caso simple).
module.exports = function cookies(req, _res, next) {
  req.cookies = {};
  const header = req.headers.cookie;
  if (header) {
    header.split(';').forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx < 0) return;
      const key = pair.slice(0, idx).trim();
      const raw = pair.slice(idx + 1).trim();
      try {
        req.cookies[key] = decodeURIComponent(raw);
      } catch {
        req.cookies[key] = raw; // valor mal codificado: se conserva literal
      }
    });
  }
  next();
};
