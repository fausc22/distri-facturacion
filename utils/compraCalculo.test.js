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
  const {
    parseNumeroInput,
    calcularSubtotalLinea,
    calcularIvaSugerido,
    calcularTotalesCarrito,
    calcularMargenPorcentaje,
    calcularVariacionPorcentaje,
    listarCambiosCatalogo,
    advertenciasLinea,
    validarCarrito,
    etiquetaOrigenCosto,
    fechaLocalISO,
  } = loadEsModuleAsCjs(path.join(__dirname, 'compraCalculo.js'), [
    'parseNumeroInput',
    'calcularSubtotalLinea',
    'calcularIvaSugerido',
    'calcularTotalesCarrito',
    'calcularMargenPorcentaje',
    'calcularVariacionPorcentaje',
    'listarCambiosCatalogo',
    'advertenciasLinea',
    'validarCarrito',
    'etiquetaOrigenCosto',
    'fechaLocalISO',
  ]);

  // Números en formato argentino y simple
  assert.strictEqual(parseNumeroInput('1.234,56'), 1234.56);
  assert.strictEqual(parseNumeroInput('1234,5'), 1234.5);
  assert.strictEqual(parseNumeroInput('12.5'), 12.5);
  assert.ok(Number.isNaN(parseNumeroInput('')));
  assert.ok(Number.isNaN(parseNumeroInput('abc')));

  // Subtotal en centavos, con cantidades decimales
  assert.strictEqual(calcularSubtotalLinea(2.5, 10.1), 25.25);
  assert.strictEqual(calcularSubtotalLinea(0.333, 100), 33.3);
  assert.strictEqual(calcularSubtotalLinea(3, 0.1), 0.3);

  // IVA: por alícuota de cada producto (no 21% fijo)
  const carrito = [
    { id: 1, subtotal: 200, iva: 21 },
    { id: 2, subtotal: 50, iva: 10.5 },
    { id: 3, subtotal: 100, iva: 0 },
  ];
  assert.strictEqual(calcularIvaSugerido(carrito), 47.25);
  const t = calcularTotalesCarrito(carrito);
  assert.deepStrictEqual([t.subtotal, t.iva, t.total, t.ivaEsManual], [350, 47.25, 397.25, false]);
  const tm = calcularTotalesCarrito(carrito, 40);
  assert.deepStrictEqual([tm.iva, tm.total, tm.ivaEsManual], [40, 390, true]);
  // un IVA manual igual al sugerido no se marca como manual
  assert.strictEqual(calcularTotalesCarrito(carrito, 47.25).ivaEsManual, false);
  // alícuota desconocida => 21
  assert.strictEqual(calcularIvaSugerido([{ id: 9, subtotal: 100, iva: 7 }]), 21);

  // Márgenes y variaciones
  assert.strictEqual(calcularMargenPorcentaje(80, 100), 20);
  assert.strictEqual(calcularMargenPorcentaje(100, 0), null);
  assert.strictEqual(calcularVariacionPorcentaje(100, 120), 20);
  assert.strictEqual(calcularVariacionPorcentaje(0, 120), null);

  // Cambios de catálogo: solo lo que realmente cambia
  const cambios = listarCambiosCatalogo([
    { id: 1, nombre: 'A', precio_costo: 120, precio_venta: 180, costo_catalogo: 100, precio_catalogo: 150 },
    { id: 2, nombre: 'B', precio_costo: 50, precio_venta: 90, costo_catalogo: 50, precio_catalogo: 90 },
    { id: 3, nombre: 'C', precio_costo: 55, precio_venta: '', costo_catalogo: 50, precio_catalogo: 80 },
  ]);
  assert.strictEqual(cambios.length, 2);
  assert.deepStrictEqual(
    [cambios[0].cambiaCosto, cambios[0].cambiaPrecio, cambios[1].cambiaCosto, cambios[1].cambiaPrecio],
    [true, true, true, false]
  );

  // Advertencias
  assert.strictEqual(advertenciasLinea({ precio_costo: 100, precio_venta: 90, costo_catalogo: 100 }).length, 1);
  assert.strictEqual(advertenciasLinea({ precio_costo: 200, precio_venta: 300, costo_catalogo: 100 }).length, 1);
  assert.strictEqual(advertenciasLinea({ precio_costo: 100, precio_venta: 150, costo_catalogo: 100 }).length, 0);

  // Validación del carrito
  assert.strictEqual(validarCarrito([{ id: 1, cantidad: 1, precio_costo: 10, precio_venta: 12 }]).length, 0);
  assert.ok(validarCarrito([{ id: 1, cantidad: 0, precio_costo: 10 }]).length >= 1);
  assert.ok(validarCarrito([{ id: 1, cantidad: 1, precio_costo: 0 }]).length >= 1);
  assert.ok(
    validarCarrito([
      { id: 1, cantidad: 1, precio_costo: 5 },
      { id: 1, cantidad: 1, precio_costo: 5 },
    ]).some((m) => m.includes('repetido'))
  );

  // Fecha local (no UTC): 23:30 del 3/12 sigue siendo 2026-12-03
  assert.strictEqual(fechaLocalISO(new Date(2026, 11, 3, 23, 30)), '2026-12-03');
  assert.strictEqual(fechaLocalISO(new Date(2026, 0, 5, 0, 5)), '2026-01-05');

  assert.ok(etiquetaOrigenCosto('PROVEEDOR').includes('este proveedor'));
  assert.strictEqual(etiquetaOrigenCosto('x'), '');

  console.log('✅ compraCalculo.test.js OK');
}

try {
  run();
} catch (error) {
  console.error('❌ compraCalculo.test.js FAIL', error);
  process.exit(1);
}
