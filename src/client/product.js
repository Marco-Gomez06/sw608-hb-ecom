// Ficha de producto: galería y selector de cantidad (solo manipulación de atributos).
export function initProduct({ document }) {
  document.addEventListener('click', (e) => {
    const thumb = e.target.closest('[data-gallery-thumb]');
    if (thumb) {
      const gallery = thumb.closest('[data-gallery]');
      gallery.querySelector('[data-gallery-main]').src = thumb.dataset.galleryThumb;
      gallery.querySelectorAll('[data-gallery-thumb]').forEach((b) => {
        const active = b === thumb;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      return;
    }
    const step = e.target.closest('[data-qty-step]');
    if (step) {
      const input = step.closest('[data-qty]').querySelector('input');
      const min = Number(input.min) || 1;
      const max = Number(input.max) || 99;
      const next = Math.min(max, Math.max(min, (Number(input.value) || min) + Number(step.dataset.qtyStep)));
      if (String(next) !== input.value) {
        input.value = String(next);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  });

  // El checkout se envía de forma tradicional (validación en servidor); solo se
  // muestra el estado de "procesando" para evitar dobles envíos.
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-checkout-form]');
    if (!form) return;
    const btn = form.querySelector('button[type="submit"]');
    if (btn.disabled) { e.preventDefault(); return; }
    const label = btn.querySelector('span');
    if (label && btn.dataset.labelBusy) label.textContent = btn.dataset.labelBusy;
    btn.classList.add('is-busy');
    setTimeout(() => { btn.disabled = true; }, 0);
  });
}
