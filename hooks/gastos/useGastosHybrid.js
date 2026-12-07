import { useRef, useState } from 'react';
import toast from '@/components/shared/toast';
import { isBackendReachable } from '@/utils/connectivity';
import { liberarOperacionId, obtenerOperacionId } from '@/utils/operacionId';
import { validarGastoLocal } from '@/utils/gastoHelpers';
import { useRegistrarGasto } from '@/hooks/gastos/useRegistrarGasto';
import { useGastosOffline } from '@/hooks/gastos/useGastosOffline';

// Misma intención que usa useRegistrarGasto: el UUID de un intento online se hereda a la cola.
const INTENCION_GASTO = 'gasto_registrar';

/**
 * Registro de gastos offline-first (mismo criterio que usePedidosHybrid):
 *  - Web (no PWA): envío directo, como siempre.
 *  - PWA en modo offline o sin respuesta del servidor: se guarda en el teléfono.
 *  - PWA online: se envía; si no se puede confirmar (red/5xx) pasa a la cola CON EL MISMO operacion_id,
 *    así, si el envío original sí había llegado, el servidor responde "existing" y no se duplica.
 */
export function useGastosHybrid(userId) {
  const online = useRegistrarGasto();
  const offline = useGastosOffline(userId);
  const enCursoRef = useRef(false);
  const [procesando, setProcesando] = useState(false);

  const guardarEnTelefono = async (formData, archivo, cuentaNombre, fechaCaptura) => {
    const operacionId = obtenerOperacionId(INTENCION_GASTO);
    const resultado = await offline.encolar({ formData, archivo, cuentaNombre, operacionId, fechaCaptura });
    if (!resultado.success) return { success: false, offline: true, message: resultado.message };
    liberarOperacionId(INTENCION_GASTO); // desde ahora el UUID vive en la cola
    toast.success('Gasto guardado en el teléfono. Se enviará cuando haya conexión.', { duration: 4000, icon: '📱' });
    return { success: true, offline: true, tempId: resultado.tempId };
  };

  const registrar = async (formData, archivo = null, { cuentaNombre = '' } = {}) => {
    if (enCursoRef.current) return { success: false, message: 'Gasto en proceso' };

    const { valido, errores } = validarGastoLocal(formData);
    if (!valido) {
      const mensaje = Object.values(errores)[0];
      toast.error(mensaje);
      return { success: false, message: mensaje, errores };
    }

    const fechaCaptura = new Date().toISOString();
    enCursoRef.current = true;
    setProcesando(true);
    try {
      if (!offline.isPWA) return await online.registrarGasto(formData, archivo);

      if (offline.modoOffline) return await guardarEnTelefono(formData, archivo, cuentaNombre, fechaCaptura);

      if (!(await isBackendReachable(5000))) {
        return await guardarEnTelefono(formData, archivo, cuentaNombre, fechaCaptura);
      }

      const resultado = await online.registrarGasto(formData, archivo, { suprimirErrorReintentable: true });
      if (resultado.success) {
        // Aprovecha la conexión para vaciar lo que haya quedado en la cola.
        offline.sincronizar({ silent: true });
        return resultado;
      }
      if (resultado.incierto) {
        return await guardarEnTelefono(formData, archivo, cuentaNombre, fechaCaptura);
      }
      return resultado;
    } finally {
      enCursoRef.current = false;
      setProcesando(false);
    }
  };

  return {
    registrar,
    loading: procesando || online.loading,
    offline,
  };
}
