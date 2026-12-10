// Lee el estado inicial serializado por el servidor en <script type="application/json">.
export function readState(document) {
  const el = document.getElementById('__STATE__');
  if (!el) return { lang: 'es', currency: 'PEN', now: Date.now() };
  try {
    return JSON.parse(el.textContent);
  } catch (err) {
    console.error('[hb-ecom] estado inicial inválido', err);
    return { lang: 'es', currency: 'PEN', now: Date.now() };
  }
}
