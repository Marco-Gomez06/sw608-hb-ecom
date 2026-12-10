// Render ÚNICO e isomórfico. Recibe:
//  - Handlebars: el RUNTIME (handlebars/runtime), que no incluye el compilador;
//  - precompiled: el módulo generado en build (build/templates.precompiled.js);
//  - i18n: el módulo compartido de traducciones.
// El servidor y el navegador llaman a esta misma función con el mismo módulo
// precompilado, por lo que ejecutan exactamente las mismas funciones de plantilla.
const registerHelpers = require('./helpers');

function createRenderer({ Handlebars, precompiled, i18n }) {
  if (typeof precompiled !== 'function') {
    throw new Error('Plantillas no precompiladas: ejecute "npm run build".');
  }
  const hb = Handlebars.create();
  registerHelpers(hb, i18n);
  const { templates, partials, layouts } = precompiled(hb);
  Object.keys(partials).forEach((name) => hb.registerPartial(name, partials[name]));

  function get(kind, map, name) {
    const fn = map[name];
    if (!fn) throw new Error('Plantilla no precompilada: ' + kind + '/' + name);
    return fn;
  }

  return {
    hb,
    names: { templates: Object.keys(templates), partials: Object.keys(partials), layouts: Object.keys(layouts) },
    // Nivel 3: plantilla de página
    render(name, context) { return get('templates', templates, name)(context); },
    // Nivel 2: partial suelto (usado por el cliente para actualizar regiones)
    renderPartial(name, context) { return get('partials', partials, name)(context); },
    // Nivel 1 + 3: plantilla de página envuelta por su layout
    renderPage(name, context, layout = 'main') {
      const body = get('templates', templates, name)(context);
      return get('layouts', layouts, layout)(Object.assign({}, context, { body }));
    },
  };
}

module.exports = { createRenderer };
