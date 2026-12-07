import { useCallback, useEffect, useRef, useState } from 'react';
import toast from '@/components/shared/toast';
import { axiosAuth } from '@/utils/apiClient';
import { useConnectionContext } from '@/context/ConnectionContext';
import { useInvalidateFinanzas } from '@/hooks/queries/useInvalidateQueries';
import { subirComprobanteGasto } from '@/hooks/gastos/useRegistrarGasto';
import {
  GASTOS_CHANGED_EVENT,
  gastosOfflineDB,
  indexedDBDisponible,
} from '@/utils/gastosOfflineDB';
import { construirPayloadGasto, ordenarColaGastos } from '@/utils/gastoHelpers';
import {
  ESTADOS_GASTO_OFFLINE,
  contarGastosOffline,
  crearItemGastoOffline,
  sincronizarColaGastos,
} from '@/utils/syncGastoHelpers';

const LOCK_NAME = 'vertimar_gastos_sync';

async function enviarGastoAlServidor(payload) {
  try {
    const response = await axiosAuth.post('/compras/nuevo-gasto', payload, { timeout: 30000 });
    return { ok: true, body: response.data };
  } catch (error) {
    return {
      ok: false,
      status: error.response?.status ?? null,
      code: error.response?.data?.code || error.response?.data?.error || null,
      message: error.response?.data?.message || error.message,
    };
  }
}

const nuevoTempId = () => `gasto_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

/**
 * Cola de gastos del teléfono (IndexedDB) y su sincronización.
 * La cola es por usuario: otro empleado en el mismo teléfono no ve ni envía gastos ajenos.
 */
export function useGastosOffline(userId) {
  const { modoOffline, isPWA } = useConnectionContext();
  const { invalidateCompras, invalidateFondos } = useInvalidateFinanzas();
  const [items, setItems] = useState([]);
  const [sincronizando, setSincronizando] = useState(false);
  const enCursoRef = useRef(false);
  const autoSyncHechoRef = useRef(false);

  const refrescar = useCallback(async () => {
    if (!userId || !indexedDBDisponible()) {
      setItems([]);
      return;
    }
    try {
      setItems(ordenarColaGastos(await gastosOfflineDB.listar(userId)));
    } catch (error) {
      console.warn('No se pudo leer la cola de gastos:', error?.message);
    }
  }, [userId]);

  useEffect(() => {
    refrescar();
    if (typeof window === 'undefined') return undefined;
    window.addEventListener(GASTOS_CHANGED_EVENT, refrescar);
    return () => window.removeEventListener(GASTOS_CHANGED_EVENT, refrescar);
  }, [refrescar]);

  /** Guarda un gasto en el teléfono. Devuelve { success, tempId }. */
  const encolar = useCallback(
    async ({ formData, archivo = null, cuentaNombre = '', operacionId, fechaCaptura = new Date().toISOString() }) => {
      if (!userId) return { success: false, message: 'No hay usuario activo' };
      try {
        const payload = construirPayloadGasto(formData, { operacionId, fecha: fechaCaptura });
        const item = crearItemGastoOffline({
          tempId: nuevoTempId(),
          userId,
          payload,
          fechaCaptura,
          resumen: {
            descripcion: payload.descripcion,
            monto: payload.monto,
            formaPago: payload.forma_pago,
            cuentaNombre,
          },
          comprobante: archivo
            ? { nombre: archivo.name, tipo: archivo.type, size: archivo.size, archivo }
            : null,
        });
        await gastosOfflineDB.pedirPersistencia();
        await gastosOfflineDB.guardar(item);
        await refrescar();
        return { success: true, tempId: item.tempId };
      } catch (error) {
        console.error('No se pudo guardar el gasto en el teléfono:', error);
        toast.error('No se pudo guardar el gasto en el teléfono. Revise el espacio disponible.');
        return { success: false, message: error?.message };
      }
    },
    [userId, refrescar]
  );

  const sincronizar = useCallback(
    async ({ silent = false } = {}) => {
      if (!userId || !indexedDBDisponible() || enCursoRef.current) return null;
      enCursoRef.current = true;
      setSincronizando(true);

      const ejecutar = () =>
        sincronizarColaGastos({
          userId,
          storage: gastosOfflineDB,
          enviarGasto: enviarGastoAlServidor,
          subirComprobante: (gastoId, comprobante) => subirComprobanteGasto(gastoId, comprobante.archivo),
        });

      try {
        let resumen;
        if (typeof navigator !== 'undefined' && navigator.locks?.request) {
          // Una sola pestaña/instancia envía a la vez: evita doble envío entre pestañas.
          resumen = await navigator.locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) =>
            lock ? ejecutar() : null
          );
        } else {
          resumen = await ejecutar();
        }
        if (!resumen) return null;

        const enviados = resumen.enviados + resumen.duplicados;
        if (enviados > 0 || resumen.comprobantesSubidos > 0) {
          invalidateCompras();
          invalidateFondos();
        }
        if (enviados > 0) {
          toast.success(`${enviados} gasto${enviados === 1 ? '' : 's'} enviado${enviados === 1 ? '' : 's'} al servidor`);
        }
        if (resumen.rechazados > 0 || resumen.conflictos > 0) {
          toast.error('Hay gastos que el servidor no aceptó. Revíselos en la lista de pendientes.', { duration: 6000 });
        }
        if (!silent && resumen.detenido === 'red') {
          toast.error('Sin conexión con el servidor: los gastos siguen guardados en el teléfono.');
        }
        if (!silent && resumen.detenido === 'auth') {
          toast.error('La sesión venció. Inicie sesión para terminar de enviar los gastos.');
        }
        return resumen;
      } finally {
        enCursoRef.current = false;
        setSincronizando(false);
        await refrescar();
      }
    },
    [userId, refrescar, invalidateCompras, invalidateFondos]
  );

  // Al abrir la app con conexión, se vacía la cola sola (una vez por carga).
  useEffect(() => {
    if (autoSyncHechoRef.current) return;
    if (!isPWA || modoOffline || !userId || items.length === 0) return;
    const hayPorEnviar = items.some(
      (i) => i.estado !== ESTADOS_GASTO_OFFLINE.RECHAZADO && i.estado !== ESTADOS_GASTO_OFFLINE.CONFLICTO
    );
    if (!hayPorEnviar) return;
    autoSyncHechoRef.current = true;
    sincronizar({ silent: true });
  }, [isPWA, modoOffline, userId, items, sincronizar]);

  const descartar = useCallback(
    async (tempId) => {
      await gastosOfflineDB.eliminar(tempId);
      await refrescar();
    },
    [refrescar]
  );

  /** Vuelve a poner en cola un gasto rechazado/en conflicto (p. ej. si ya se corrigió la causa). */
  const reintentar = useCallback(
    async (tempId) => {
      const item = await gastosOfflineDB.obtener(tempId);
      if (!item) return;
      await gastosOfflineDB.guardar({ ...item, estado: ESTADOS_GASTO_OFFLINE.PENDIENTE, ultimoError: null });
      await refrescar();
    },
    [refrescar]
  );

  return {
    items,
    conteo: contarGastosOffline(items),
    sincronizando,
    encolar,
    sincronizar,
    descartar,
    reintentar,
    disponible: indexedDBDisponible(),
    modoOffline,
    isPWA,
  };
}
