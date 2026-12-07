import { decideGastoErrorOutcome, decideGastoSyncOutcome, ordenarColaGastos } from '@/utils/gastoHelpers';

/**
 * Motor de sincronización de la cola de gastos offline.
 * Sin React ni IndexedDB: recibe `storage` y las funciones de red por parámetro para poder probarlo.
 *
 * Reglas (mismas que usePedidosHybrid):
 *  - envío SECUENCIAL en orden de captura,
 *  - un ítem solo se borra con id confirmado por el servidor o duplicado explícito (existing),
 *  - cada reintento usa el MISMO operacion_id: si el envío anterior sí llegó, el servidor responde existing,
 *  - el comprobante tiene estado propio: si falla, el gasto NO se reenvía, solo se reintenta el archivo,
 *  - sin red / 5xx / sesión vencida se corta el ciclo (el resto sigue pendiente); un rechazo de
 *    validación o un conflicto marca solo ese ítem y se sigue con los demás.
 */

export const ESTADOS_GASTO_OFFLINE = {
  PENDIENTE: 'pendiente',
  ENVIANDO: 'enviando',
  COMPROBANTE_PENDIENTE: 'comprobante_pendiente',
  RECHAZADO: 'rechazado',
  CONFLICTO: 'conflicto',
};

export function crearItemGastoOffline({ tempId, userId, payload, fechaCaptura, resumen = {}, comprobante = null }) {
  return {
    tempId,
    userId,
    estado: ESTADOS_GASTO_OFFLINE.PENDIENTE,
    intentos: 0,
    ultimoError: null,
    ultimoIntento: null,
    fechaCaptura,
    payload: { ...payload, fecha: payload.fecha || fechaCaptura },
    resumen,
    comprobante,
    serverGastoId: null,
  };
}

export function contarGastosOffline(items = []) {
  const cuenta = { total: items.length, porEnviar: 0, conProblema: 0, comprobantes: 0 };
  items.forEach((item) => {
    if (item.estado === ESTADOS_GASTO_OFFLINE.RECHAZADO || item.estado === ESTADOS_GASTO_OFFLINE.CONFLICTO) {
      cuenta.conProblema += 1;
    } else if (item.estado === ESTADOS_GASTO_OFFLINE.COMPROBANTE_PENDIENTE) {
      cuenta.comprobantes += 1;
    } else {
      cuenta.porEnviar += 1;
    }
  });
  return cuenta;
}

async function intentarComprobante(item, serverGastoId, { storage, subirComprobante, ahora }, resumen) {
  const base = { ...item, serverGastoId, estado: ESTADOS_GASTO_OFFLINE.COMPROBANTE_PENDIENTE };
  await storage.guardar(base);
  let ok = false;
  try {
    ok = await subirComprobante(serverGastoId, item.comprobante);
  } catch {
    ok = false;
  }
  if (ok) {
    await storage.eliminar(item.tempId);
    resumen.comprobantesSubidos += 1;
    return true;
  }
  await storage.guardar({
    ...base,
    ultimoIntento: ahora(),
    ultimoError: 'El gasto ya se registró, pero el comprobante no se pudo subir. Se reintentará.',
  });
  return false;
}

export async function sincronizarColaGastos({
  userId,
  storage,
  enviarGasto,
  subirComprobante = async () => true,
  ahora = () => new Date().toISOString(),
  debeDetener = () => false,
}) {
  const resumen = {
    enviados: 0,
    duplicados: 0,
    comprobantesSubidos: 0,
    rechazados: 0,
    conflictos: 0,
    detenido: null,
  };
  const ctx = { storage, subirComprobante, ahora };
  const items = ordenarColaGastos(await storage.listar(userId));

  for (const item of items) {
    if (debeDetener()) {
      resumen.detenido = 'cancelado';
      break;
    }
    if (item.estado === ESTADOS_GASTO_OFFLINE.RECHAZADO || item.estado === ESTADOS_GASTO_OFFLINE.CONFLICTO) continue;

    // El gasto ya está en el servidor: solo falta el archivo.
    if (item.estado === ESTADOS_GASTO_OFFLINE.COMPROBANTE_PENDIENTE && item.serverGastoId && item.comprobante) {
      await intentarComprobante(item, item.serverGastoId, ctx, resumen);
      continue;
    }

    // 'enviando' que quedó colgado (cierre de la app a mitad de envío) se trata como pendiente:
    // el operacion_id es el mismo, el servidor no duplica.
    const enCurso = {
      ...item,
      estado: ESTADOS_GASTO_OFFLINE.ENVIANDO,
      intentos: (item.intentos || 0) + 1,
      ultimoIntento: ahora(),
    };
    await storage.guardar(enCurso);

    let respuesta;
    try {
      respuesta = await enviarGasto(item.payload);
    } catch (error) {
      respuesta = { ok: false, status: null, message: error?.message || 'Sin conexión' };
    }

    if (respuesta?.ok) {
      const resultado = decideGastoSyncOutcome(respuesta.body);
      if (resultado.action === 'remove_synced' || resultado.action === 'remove_duplicate') {
        if (resultado.action === 'remove_synced') resumen.enviados += 1;
        else resumen.duplicados += 1;

        if (item.comprobante) {
          await intentarComprobante(enCurso, resultado.serverGastoId, ctx, resumen);
        } else {
          await storage.eliminar(item.tempId);
        }
        continue;
      }
      // Respuesta sin id confirmado: no se borra nada.
      await storage.guardar({ ...enCurso, estado: ESTADOS_GASTO_OFFLINE.PENDIENTE, ultimoError: resultado.message });
      continue;
    }

    const decision = decideGastoErrorOutcome({
      status: respuesta?.status ?? null,
      code: respuesta?.code ?? null,
      message: respuesta?.message || '',
    });

    if (decision.action === 'retry' || decision.action === 'auth') {
      await storage.guardar({ ...enCurso, estado: ESTADOS_GASTO_OFFLINE.PENDIENTE, ultimoError: decision.message });
      resumen.detenido = decision.action === 'auth' ? 'auth' : 'red';
      break;
    }
    if (decision.action === 'conflict') {
      await storage.guardar({ ...enCurso, estado: ESTADOS_GASTO_OFFLINE.CONFLICTO, ultimoError: decision.message });
      resumen.conflictos += 1;
      continue;
    }
    await storage.guardar({ ...enCurso, estado: ESTADOS_GASTO_OFFLINE.RECHAZADO, ultimoError: decision.message });
    resumen.rechazados += 1;
  }

  return resumen;
}
