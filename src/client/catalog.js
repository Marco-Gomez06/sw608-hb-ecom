// Catálogo: búsqueda, filtros, orden y paginación sin recargar la página.
// La API devuelve el view model y el navegador lo pasa al MISMO partial
// "catalog-results" que usó el servidor en el render inicial.
const AUTO_SUBMIT = 'input[type="radio"], input[type="checkbox"], select';

function queryFromForm(form) {
  const params = new URLSearchParams();
  new FormData(form).forEach((value, key) => {
    if (typeof value === 'string' && value.trim() !== '' && !(key === 'sort' && value === 'relevance')) params.set(key, value.trim());
  });
  return params.toString();
}

export function initCatalog({ ui, document, window }) {
  const form = () => document.querySelector('[data-catalog-form]');
  if (!ui.region('catalog-results')) return;
  let controller = null;

  async function load(search, { push = true, syncFilters = false } = {}) {
    const results = ui.region('catalog-results');
    if (controller) controller.abort();
    controller = new AbortController();
    results.setAttribute('aria-busy', 'true');
    results.classList.add('is-loading');
    try {
      const qs = search.replace(/^\?/, '');
      const res = await fetch('/api/products' + (qs ? '?' + qs : ''), { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!res.ok) throw new Error((await res.json()).error.message);
      const { data, meta } = await res.json();
      ui.updateRegion('catalog-results', 'catalog-results', data, meta);
      if (syncFilters) ui.updateRegion('catalog-filters', 'catalog-filters', data, meta);
      if (push) window.history.pushState({ catalog: true }, '', data.url);
    } catch (err) {
      if (err.name !== 'AbortError') ui.toast(err.message, { type: 'error' });
    } finally {
      results.setAttribute('aria-busy', 'false');
      results.classList.remove('is-loading');
    }
  }

  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-catalog-form]')) return;
    e.preventDefault();
    load(queryFromForm(e.target));
  });

  document.addEventListener('change', (e) => {
    const f = form();
    if (e.target.matches('[data-sort-select]') && f) {
      f.querySelector('[data-sort-mirror]').value = e.target.value;
      load(queryFromForm(f));
    } else if (f && f.contains(e.target) && e.target.matches(AUTO_SUBMIT)) {
      load(queryFromForm(f));
    }
  });

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-catalog-link]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    load(new URL(link.href).search, { syncFilters: true }).then(() => {
      ui.region('catalog-results').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  window.addEventListener('popstate', () => load(window.location.search, { push: false, syncFilters: true }));
}
