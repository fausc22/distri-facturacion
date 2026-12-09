import { useCallback, useEffect, useState } from 'react';
import { axiosAuth } from '../../utils/apiClient';
import { toast } from 'react-hot-toast';

/**
 * Bottom sheet: enviar factura por WhatsApp o mail.
 * Props:
 *  - abierto, onCerrar
 *  - ventaId (directo) O pedidoId (resuelve factura)
 *  - onEnviado (opcional)
 */
export default function EnviarComprobanteSheet({
  abierto,
  onCerrar,
  ventaId: ventaIdProp,
  pedidoId,
  onEnviado
}) {
  const [loading, setLoading] = useState(false);
  const [enviando, setEnviando] = useState(null); // 'whatsapp' | 'email'
  const [preview, setPreview] = useState(null);
  const [ventaId, setVentaId] = useState(ventaIdProp || null);
  const [editandoContacto, setEditandoContacto] = useState(false);
  const [telDraft, setTelDraft] = useState('');
  const [mailDraft, setMailDraft] = useState('');
  const [guardandoContacto, setGuardandoContacto] = useState(false);
  const [confirmar, setConfirmar] = useState(null); // canal a confirmar

  const cargarPreview = useCallback(async () => {
    if (!abierto) return;
    setLoading(true);
    setPreview(null);
    setConfirmar(null);
    try {
      let res;
      if (pedidoId && !ventaIdProp) {
        res = await axiosAuth.get(`/envio-comprobante/preview-pedido/${pedidoId}`);
        if (res.data?.ventaId) setVentaId(res.data.ventaId);
      } else {
        const id = ventaIdProp || ventaId;
        res = await axiosAuth.get(`/envio-comprobante/preview/${id}`);
        setVentaId(id);
      }
      if (res.data?.success) {
        setPreview(res.data);
        setTelDraft(res.data.cliente?.telefonoLocal || res.data.cliente?.telefono || '');
        setMailDraft(res.data.cliente?.email || '');
      } else {
        toast.error(res.data?.message || 'No se pudo cargar el envío');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al preparar el envío');
    } finally {
      setLoading(false);
    }
  }, [abierto, pedidoId, ventaIdProp, ventaId]);

  useEffect(() => {
    if (abierto) cargarPreview();
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!abierto) return null;

  const cliente = preview?.cliente;
  const waOk = Boolean(cliente?.telefonoE164);
  const mailOk = Boolean(cliente?.emailOk);
  const waEmpresaOk = Boolean(preview?.whatsappEmpresa?.connected);
  const puedeRegla = Boolean(preview?.puedeEnviar);
  const sinClienteId = Boolean(preview?.sinClienteId);

  const abrirEdicionContacto = () => {
    if (sinClienteId) {
      toast.error('Esta venta no tiene cliente vinculado; no se puede completar el contacto desde acá');
      return;
    }
    setEditandoContacto(true);
  };

  const guardarContacto = async () => {
    if (!cliente?.id) return;
    setGuardandoContacto(true);
    try {
      const res = await axiosAuth.patch(`/personas/cliente/${cliente.id}/contacto`, {
        telefono: telDraft,
        email: mailDraft
      });
      if (res.data?.success) {
        toast.success('Contacto guardado');
        setEditandoContacto(false);
        await cargarPreview();
      } else {
        toast.error(res.data?.message || 'No se pudo guardar');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al guardar contacto');
    } finally {
      setGuardandoContacto(false);
    }
  };

  const pedirConfirmacion = (canal) => {
    if (!puedeRegla) {
      toast.error(preview?.motivoBloqueo || 'No se puede enviar todavía');
      return;
    }
    if (canal === 'whatsapp') {
      if (!waOk) {
        abrirEdicionContacto();
        return;
      }
      if (!waEmpresaOk) {
        toast.error('WhatsApp de la empresa desconectado');
        return;
      }
    }
    if (canal === 'email' && !mailOk) {
      abrirEdicionContacto();
      return;
    }
    setConfirmar(canal);
  };

  const ejecutarEnvio = async () => {
    const canal = confirmar;
    if (!canal || !ventaId) return;
    setEnviando(canal);
    try {
      const res = await axiosAuth.post('/envio-comprobante/enviar', {
        ventaId,
        canal
      });
      if (res.data?.success) {
        toast.success(res.data.message || 'Enviado');
        setConfirmar(null);
        onEnviado?.(res.data);
        onCerrar?.();
      } else {
        toast.error(res.data?.message || 'No se pudo enviar');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al enviar');
    } finally {
      setEnviando(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Cerrar"
        onClick={onCerrar}
      />
      <div
        className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl p-4 pb-[max(16px,env(safe-area-inset-bottom))] max-h-[90vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Enviar factura"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-gray-900">Enviar factura</h3>
          <button
            type="button"
            onClick={onCerrar}
            className="text-gray-500 hover:text-gray-800 text-xl px-2"
          >
            ✕
          </button>
        </div>

        {loading && (
          <p className="text-sm text-gray-500 py-6 text-center">Preparando…</p>
        )}

        {!loading && !preview && (
          <p className="text-sm text-gray-500 py-6 text-center">No se pudo preparar el envío.</p>
        )}

        {!loading && preview && (
          <>
            <p className="text-sm text-gray-600 mb-3">
              {preview.venta?.cliente_nombre}
              {preview.venta?.tipo_f ? ` · Factura ${preview.venta.tipo_f}` : ''}
              {preview.venta?.total != null
                ? ` · $${Number(preview.venta.total).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`
                : ''}
            </p>

            {!puedeRegla && (
              <div className="mb-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm px-3 py-2">
                {preview.motivoBloqueo || 'No se puede enviar'}
              </div>
            )}

            {sinClienteId && (
              <div className="mb-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">
                Esta venta no tiene cliente vinculado; no se puede completar el contacto desde acá.
              </div>
            )}

            {/* Filas WhatsApp / Mail */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={!puedeRegla || enviando}
                onClick={() => pedirConfirmacion('whatsapp')}
                className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-3 text-left transition-colors ${
                  puedeRegla && waOk && waEmpresaOk
                    ? 'border-green-300 bg-green-50 hover:bg-green-100'
                    : 'border-gray-200 bg-gray-50'
                } disabled:opacity-60`}
              >
                <div>
                  <div className="font-semibold text-gray-900 flex items-center gap-2">
                    <span>WhatsApp</span>
                  </div>
                  <div className="text-sm text-gray-600">
                    {!waEmpresaOk
                      ? 'WhatsApp de la empresa desconectado'
                      : waOk
                        ? `Enviar a ${cliente.telefonoLocal || cliente.telefono}`
                        : 'Sin celular'}
                  </div>
                </div>
                <span className="text-green-700 text-sm font-medium">
                  {waOk && waEmpresaOk ? 'Enviar' : waOk ? '—' : 'Cargar'}
                </span>
              </button>

              <button
                type="button"
                disabled={!puedeRegla || enviando}
                onClick={() => pedirConfirmacion('email')}
                className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-3 text-left transition-colors ${
                  puedeRegla && mailOk
                    ? 'border-blue-300 bg-blue-50 hover:bg-blue-100'
                    : 'border-gray-200 bg-gray-50'
                } disabled:opacity-60`}
              >
                <div>
                  <div className="font-semibold text-gray-900">Mail</div>
                  <div className="text-sm text-gray-600 truncate max-w-[220px]">
                    {mailOk ? `Enviar a ${cliente.emailNorm || cliente.email}` : 'Sin mail'}
                  </div>
                </div>
                <span className="text-blue-700 text-sm font-medium">
                  {mailOk ? 'Enviar' : 'Cargar'}
                </span>
              </button>
            </div>

            {/* Edición de contacto */}
            {editandoContacto && (
              <div className="mt-4 rounded-xl border border-gray-200 p-3 space-y-3 bg-white">
                <h4 className="font-semibold text-gray-800 text-sm">Teléfono y mail del cliente</h4>
                <label className="block text-sm">
                  <span className="text-gray-600">Celular (ej. 2302651250)</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={telDraft}
                    onChange={(e) => setTelDraft(e.target.value)}
                    placeholder="2302651250"
                    className="mt-1 w-full border rounded-lg px-3 py-2 text-base"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-gray-600">Email</span>
                  <input
                    type="email"
                    value={mailDraft}
                    onChange={(e) => setMailDraft(e.target.value)}
                    placeholder="cliente@mail.com"
                    className="mt-1 w-full border rounded-lg px-3 py-2 text-base"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditandoContacto(false)}
                    className="flex-1 h-10 rounded-lg bg-gray-200 text-gray-800 font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={guardandoContacto}
                    onClick={guardarContacto}
                    className="flex-1 h-10 rounded-lg bg-indigo-600 text-white font-medium disabled:opacity-60"
                  >
                    {guardandoContacto ? 'Guardando…' : 'Guardar'}
                  </button>
                </div>
              </div>
            )}

            {/* Confirmación */}
            {confirmar && (
              <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-3 space-y-3">
                <p className="text-sm text-indigo-900">
                  {confirmar === 'whatsapp'
                    ? `¿Enviar PDF por WhatsApp a ${cliente?.telefonoE164}?`
                    : `¿Enviar PDF por mail a ${cliente?.emailNorm || cliente?.email}?`}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmar(null)}
                    disabled={Boolean(enviando)}
                    className="flex-1 h-10 rounded-lg bg-white border border-gray-300 text-gray-800 font-medium"
                  >
                    Volver
                  </button>
                  <button
                    type="button"
                    onClick={ejecutarEnvio}
                    disabled={Boolean(enviando)}
                    className="flex-1 h-10 rounded-lg bg-indigo-600 text-white font-medium disabled:opacity-60"
                  >
                    {enviando ? 'Enviando…' : 'Confirmar'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
