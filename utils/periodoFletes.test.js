const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function cargar(filePath, exportNames) {
  const code = fs.readFileSync(filePath, 'utf8')
    .replace(/export const /g, 'const ')
    .replace(/export function /g, 'function ')
    .concat(`\nmodule.exports = { ${exportNames.join(', ')} };\n`);
  const sandbox = { module: { exports: {} }, exports: {} };
  vm.runInNewContext(code, sandbox, { filename: filePath });
  return sandbox.module.exports;
}

const {
  ajustarMesHasta,
  periodoFletesPorDefecto,
  descripcionPeriodoFletes,
  armarSolicitudFletes
} = cargar(path.join(__dirname, 'periodoFletes.js'), [
  'ajustarMesHasta',
  'periodoFletesPorDefecto',
  'descripcionPeriodoFletes',
  'armarSolicitudFletes'
]);

// Septiembre a noviembre dentro del mismo año
const rango = armarSolicitudFletes({ anio: '2026', mesDesde: '9', mesHasta: '11' });
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(rango.data)),
  { mes: 9, anio: 2026, anioDesde: 2026, mesDesde: 9, anioHasta: 2026, mesHasta: 11 }
);
assert.strictEqual(rango.multiple, true);
assert.strictEqual(rango.etiqueta, 'Septiembre a Noviembre 2026');
assert.strictEqual(rango.nombreArchivo, 'Listado_Fletes_2026-09_a_2026-11.pdf');

// Mismo mes desde y hasta: solo ese mes
const unMes = armarSolicitudFletes({ anio: '2026', mesDesde: '10', mesHasta: '10' });
assert.strictEqual(unMes.etiqueta, 'Solo Octubre 2026');
assert.strictEqual(unMes.nombreArchivo, 'Listado_Fletes_2026-10.pdf');
assert.strictEqual(unMes.data.mesDesde, unMes.data.mesHasta);
assert.strictEqual(unMes.multiple, false);
assert.strictEqual(unMes.data.mes, 10);
assert.strictEqual(unMes.data.anio, 2026);

// Errores
assert.ok(armarSolicitudFletes({ anio: '', mesDesde: '9', mesHasta: '11' }).error);
assert.ok(armarSolicitudFletes({ anio: '2026', mesDesde: '', mesHasta: '11' }).error);
assert.ok(armarSolicitudFletes({ anio: '2026', mesDesde: '11', mesHasta: '9' }).error);

// El mes hasta se corrige cuando queda antes que el desde
assert.strictEqual(ajustarMesHasta('9', '3'), '9');
assert.strictEqual(ajustarMesHasta('9', ''), '9');
assert.strictEqual(ajustarMesHasta('9', '11'), '11');
assert.strictEqual(ajustarMesHasta('', '4'), '4');

// Valor inicial: diciembre 2026 -> septiembre a noviembre 2026
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(periodoFletesPorDefecto(new Date(2026, 11, 7)))),
  { anio: '2026', mesDesde: '9', mesHasta: '11' }
);
// Enero: el mes pasado es diciembre del año anterior, un solo mes
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(periodoFletesPorDefecto(new Date(2027, 0, 10)))),
  { anio: '2026', mesDesde: '10', mesHasta: '12' }
);
// Febrero: mes pasado enero -> solo enero
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(periodoFletesPorDefecto(new Date(2027, 1, 10)))),
  { anio: '2027', mesDesde: '1', mesHasta: '1' }
);

assert.strictEqual(descripcionPeriodoFletes({ anio: '2026', mesDesde: '9', mesHasta: '11' }), 'Septiembre a Noviembre 2026');

console.log('periodoFletes: ok');
