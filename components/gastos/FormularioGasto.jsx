import { useEffect, useState } from 'react';
import { useGasto } from '@/context/GastosContext';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import FormFieldError from '@/components/shared/FormFieldError';
import { LoadingState } from '@/components/shared/StateViews';
import { CATEGORIA_OTROS, FORMAS_PAGO_GASTO } from '@/utils/gastoHelpers';
import { formatearMoneda } from '@/utils/formatearMoneda';
import SelectorArchivosGasto from '@/components/gastos/SelectorArchivosGasto';

const selectClass =
  'mt-2 flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base';

/**
 * Formulario corto pensado para el teléfono: lo esencial a la vista
 * (categoría, monto, forma de pago y cuenta) y el resto bajo "Agregar detalles".
 */
export default function FormularioGasto({
  categorias,
  cuentas,
  loadingCuentas,
  mostrarSaldos = false,
  errores = {},
  permitirComprobante = true,
}) {
  const { formData, setField, handleInputChange } = useGasto();
  const [detallesAbiertos, setDetallesAbiertos] = useState(false);

  const exigeDetalle = formData.descripcion === CATEGORIA_OTROS;
  const tieneDetalles = !!(formData.observaciones || formData.archivo);

  // "Otros" exige contar qué fue: se abre solo. Si ya hay datos cargados, también.
  useEffect(() => {
    if (exigeDetalle || tieneDetalles || errores.observaciones) setDetallesAbiertos(true);
  }, [exigeDetalle, tieneDetalles, errores.observaciones]);

  // Con una sola cuenta no hay nada que elegir.
  useEffect(() => {
    if (!formData.cuentaId && cuentas.length === 1) setField('cuentaId', String(cuentas[0].id));
  }, [cuentas, formData.cuentaId, setField]);

  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor="descripcion">
          ¿En qué se gastó? <span className="text-destructive">*</span>
        </Label>
        <select
          id="descripcion"
          name="descripcion"
          value={formData.descripcion}
          onChange={handleInputChange}
          className={selectClass}
        >
          <option value="">Elija una categoría</option>
          {categorias.map((c) => (
            <option key={c.nombre} value={c.nombre}>
              {c.nombre}
            </option>
          ))}
        </select>
        <FormFieldError message={errores.descripcion} />
      </div>

      <div>
        <Label htmlFor="monto">
          Monto <span className="text-destructive">*</span>
        </Label>
        <div className="mt-2 flex">
          <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-4 text-lg">
            $
          </span>
          <Input
            id="monto"
            name="monto"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={formData.monto}
            onChange={handleInputChange}
            className="h-12 rounded-l-none text-xl font-semibold"
            placeholder="0,00"
          />
        </div>
        <FormFieldError message={errores.monto} />
      </div>

      <div>
        <Label>
          Forma de pago <span className="text-destructive">*</span>
        </Label>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {FORMAS_PAGO_GASTO.map((forma) => {
            const activa = formData.formaPago === forma;
            return (
              <button
                key={forma}
                type="button"
                aria-pressed={activa}
                onClick={() => setField('formaPago', forma)}
                className={`min-h-[44px] rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                  activa
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input bg-background hover:bg-accent'
                }`}
              >
                {forma}
              </button>
            );
          })}
        </div>
        <FormFieldError message={errores.formaPago} />
      </div>

      <div>
        <Label htmlFor="cuentaId">
          ¿De qué cuenta sale? <span className="text-destructive">*</span>
        </Label>
        {loadingCuentas ? (
          <LoadingState message="Cargando cuentas..." />
        ) : (
          <select
            id="cuentaId"
            name="cuentaId"
            value={formData.cuentaId}
            onChange={handleInputChange}
            className={selectClass}
          >
            <option value="">Elija la cuenta</option>
            {cuentas.map((cuenta) => (
              <option key={cuenta.id} value={String(cuenta.id)}>
                {cuenta.nombre}
                {mostrarSaldos && cuenta.saldo !== undefined ? ` - Saldo: ${formatearMoneda(cuenta.saldo)}` : ''}
              </option>
            ))}
          </select>
        )}
        {!loadingCuentas && cuentas.length === 0 && (
          <p className="mt-1 text-xs text-amber-700">
            No hay cuentas disponibles. Abra esta pantalla una vez con conexión para tenerlas también sin señal.
          </p>
        )}
        <FormFieldError message={errores.cuentaId} />
      </div>

      <div className="rounded-lg border bg-muted/20">
        <button
          type="button"
          onClick={() => setDetallesAbiertos((v) => !v)}
          aria-expanded={detallesAbiertos}
          className="flex min-h-[44px] w-full items-center justify-between px-4 py-2 text-left text-sm font-medium"
        >
          <span>
            Agregar detalles{exigeDetalle ? ' (obligatorio en "Otros")' : ' (opcional)'}
          </span>
          <span aria-hidden>{detallesAbiertos ? '▲' : '▼'}</span>
        </button>
        {detallesAbiertos && (
          <div className="space-y-4 border-t p-4">
            <div>
              <Label htmlFor="observaciones">
                Detalle{exigeDetalle && <span className="text-destructive"> *</span>}
              </Label>
              <textarea
                id="observaciones"
                name="observaciones"
                value={formData.observaciones}
                onChange={handleInputChange}
                rows={3}
                maxLength={1000}
                className="mt-2 flex w-full rounded-md border border-input bg-background px-3 py-2 text-base"
                placeholder={exigeDetalle ? 'Cuente en qué se gastó' : 'Ej: ruta 8, camión 3'}
              />
              <FormFieldError message={errores.observaciones} />
            </div>
            {permitirComprobante && <SelectorArchivosGasto />}
          </div>
        )}
      </div>
    </div>
  );
}
