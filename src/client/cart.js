// Carrito: agregar desde catálogo/ficha y modificar/eliminar en la página del carrito.
// Cada respuesta de la API es el view model del carrito, que se pinta con los
// partials "cart-content" y "cart-badge" (los mismos del SSR).
export function initCart({ ui, document }) {
  function renderCart(payload) {
    ui.updateRegion('cart-badge', 'cart-badge', { count: payload.data.count }, payload.meta);
    ui.updateRegion('cart-content', 'cart-content', payload.data, payload.meta);
  }

  document.addEventListener('submit', async (e) => {
    const add = e.target.closest('[data-add-to-cart]');
    if (add) {
      e.preventDefault();
      const btn = add.querySelector('button[type="submit"]');
      ui.setBusy(btn, true);
      try {
        const fd = new FormData(add);
        const payload = await ui.request('POST', '/api/cart/items', { productId: fd.get('productId'), qty: Number(fd.get('qty') || 1) });
        renderCart(payload);
        ui.toast(payload.message.text, { action: { url: '/carrito', labelKey: 'cart.viewCart' } });
      } catch (err) {
        ui.toast(err.message, { type: 'error' });
      } finally {
        ui.setBusy(btn, false);
      }
      return;
    }
    const update = e.target.closest('[data-cart-update]');
    if (update) { e.preventDefault(); sendUpdate(update); return; }
    const remove = e.target.closest('[data-cart-remove]');
    if (remove) {
      e.preventDefault();
      try {
        const payload = await ui.request('DELETE', '/api/cart/items/' + encodeURIComponent(remove.dataset.cartRemove));
        renderCart(payload);
        ui.toast(payload.message.text);
      } catch (err) {
        ui.toast(err.message, { type: 'error' });
      }
    }
  });

  const timers = new Map();
  async function sendUpdate(form) {
    const id = form.dataset.cartUpdate;
    const input = form.querySelector('input[name="qty"]');
    const hadFocus = document.activeElement === input;
    try {
      const payload = await ui.request('PATCH', '/api/cart/items/' + encodeURIComponent(id), { qty: Number(input.value) });
      renderCart(payload);
      if (hadFocus) {
        const again = document.getElementById(input.id);
        if (again) again.focus();
      }
    } catch (err) {
      ui.toast(err.message, { type: 'error' });
      const fresh = await ui.request('GET', '/api/cart').catch(() => null);
      if (fresh) renderCart(fresh);
    }
  }

  document.addEventListener('change', (e) => {
    const form = e.target.closest('[data-cart-update]');
    if (!form || e.target.name !== 'qty') return;
    clearTimeout(timers.get(form.dataset.cartUpdate));
    timers.set(form.dataset.cartUpdate, setTimeout(() => sendUpdate(form), 250));
  });
}
