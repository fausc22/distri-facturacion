import { FormModal } from '@/components/shared/FormModal';

/** Confirmación compacta: una mirada y listo. No repite el formulario. */
export function ModalConfirmacionGasto({
  mostrar,
  resumen,
  onConfirmar,
  onCancelar,
  loading,
  modoOffline = false,
}) {
  if (!mostrar) return null;

  return (
    <FormModal
      open={mostrar}
      onOpenChange={(open) => !open && !loading && onCancelar()}
      title={modoOffline ? 'Guardar gasto en el teléfono' : 'Confirmar gasto'}
      submitLabel={modoOffline ? 'Guardar' : 'Registrar'}
      cancelLabel="Volver"
      loading={loading}
      onSubmit={onConfirmar}
    >
      <div className="space-y-3">
        <div className="rounded-lg border bg-muted/30 p-4 text-center">
          <p className="text-3xl font-bold">{resumen.montoFormateado}</p>
          <p className="mt-1 text-sm text-muted-foreground">{resumen.descripcion}</p>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Forma de pago</dt>
            <dd>{resumen.formaPago}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Sale de</dt>
            <dd>{resumen.cuentaNombre || '-'}</dd>
          </div>
          {resumen.observaciones && (
            <div className="border-t pt-2">
              <dt className="text-muted-foreground">Detalle</dt>
              <dd className="mt-1 rounded border bg-background p-2 text-xs">{resumen.observaciones}</dd>
            </div>
          )}
          {resumen.tieneComprobante && (
            <div className="flex justify-between gap-4 text-emerald-700">
              <dt>Comprobante</dt>
              <dd className="truncate">{resumen.nombreComprobante}</dd>
            </div>
          )}
        </dl>
        {modoOffline && (
          <p className="rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
            Sin conexión: el gasto queda guardado en este teléfono con la fecha y hora de ahora y se envía solo
            cuando vuelva la señal.
          </p>
        )}
      </div>
    </FormModal>
  );
}
