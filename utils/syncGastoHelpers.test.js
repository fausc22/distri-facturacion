const assert = require('assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const Module = require('module');

/** Carga varios módulos ESM sin imports como un solo scope (el motor usa las funciones de gastoHelpers). */
function loadModules(files, exportNames) {
  const code = files
    .map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8'))
    .join('\n')
    .replace(/^import .*$/gm, '')
    .replace(/export const /g, 'const ')
    .replace(/export async function /g, 'async function ')
    .replace(/export function /g, 'function ')
    .concat(`\nmodule.exports = { ${exportNames.join(', ')} };\n`);
  const mod = { exports: {} };
  const filePath = path.join(__dirname, 'syncGastoHelpers.js');
  const wrapper = vm.runInThisContext(
    `(function (exports, require, module, __filename, __dirname) { ${code}\n})`,
    { filename: filePath }
  );
  wrapper(mod.exports, Module.createRequire(filePath), mod, filePath, __dirname);
  return mod.exports;
}

function memoria(inicial = []) {
  const mapa = new Map(inicial.map((i) => [i.tempId, JSON.parse(JSON.stringify(i))]));
  return {
    mapa,
    async listar(userId) {
      return [...mapa.values()].filter((i) => i.userId === userId).map((i) => JSON.parse(JSON.stringify(i)));
    },
    async guardar(item) {
      mapa.set(item.tempId, JSON.parse(JSON.stringify(item)));
    },
    async eliminar(tempId) {
      mapa.delete(tempId);
    },
  };
}

const item = (tempId, captura, extra = {}) => ({
  ...api.crearItemGastoOffline({
    tempId,
    userId: 1,
    payload: { descripcion: 'Combustible', monto: 100, forma_pago: 'Efectivo', cuentaId: 2, operacion_id: `op-${tempId}` },
    fechaCaptura: captura,
    resumen: { descripcion: 'Combustible' },
  }),
  ...extra,
});

let api;

async function run() {
  api = loadModules(['gastoHelpers.js', 'syncGastoHelpers.js'], [
    'sincronizarColaGastos',
    'crearItemGastoOffline',
    'contarGastosOffline',
    'ESTADOS_GASTO_OFFLINE',
  ]);
  const E = api.ESTADOS_GASTO_OFFLINE;

  // El ítem recién creado lleva la fecha de captura en el payload
  const nuevo = item('a', '2026-12-03T09:00:00.000Z');
  assert.strictEqual(nuevo.payload.fecha, '2026-12-03T09:00:00.000Z');
  assert.strictEqual(nuevo.estado, E.PENDIENTE);

  // 1) Envío feliz: secuencial, en orden de captura, y se borra lo confirmado
  {
    const storage = memoria([item('c', '2026-12-03T11:00:00.000Z'), item('a', '2026-12-03T09:00:00.000Z'), item('b', '2026-12-03T10:00:00.000Z')]);
    const orden = [];
    const r = await api.sincronizarColaGastos({
      userId: 1,
      storage,
      enviarGasto: async (p) => {
        orden.push(p.operacion_id);
        return { ok: true, body: { success: true, data: { id: orden.length } } };
      },
    });
    assert.deepStrictEqual(orden, ['op-a', 'op-b', 'op-c']);
    assert.strictEqual(r.enviados, 3);
    assert.strictEqual(storage.mapa.size, 0);
    assert.strictEqual(r.detenido, null);
  }

  // 2) Otro usuario no ve ni envía la cola ajena
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z')]);
    let llamadas = 0;
    await api.sincronizarColaGastos({ userId: 99, storage, enviarGasto: async () => { llamadas += 1; return { ok: true, body: { success: true, data: { id: 1 } } }; } });
    assert.strictEqual(llamadas, 0);
    assert.strictEqual(storage.mapa.size, 1);
  }

  // 3) Sin red: se corta, nada se pierde, el estado vuelve a pendiente con el error
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z'), item('b', '2026-12-03T10:00:00.000Z')]);
    let llamadas = 0;
    const r = await api.sincronizarColaGastos({
      userId: 1,
      storage,
      enviarGasto: async () => { llamadas += 1; return { ok: false, status: null, message: 'Network Error' }; },
    });
    assert.strictEqual(llamadas, 1, 'no insiste con el resto');
    assert.strictEqual(r.detenido, 'red');
    assert.strictEqual(storage.mapa.size, 2);
    const a = storage.mapa.get('a');
    assert.strictEqual(a.estado, E.PENDIENTE);
    assert.strictEqual(a.intentos, 1);
    assert.ok(a.ultimoError);
    assert.strictEqual(a.payload.operacion_id, 'op-a', 'mismo operacion_id en el reintento');
  }

  // 4) Sesión vencida: se corta y se conserva
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z')]);
    const r = await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto: async () => ({ ok: false, status: 401 }) });
    assert.strictEqual(r.detenido, 'auth');
    assert.strictEqual(storage.mapa.get('a').estado, E.PENDIENTE);
  }

  // 5) Rechazo de validación: se marca ese ítem y se sigue con los demás
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z'), item('b', '2026-12-03T10:00:00.000Z')]);
    const r = await api.sincronizarColaGastos({
      userId: 1,
      storage,
      enviarGasto: async (p) =>
        p.operacion_id === 'op-a'
          ? { ok: false, status: 400, message: 'La fecha del gasto no puede ser anterior a 90 días' }
          : { ok: true, body: { success: true, data: { id: 7 } } },
    });
    assert.strictEqual(r.rechazados, 1);
    assert.strictEqual(r.enviados, 1);
    assert.strictEqual(storage.mapa.get('a').estado, E.RECHAZADO);
    assert.ok(!storage.mapa.has('b'));
    // En el siguiente ciclo el rechazado no se reenvía solo
    let llamadas = 0;
    await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto: async () => { llamadas += 1; return { ok: true, body: { success: true, data: { id: 1 } } }; } });
    assert.strictEqual(llamadas, 0);
  }

  // 6) Conflicto de operación: se marca y no se borra
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z')]);
    const r = await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto: async () => ({ ok: false, status: 409, code: 'OPERACION_CONFLICTO' }) });
    assert.strictEqual(r.conflictos, 1);
    assert.strictEqual(storage.mapa.get('a').estado, E.CONFLICTO);
  }

  // 7) Duplicado explícito (existing) se limpia sin contarlo como nuevo
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z')]);
    const r = await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto: async () => ({ ok: true, body: { success: true, existing: true, data: { id: 5 } } }) });
    assert.strictEqual(r.duplicados, 1);
    assert.strictEqual(r.enviados, 0);
    assert.strictEqual(storage.mapa.size, 0);
  }

  // 8) Respuesta sin id: no se borra
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z')]);
    await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto: async () => ({ ok: true, body: { success: true } }) });
    assert.strictEqual(storage.mapa.size, 1);
    assert.strictEqual(storage.mapa.get('a').estado, E.PENDIENTE);
  }

  // 9) Comprobante: si falla NO se reenvía el gasto, solo el archivo
  {
    const comprobante = { nombre: 'ticket.jpg', tipo: 'image/jpeg', size: 10, blob: 'x' };
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z', { comprobante })]);
    let envios = 0;
    let subidas = 0;
    let archivoOk = false;
    const enviarGasto = async () => { envios += 1; return { ok: true, body: { success: true, data: { id: 42 } } }; };
    const subirComprobante = async (id) => { subidas += 1; assert.strictEqual(id, 42); return archivoOk; };

    let r = await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto, subirComprobante });
    assert.strictEqual(r.enviados, 1);
    assert.strictEqual(storage.mapa.get('a').estado, E.COMPROBANTE_PENDIENTE);
    assert.strictEqual(storage.mapa.get('a').serverGastoId, 42);

    r = await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto, subirComprobante });
    assert.strictEqual(envios, 1, 'el gasto no se vuelve a enviar');
    assert.strictEqual(subidas, 2);
    assert.strictEqual(storage.mapa.size, 1);

    archivoOk = true;
    r = await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto, subirComprobante });
    assert.strictEqual(r.comprobantesSubidos, 1);
    assert.strictEqual(envios, 1);
    assert.strictEqual(storage.mapa.size, 0);
  }

  // 10) 'enviando' colgado se retoma con el mismo operacion_id
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z', { estado: E.ENVIANDO, intentos: 1 })]);
    const vistos = [];
    await api.sincronizarColaGastos({ userId: 1, storage, enviarGasto: async (p) => { vistos.push(p.operacion_id); return { ok: true, body: { success: true, existing: true, data: { id: 3 } } }; } });
    assert.deepStrictEqual(vistos, ['op-a']);
    assert.strictEqual(storage.mapa.size, 0);
  }

  // 11) Cancelación entre ítems
  {
    const storage = memoria([item('a', '2026-12-03T09:00:00.000Z'), item('b', '2026-12-03T10:00:00.000Z')]);
    let n = 0;
    const r = await api.sincronizarColaGastos({
      userId: 1,
      storage,
      debeDetener: () => n >= 1,
      enviarGasto: async () => { n += 1; return { ok: true, body: { success: true, data: { id: n } } }; },
    });
    assert.strictEqual(r.detenido, 'cancelado');
    assert.strictEqual(storage.mapa.size, 1);
  }

  // 12) Conteo para el panel
  const c = api.contarGastosOffline([
    { estado: E.PENDIENTE },
    { estado: E.ENVIANDO },
    { estado: E.RECHAZADO },
    { estado: E.CONFLICTO },
    { estado: E.COMPROBANTE_PENDIENTE },
  ]);
  assert.deepStrictEqual(c, { total: 5, porEnviar: 2, conProblema: 2, comprobantes: 1 });

  console.log('✅ syncGastoHelpers.test.js OK');
}

run().catch((error) => {
  console.error('❌ syncGastoHelpers.test.js FAIL', error);
  process.exit(1);
});
