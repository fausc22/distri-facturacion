import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { formatearMoneda } from '@/utils/formatearMoneda';
import { ESTADOS_GASTO_OFFLINE } from '@/utils/syncGastoHelpers';

const ETIQUETAS = {
  [ESTADOS_GASTO_OFFLINE.PENDIENTE]: { texto: 'Por enviar', clase: 'bg-amber-100 text-amber-800' },
  [ESTADOS_GASTO_OFFLINE.ENVIANDO]: { texto: 'Enviando...', clase: 'bg-blue-100 text-blue-800' },
  [ESTADOS_GASTO_OFFLINE.COMPROBANTE_PENDIENTE]: { texto: 'Falta subir el comprobante', clase: 'bg-blue-100 text-blue-800' },
  [ESTADOS_GASTO_OFFLINE.RECHAZADO]: { texto: 'No aceptado', clase: 'bg-red-100 text-red-800' },
  [ESTADOS_GASTO_OFFLINE.CONFLICTO]: { texto: 'Revisar', clase: 'bg-red-100 text-red-800' },
};

const formatearFecha = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
};

/**
 * Gastos guardados en el teléfono que todavía no llegaron al servidor.
 * Recibe la instancia de useGastosOffline para no duplicar la cola en pantalla. Se oculta si no hay nada.
 */
export default function GastosPendientesPanel({ offline, className = '' }) {
  const { items, conteo, sincronizando, sincronizar, descartar, reintentar, modoOffline } = offline;
  const [aDescartar, setADescartar] = useState(null);

  if (items.length === 0) return null;

  return (
    <div className={`rounded-lg border border-amber-300 bg-amber-50 p-4 ${className}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-amber-900">
            📱 {conteo.total} gasto{conteo.total === 1 ? '' : 's'} guardado{conteo.total === 1 ? '' : 's'} en este teléfono
          </h3>
          <p className="text-xs text-amber-800">
            {modoOffline
              ? 'Se enviarán cuando vuelva la conexión y reconecte la app.'
              : 'Se envían solos; también podés enviarlos ahora.'}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => sincronizar({ silent: false })}
          disabled={sincronizando || modoOffline || conteo.porEnviar + conteo.comprobantes === 0}
          className="min-h-[44px]"
        >
          {sincronizando ? 'Enviando...' : 'Enviar ahora'}
        </Button>
      </div>

      <ul className="mt-3 space-y-2">
        {items.map((item) => {
          const etiqueta = ETIQUETAS[item.estado] || ETIQUETAS[ESTADOS_GASTO_OFFLINE.PENDIENTE];
          const conProblema =
            item.estado === ESTADOS_GASTO_OFFLINE.RECHAZADO || item.estado === ESTADOS_GASTO_OFFLINE.CONFLICTO;
          return (
            <li key={item.tempId} className="rounded-md border bg-background p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {item.resumen?.descripcion || item.payload?.descripcion} ·{' '}
                    {formatearMoneda(item.resumen?.monto ?? item.payload?.monto)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatearFecha(item.fechaCaptura)}
                    {item.resumen?.cuentaNombre ? ` · ${item.resumen.cuentaNombre}` : ''}
                    {item.comprobante ? ' · con comprobante' : ''}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${etiqueta.clase}`}>
                  {etiqueta.texto}
                </span>
              </div>
              {item.ultimoError && <p className="mt-1 text-xs text-red-700">{item.ultimoError}</p>}
              {(conProblema || item.estado === ESTADOS_GASTO_OFFLINE.PENDIENTE) && (
                <div className="mt-2 flex gap-2">
                  {conProblema && (
                    <Button type="button" size="sm" variant="outline" onClick={() => reintentar(item.tempId)}>
                      Reintentar
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="outline" onClick={() => setADescartar(item)}>
                    Descartar
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <ConfirmModal
        open={!!aDescartar}
        onOpenChange={(open) => !open && setADescartar(null)}
        title="¿Descartar este gasto?"
        description="No se enviará al servidor y no se podrá recuperar."
        confirmLabel="Sí, descartar"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={async () => {
          if (aDescartar) await descartar(aDescartar.tempId);
          setADescartar(null);
        }}
      />
    </div>
  );
}
