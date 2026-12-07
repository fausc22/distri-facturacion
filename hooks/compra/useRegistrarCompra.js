import { useRef } from 'react';
import toast from '@/components/shared/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useComprasUIStore } from '@/stores/comprasUIStore';
import { useRegistrarCompraMutation } from '@/hooks/queries/finanzasQueries';
import { useInvalidateFinanzas } from '@/hooks/queries/useInvalidateQueries';
import { obtenerOperacionId, liberarOperacionId } from '@/utils/operacionId';

const INTENCION_COMPRA = 'compra_proveedor';

/**
 * Registro de compra con la misma política de idempotencia que facturación:
 * - un UUID por intención (sobrevive a reintentos/recargas; se libera solo con respuesta definitiva),
 * - bloqueo de doble envío,
 * - tras un commit se refrescan productos, stock, compras y fondos.
 */
export function useRegistrarCompra() {
  const setLoading = useComprasUIStore((s) => s.setLoading);
  const mutation = useRegistrarCompraMutation();
  const { invalidateCompras, invalidateFondos } = useInvalidateFinanzas();
  const queryClient = useQueryClient();
  const enCursoRef = useRef(false);

  const refrescarCaches = () => {
    invalidateCompras();
    invalidateFondos();
    // El costo/precio del catálogo cambian siempre; el stock solo si se sumó.
    queryClient.invalidateQueries({ queryKey: ['productos'] });
    queryClient.invalidateQueries({ queryKey: ['reportes'] });
  };

  const registrarCompra = async (datosCompraCompletos) => {
    if (enCursoRef.current) {
      toast.info('Procesando la compra, espere un momento...');
      return { success: false, message: 'Compra en proceso' };
    }

    const { proveedor_id, productos, cuentaId } = datosCompraCompletos;

    if (!proveedor_id || !productos?.length) {
      toast.error('Debe seleccionar un proveedor y agregar al menos un producto.');
      return { success: false };
    }
    if (!cuentaId) {
      toast.error('Debe seleccionar una cuenta de origen para el egreso.');
      return { success: false };
    }

    const operacionId = obtenerOperacionId(INTENCION_COMPRA);
    const payload = {
      ...datosCompraCompletos,
      total: Number(datosCompraCompletos.total).toFixed(2),
      subtotal: Number(datosCompraCompletos.subtotal).toFixed(2),
      iva_total: Number(datosCompraCompletos.iva_total).toFixed(2),
      operacion_id: operacionId,
    };

    enCursoRef.current = true;
    setLoading({ operacion: true });
    try {
      const body = await mutation.mutateAsync(payload);
      liberarOperacionId(INTENCION_COMPRA);
      refrescarCaches();
      if (body.existing) {
        toast.info('Esta compra ya estaba registrada. No se duplicó.');
      }
      return { success: true, existing: !!body.existing, data: body.data, message: body.message };
    } catch (error) {
      const status = error.response?.status;
      const code = error.response?.data?.code || error.response?.data?.error;
      const serverMsg = error.response?.data?.message;

      if (status === 409 && code === 'OPERACION_CONFLICTO') {
        // La misma intención ya se guardó con otro contenido: revisar el historial antes de repetir.
        liberarOperacionId(INTENCION_COMPRA);
        refrescarCaches();
        const mensaje =
          'Esta compra ya se había registrado con otros datos. Revise el historial de compras antes de cargarla otra vez.';
        toast.error(mensaje, { duration: 8000 });
        return { success: false, message: mensaje, code };
      }

      if (status && status < 500) {
        // Rechazo definitivo (validación, permisos): no se guardó nada, se conserva el UUID para el reintento.
        const mensaje = serverMsg || error.message || 'No se pudo registrar la compra';
        toast.error(mensaje, { duration: 6000 });
        return { success: false, message: mensaje, code };
      }

      // Sin respuesta o error de servidor: puede haberse guardado. Se conserva el UUID:
      // reintentar devuelve la misma compra en vez de duplicarla.
      const mensaje =
        'No se pudo confirmar si la compra se guardó. Reintente: si ya estaba registrada no se duplicará.';
      toast.error(serverMsg ? `${serverMsg}. ${mensaje}` : mensaje, { duration: 8000 });
      return { success: false, message: mensaje, code, incierto: true };
    } finally {
      enCursoRef.current = false;
      setLoading({ operacion: false });
    }
  };

  return {
    registrarCompra,
    loading: mutation.isPending,
  };
}
