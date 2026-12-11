// Criterio de éxito del DSL: el mismo fragmento con template literal vs Handlebars.
const { getRenderer } = require('../../src/server/view/renderer');

const PAYLOAD = '<img src=x onerror="alert(\'XSS\')">';
const review = { author: 'Ana <b>Torres</b>', comment: PAYLOAD };

// Caso A: JavaScript puro (lo que haría innerHTML con un template literal)
const templateLiteral = (r) => `
<li class="review">
  <strong>${r.author}</strong>
  <p>${r.comment}</p>
</li>`;

describe('XSS: template literal vs Handlebars', () => {
  test('Caso A: el template literal inyecta la etiqueta ejecutable', () => {
    const html = templateLiteral(review);
    expect(html).toContain('<img src=x onerror="alert(\'XSS\')">');
    expect(html).toContain('<b>Torres</b>');
  });

  test('Caso B: Handlebars escapa < > " \' = y no crea etiquetas', () => {
    const html = getRenderer().renderPartial('xss-review', { review, lang: 'es' });
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;img src&#x3D;x onerror&#x3D;&quot;alert(&#x27;XSS&#x27;)&quot;&gt;');
    expect(html).toContain('Ana &lt;b&gt;Torres&lt;/b&gt;');
  });

  test('las plantillas de la tienda no usan triple llave con datos de usuario', () => {
    const fs = require('fs');
    const path = require('path');
    const dir = path.join(__dirname, '../../src/views');
    const triple = [];
    ['layouts', 'partials', 'templates'].forEach((level) => fs.readdirSync(path.join(dir, level)).forEach((f) => {
      const src = fs.readFileSync(path.join(dir, level, f), 'utf8');
      (src.match(/\{\{\{[^}]+\}\}\}/g) || []).forEach((m) => triple.push(level + '/' + f + ': ' + m));
    }));
    // Únicos usos permitidos: cuerpo ya renderizado por el DSL y JSON serializado/escapado.
    expect(triple).toEqual(['layouts/main.hbs: {{{body}}}', 'layouts/main.hbs: {{{json state}}}']);
  });

  test('el estado inicial no puede cerrar la etiqueta <script>', () => {
    const html = getRenderer().renderPage('not-found', {
      lang: 'es', currency: 'PEN', languages: [], currencies: [], cartBadge: { count: 0 }, nav: {},
      state: { evil: '</script><script>alert(1)</script>' },
    });
    expect(html).not.toContain('</script><script>alert(1)');
    expect(html).toContain('\\u003c/script\\u003e');
  });
});
