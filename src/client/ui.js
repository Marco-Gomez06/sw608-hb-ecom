// Utilidades de interfaz: actualización de regiones con plantillas precompiladas,
// toasts y llamadas a la API JSON. Todo el HTML sale de plantillas Handlebars.
export function createUi({ renderer, state, document }) {
  function region(name) {
    return document.querySelector('[data-region="' + name + '"]');
  }

  // Renderiza un partial con el view model recibido de la API y reemplaza SOLO
  // el contenido de la región indicada.
  function updateRegion(name, partial, data, meta) {
    const el = region(name);
    if (!el) return null;
    const context = Object.assign({}, data, meta || { lang: state.lang, currency: state.currency, now: Date.now() });
    el.innerHTML = renderer.renderPartial(partial, context);
    return el;
  }

  function toast(message, { type = 'success', action } = {}) {
    const container = region('toasts');
    if (!container) return;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = renderer.renderPartial('toast', { type, text: message, action, lang: state.lang });
    const node = wrapper.firstElementChild;
    container.appendChild(node);
    setTimeout(() => node.remove(), type === 'error' ? 8000 : 5000);
  }

  async function request(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: Object.assign({ Accept: 'application/json' }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    let payload = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    if (!res.ok) {
      const error = new Error((payload && payload.error && payload.error.message) || res.statusText);
      error.status = res.status;
      error.details = payload && payload.error && payload.error.details;
      throw error;
    }
    return payload;
  }

  function setBusy(button, busy) {
    if (!button) return;
    const label = button.querySelector('span') || button;
    if (busy) {
      button.dataset.labelIdle = label.textContent;
      if (button.dataset.labelBusy) label.textContent = button.dataset.labelBusy;
      button.disabled = true;
      button.classList.add('is-busy');
    } else {
      if (button.dataset.labelIdle) label.textContent = button.dataset.labelIdle;
      button.disabled = false;
      button.classList.remove('is-busy');
    }
  }

  document.addEventListener('click', (e) => {
    const close = e.target.closest('[data-action="dismiss-toast"]');
    if (close) close.closest('.toast').remove();
  });

  return { region, updateRegion, toast, request, setBusy, state };
}
