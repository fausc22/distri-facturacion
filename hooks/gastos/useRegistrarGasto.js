import { useRef } from 'react';
import toast from '@/components/shared/toast';
import { axiosAuth } from '@/utils/apiClient';
import { useGastosUIStore } from '@/stores/gastosUIStore';
import { useRegistrarGastoMutation } from '@/hooks/queries/finanzasQueries';
import { useInvalidateFinanzas } from '@/hooks/queries/useInvalidateQueries';
import { obtenerOperacionId, liberarOperacionId } from '@/utils/operacionId';
import {
  construirPayloadGasto,
  decideGastoErrorOutcome,
  decideGastoSyncOutcome,
  parseMontoGasto,
  validarComprobante,
  validarGastoLocal,
} from '@/utils/gastoHelpers';

const INTENCION_GASTO = 'gasto_registrar';

/** Sube el comprobante de un gasto ya creado. Nunca lanza: devuelve true/false. */
export async function subirComprobanteGasto(gastoId, archivo) {
  const validacion = validarComprobante(archivo);
  if (!validacion.valido) return false;
  try {
    const formData = new FormData();
    formData.append('comprobante', archivo);
    const response = await axiosAuth.post(`/comprobantes/subir/gasto/${gastoId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    });
    return response.data?.success === true;
  } catch {
    return false;
  }
}

/**
 * Envío online de un gasto. Misma política que facturación: un UUID por intención, se conserva
 * ante errores de red (reintentar no duplica) y se libera con respuesta definitiva.
 * El gasto se guarda sin la fecha: el servidor usa la hora de recepción (es "ahora").
 */
export const useRegistrarGasto = () => {
  const setLoading = useGastosUIStore((s) => s.setLoading);
  const mutation = useRegistrarGastoMutation();
  const { invalidateCompras, invalidateFondos } = useInvalidateFinanzas();
  const enCursoRef = useRef(false);

  /**
   * @param {{ suprimirErrorReintentable?: boolean }} opciones  Si es true no avisa los errores de red:
   *   quien llama (la PWA) los resuelve guardando el gasto en el teléfono con el mismo operacion_id.
   */
  const registrarGasto = async (formData, archivo = null, opciones = {}) => {
    if (enCursoRef.current) {
      toast.info('Registrando el gasto, espere un momento...');
      return { success: false, message: 'Gasto en proceso' };
    }
    if (!formData || typeof formData !== 'object') {
      toast.error('Datos del formulario inválidos');
      return { success: false };
    }
    const { valido, errores } = validarGastoLocal(formData);
    if (!valido) {
      const mensaje = Object.values(errores)[0];
      toast.error(mensaje);
      return { success: false, message: mensaje, errores };
    }

    const operacionId = obtenerOperacionId(INTENCION_GASTO);
    const payload = construirPayloadGasto(formData, { operacionId });

    enCursoRef.current = true;
    setLoading({ operacion: true });
    try {
      const body = await mutation.mutateAsync(payload);
      const resultado = decideGastoSyncOutcome(body);
      if (resultado.action === 'keep_ambiguous' || resultado.action === 'keep_error') {
        // Respuesta sin id: puede haberse guardado. Se conserva el UUID: reintentar no duplica.
        if (!opciones.suprimirErrorReintentable) {
          toast.error('No se pudo confirmar el gasto. Reintente: si ya estaba registrado no se duplicará.');
        }
        return { success: false, incierto: true, message: resultado.message };
      }

      liberarOperacionId(INTENCION_GASTO);
      invalidateCompras();
      invalidateFondos();

      const existing = resultado.action === 'remove_duplicate';
      let comprobante = null;
      if (archivo && !existing) {
        comprobante = (await subirComprobanteGasto(resultado.serverGastoId, archivo)) ? 'subido' : 'error';
      }

      if (existing) {
        toast.info('Este gasto ya estaba registrado. No se duplicó.');
      } else if (comprobante === 'error') {
        toast.warning('Gasto registrado, pero el comprobante no se pudo subir. Súbalo desde el historial.');
      } else {
        toast.success('Gasto registrado');
      }
      return { success: true, existing, id: resultado.serverGastoId, comprobante };
    } catch (error) {
      const status = error.response?.status ?? null;
      const code = error.response?.data?.code || error.response?.data?.error || null;
      const serverMsg = error.response?.data?.message || error.message;
      const decision = decideGastoErrorOutcome({ status, code, message: serverMsg });

      if (decision.action === 'conflict') {
        liberarOperacionId(INTENCION_GASTO);
        toast.error(decision.message, { duration: 8000 });
      } else if (decision.action === 'retry') {
        if (!opciones.suprimirErrorReintentable) {
          toast.error(
            'No se pudo confirmar el gasto (sin conexión o servidor ocupado). Reintente: no se duplicará.',
            { duration: 7000 }
          );
        }
      } else if (decision.action !== 'auth') {
        // 401: apiClient ya avisó de la sesión vencida.
        toast.error(decision.message, { duration: 6000 });
      }
      return { success: false, message: decision.message, code, status, incierto: decision.action === 'retry' };
    } finally {
      enCursoRef.current = false;
      setLoading({ operacion: false });
    }
  };

  return {
    registrarGasto,
    loading: mutation.isPending,
    obtenerMontoNumerico: parseMontoGasto,
  };
};
