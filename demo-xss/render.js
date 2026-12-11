// CASO B — el mismo fragmento con Handlebars (escape automático de {{ }}).
// Ejecutar:  node demo-xss/render.js  [payload opcional]
// Imprime el HTML generado por Handlebars y el que produciría un template literal.
const Handlebars = require('handlebars');

const payload = process.argv[2] || '<img src=x onerror="alert(\'XSS\')">';
const review = { author: 'Ana <b>Torres</b>', comment: payload };

const handlebarsSource = '<li class="review">\n  <strong>{{author}}</strong>\n  <p>{{comment}}</p>\n</li>';
const withHandlebars = Handlebars.compile(handlebarsSource)(review);
const withTemplateLiteral = `<li class="review">\n  <strong>${review.author}</strong>\n  <p>${review.comment}</p>\n</li>`;

console.log('Entrada:', payload, '\n');
console.log('── Caso A: template literal (vulnerable) ──');
console.log(withTemplateLiteral, '\n');
console.log('── Caso B: Handlebars {{comment}} (escapado) ──');
console.log(withHandlebars);
