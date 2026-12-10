// Genera ilustraciones SVG locales para cada producto (3 vistas por producto) a
// partir del dataset semilla. Así la tienda no depende de imágenes externas.
const fs = require('fs');
const path = require('path');
const { categories, products } = require('./data/catalog');

const OUT = path.join(__dirname, '../public/img/products');

function svg({ emoji, colors, variant }) {
  const [c1, c2] = colors;
  const views = [
    { rotate: -8, scale: 1, x: 400, y: 430, angle: '135' },
    { rotate: 12, scale: 1.25, x: 420, y: 470, angle: '45' },
    { rotate: 0, scale: 0.8, x: 400, y: 420, angle: '90' },
  ];
  const v = views[variant];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <linearGradient id="bg" gradientTransform="rotate(${v.angle} .5 .5)"><stop offset="0" stop-color="${c2}" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".45" r=".5"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="28" stdDeviation="26" flood-color="${c1}" flood-opacity=".35"/></filter>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <circle cx="${variant === 1 ? 560 : 610}" cy="${variant === 2 ? 640 : 170}" r="${120 + variant * 30}" fill="${c1}" opacity=".12"/>
  <circle cx="${variant === 1 ? 180 : 150}" cy="${variant === 2 ? 160 : 650}" r="90" fill="${c2}" opacity=".35"/>
  <circle cx="400" cy="400" r="270" fill="url(#glow)"/>
  <ellipse cx="400" cy="660" rx="${190 * v.scale}" ry="26" fill="${c1}" opacity=".18"/>
  <g filter="url(#sh)" transform="translate(${v.x} ${v.y}) rotate(${v.rotate}) scale(${v.scale})">
    <text x="0" y="0" font-size="320" text-anchor="middle" dominant-baseline="middle" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${emoji}</text>
  </g>
</svg>
`;
}

function generate() {
  fs.mkdirSync(OUT, { recursive: true });
  const colorsBy = Object.fromEntries(categories.map((c) => [c.slug, c.colors]));
  let n = 0;
  for (const p of products) {
    for (let variant = 0; variant < 3; variant += 1) {
      fs.writeFileSync(path.join(OUT, `${p.slug}-${variant + 1}.svg`), svg({ emoji: p.emoji, colors: colorsBy[p.category], variant }));
      n += 1;
    }
  }
  console.log(`[images] ${n} imágenes SVG en public/img/products`);
}

if (require.main === module) generate();
module.exports = { generate };
