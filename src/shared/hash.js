// Hash FNV-1a de 32 bits (determinista y sin dependencias) usado para verificar
// que el HTML producido en servidor y en navegador es idéntico byte a byte.
module.exports = function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
};
