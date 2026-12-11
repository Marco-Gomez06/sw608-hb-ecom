// Verificación del isomorfismo (?iso=1). El servidor envía el contexto de una región
// y el hash FNV-1a del HTML que generó. El navegador ejecuta la MISMA plantilla
// precompilada con el MISMO contexto y compara:
//   1) hash del string generado  (igualdad byte a byte con el servidor);
//   2) DOM: el HTML del cliente, parseado, frente al DOM existente de la región.
// No reemplaza el DOM: solo informa el resultado (toast + consola).
export function verifyIsomorphism({ renderer, state, document, ui, hash }) {
  const { iso } = state;
  const region = document.querySelector('[data-region="' + iso.region + '"]');
  const html = renderer.renderPartial(iso.partial, Object.assign({}, iso.context, { lang: state.lang, currency: state.currency, now: state.now }));
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const clientHash = hash(html);
  const result = {
    region: iso.region,
    serverHash: iso.hash,
    clientHash,
    sameString: clientHash === iso.hash && html.length === iso.length,
    sameDom: Boolean(region) && tpl.innerHTML === region.innerHTML,
    bytes: html.length,
  };
  result.ok = result.sameString && result.sameDom;
  console.info('[hb-ecom] verificación isomórfica', result);
  const text = result.ok
    ? renderer.hb.helpers.t('iso.verified', { hash: { hash: clientHash }, data: { root: state } })
    : renderer.hb.helpers.t('iso.mismatch', { hash: {}, data: { root: state } });
  ui.toast(text, { type: result.ok ? 'success' : 'error' });
  document.documentElement.dataset.iso = result.ok ? 'ok' : 'mismatch';
  return result;
}
