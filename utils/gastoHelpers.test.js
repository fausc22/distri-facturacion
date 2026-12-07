const assert = require('assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const Module = require('module');

function loadEsModuleAsCjs(filePath, exportNames) {
  const code = fs.readFileSync(filePath, 'utf8');
  const transformed = code
    .replace(/export const /g, 'const ')
    .replace(/export function /g, 'function ')
    .concat(`\nmodule.exports = { ${exportNames.join(', ')} };\n`);
  const mod = { exports: {} };
  const requireFn = Module.createRequire(filePath);
  const wrapper = vm.runInThisContext(
    `(function (exports, require, module, __filename, __dirname) { ${transformed}\n})`,
    { filename: filePath }
  );
  wrapper(mod.exports, requireFn, mod, filePath, path.dirname(filePath));
  return mod.exports;
}

function run() {
  const names = [
    'CATEGORIA_OTROS',
    'CATEGORIAS_GASTO_FALLBACK',
    'parseMontoGasto',
    'validarGastoLocal',
    'construirPayloadGasto',
    'validarComprobante',
    'decideGastoSyncOutcome',
    'decideGastoErrorOutcome',
    'ordenarColaGastos',
  ];
  const h = loadEsModuleAsCjs(path.join(__dirname, 'gastoHelpers.js'), names);

  // Monto
  assert.strictEqual(h.parseMontoGasto('12.500,50'), 12500.5);
  assert.strictEqual(h.parseMontoGasto('12500,5'), 12500.5);
  assert.strictEqual(h.parseMontoGasto('12500.50'), 12500.5);
  assert.strictEqual(h.parseMontoGasto('12.500'), 12500);
  assert.strictEqual(h.parseMontoGasto('1.234.567'), 1234567);
  assert.strictEqual(h.parseMontoGasto('$ 800'), 800);
  assert.strictEqual(h.parseMontoGasto(''), 0);
  assert.strictEqual(h.parseMontoGasto('abc'), 0);
  assert.strictEqual(h.parseMontoGasto(350), 350);

  // Validación
  const ok = { descripcion: 'Combustible', monto: '1.000,00', formaPago: 'Efectivo', cuentaId: '3' };
  assert.strictEqual(h.validarGastoLocal(ok).valido, true);
  const vacio = h.validarGastoLocal({});
  assert.deepStrictEqual(Object.keys(vacio.errores).sort(), ['cuentaId', 'descripcion', 'formaPago', 'monto']);
  assert.ok(h.validarGastoLocal({ ...ok, monto: '0' }).errores.monto);
  assert.ok(h.validarGastoLocal({ ...ok, monto: '100000000' }).errores.monto);
  // "Otros" exige detalle
  assert.ok(h.validarGastoLocal({ ...ok, descripcion: h.CATEGORIA_OTROS }).errores.observaciones);
  assert.strictEqual(
    h.validarGastoLocal({ ...ok, descripcion: h.CATEGORIA_OTROS, observaciones: 'Taxi al depósito' }).valido,
    true
  );
  assert.ok(h.CATEGORIAS_GASTO_FALLBACK.includes(h.CATEGORIA_OTROS));

  // Payload
  assert.deepStrictEqual(
    h.construirPayloadGasto({ ...ok, observaciones: '  ' }, { operacionId: 'abc' }),
    {
      descripcion: 'Combustible',
      monto: 1000,
      forma_pago: 'Efectivo',
      observaciones: null,
      cuentaId: 3,
      operacion_id: 'abc',
    }
  );
  assert.strictEqual(
    h.construirPayloadGasto(ok, { operacionId: 'x', fecha: '2026-12-03T10:00:00.000Z' }).fecha,
    '2026-12-03T10:00:00.000Z'
  );
  assert.strictEqual('fecha' in h.construirPayloadGasto(ok, { operacionId: 'x' }), false);

  // Comprobante
  assert.strictEqual(h.validarComprobante(null).valido, true);
  assert.strictEqual(h.validarComprobante({ size: 100, type: 'image/png' }).valido, true);
  assert.strictEqual(h.validarComprobante({ size: 11 * 1024 * 1024, type: 'image/png' }).valido, false);
  assert.strictEqual(h.validarComprobante({ size: 100, type: 'text/plain' }).valido, false);

  // Resultado del servidor
  assert.strictEqual(h.decideGastoSyncOutcome({ success: true, data: { id: 9 } }).action, 'remove_synced');
  assert.strictEqual(h.decideGastoSyncOutcome({ success: true, existing: true, data: { id: 9 } }).action, 'remove_duplicate');
  assert.strictEqual(h.decideGastoSyncOutcome({ success: true }).action, 'keep_ambiguous');
  assert.strictEqual(h.decideGastoSyncOutcome({ success: false, message: 'x' }).action, 'keep_error');

  // Errores
  assert.strictEqual(h.decideGastoErrorOutcome({ status: null }).action, 'retry');
  assert.strictEqual(h.decideGastoErrorOutcome({ status: 503 }).action, 'retry');
  assert.strictEqual(h.decideGastoErrorOutcome({ status: 409, code: 'OPERACION_EN_CURSO' }).action, 'retry');
  assert.strictEqual(h.decideGastoErrorOutcome({ status: 409, code: 'OPERACION_CONFLICTO' }).action, 'conflict');
  assert.strictEqual(h.decideGastoErrorOutcome({ status: 401 }).action, 'auth');
  assert.strictEqual(h.decideGastoErrorOutcome({ status: 400, message: 'monto' }).action, 'needs_fix');

  // Orden de la cola: por fecha de captura
  const cola = h.ordenarColaGastos([
    { tempId: 'b', fechaCaptura: '2026-12-03T11:00:00.000Z' },
    { tempId: 'a', fechaCaptura: '2026-12-03T09:00:00.000Z' },
    { tempId: 'c', fechaCaptura: '2026-12-03T09:00:00.000Z' },
  ]);
  assert.deepStrictEqual(cola.map((x) => x.tempId), ['a', 'c', 'b']);

  console.log('✅ gastoHelpers.test.js OK');
}

try {
  run();
} catch (error) {
  console.error('❌ gastoHelpers.test.js FAIL', error);
  process.exit(1);
}
