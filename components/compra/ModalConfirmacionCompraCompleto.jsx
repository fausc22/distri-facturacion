import { useEffect, useMemo, useState } from 'react';
import toast from '@/components/shared/toast';
import { FormModal } from '@/components/shared/FormModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadingState } from '@/components/shared/StateViews';
import { useCuentasSimple } from '@/hooks/compra/useCuentasSimple';
import { formatearMoneda } from '@/utils/formatearMoneda';
import {
  calcularTotalesCarrito,
  fechaLocalISO,
  listarCambiosCatalogo,
  parseNumeroInput,
} from '@/utils/compraCalculo';

const claveCuenta = (userId) => `vertimar_compra_ultima_cuenta:${userId ?? 'anon'}`;

function leerUltimaCuenta(userId) {
  try {
    return localStorage.getItem(claveCuenta(userId)) || '';
  } catch {
    return '';
  }
}

function guardarUltimaCuenta(userId, cuentaId) {
  try {
    localStorage.setItem(claveCuenta(userId), String(cuentaId));
  } catch {
    /* sin storage: no pasa nada */
  }
}

/**
 * Confirmación de compra.
 * - Subtotal y total son de solo lectura: salen de los renglones (el servidor los vuelve a calcular).
 * - El IVA arranca con la alícuota de cada producto y se puede corregir para igualar la factura.
 * - Muestra qué cambia en el catálogo (costo y precio de venta) antes de confirmar.
 */
export function ModalConfirmacionCompraCompleto({
  mostrar,
  onClose,
  proveedor,
  productos,
  ivaManual,
  onIvaManualChange,
  onConfirmarCompra,
  userId,
  loading = false,
}) {
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState('');
  const [fecha, setFecha] = useState(fechaLocalISO());
  const [comprobante, setComprobante] = useState('');
  const [actualizarStock, setActualizarStock] = useState(true);
  const [observaciones, setObservaciones] = useState('');
  const [ivaTexto, setIvaTexto] = useState('');

  const { cuentas, cargarCuentas, loadingCuentas } = useCuentasSimple(mostrar);

  const totales = useMemo(() => calcularTotalesCarrito(productos, ivaManual), [productos, ivaManual]);
  const cambios = useMemo(() => listarCambiosCatalogo(productos), [productos]);

  useEffect(() => {
    if (mostrar) {
      setFecha(fechaLocalISO());
      setIvaTexto(ivaManual === null || ivaManual === undefined ? '' : String(ivaManual));
      cargarCuentas();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrar]);

  // Cuenta recordada por usuario: solo se preselecciona si sigue existiendo.
  useEffect(() => {
    if (!mostrar || cuentaSeleccionada || cuentas.length === 0) return;
    const recordada = leerUltimaCuenta(userId);
    if (recordada && cuentas.some((c) => String(c.id) === recordada)) {
      setCuentaSeleccionada(recordada);
    }
  }, [mostrar, cuentas, cuentaSeleccionada, userId]);

  const handleIvaChange = (texto) => {
    setIvaTexto(texto);
    if (texto.trim() === '') {
      onIvaManualChange(null);
      return;
    }
    const n = parseNumeroInput(texto);
    if (Number.isFinite(n) && n >= 0) onIvaManualChange(n);
  };

  const restablecerIva = () => {
    setIvaTexto('');
    onIvaManualChange(null);
  };

  const handleConfirmar = async () => {
    if (loading) return;
    if (!cuentaSeleccionada) {
      toast.error('Debe seleccionar una cuenta de origen para el egreso');
      return;
    }
    if (!fecha) {
      toast.error('Indique la fecha de la compra');
      return;
    }
    if (fecha > fechaLocalISO()) {
      toast.error('La fecha de la compra no puede ser futura');
      return;
    }
    if (totales.total <= 0) {
      toast.error('El total debe ser mayor a cero');
      return;
    }
    if (ivaTexto.trim() !== '' && !Number.isFinite(parseNumeroInput(ivaTexto))) {
      toast.error('El IVA ingresado no es un número válido');
      return;
    }

    const datosCompra = {
      proveedor_id: proveedor.id,
      proveedor_nombre: proveedor.nombre,
      proveedor_cuit: proveedor.cuit,
      subtotal: totales.subtotal,
      iva_total: totales.iva,
      total: totales.total,
      fecha,
      productos: productos.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        unidad_medida: p.unidad_medida,
        cantidad: Number(p.cantidad),
        precio_costo: Number(p.precio_costo),
        precio_venta: Number(p.precio_venta) > 0 ? Number(p.precio_venta) : undefined,
      })),
      cuentaId: cuentaSeleccionada,
      actualizarStock,
      comprobante_numero: comprobante.trim() || undefined,
      observaciones: observaciones.trim() || undefined,
    };

    const resultado = await onConfirmarCompra(datosCompra);
    if (resultado === true || resultado?.success) {
      guardarUltimaCuenta(userId, cuentaSeleccionada);
      onClose();
    }
  };

  if (!mostrar) return null;

  return (
    <FormModal
      open={mostrar}
      onOpenChange={(open) => !open && !loading && onClose()}
      title={`Confirmar compra - ${proveedor?.nombre}`}
      size="xl"
      submitLabel="Confirmar compra"
      cancelLabel="Volver a editar"
      loading={loading}
      disableSubmit={!cuentaSeleccionada || totales.total <= 0}
      onSubmit={handleConfirmar}
    >
      <div className="space-y-5">
        <div className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-3">
          <div>
            <span className="font-medium">Proveedor:</span> {proveedor?.nombre}
          </div>
          <div>
            <span className="font-medium">CUIT:</span> {proveedor?.cuit || 'No informado'}
          </div>
          <div>
            <span className="font-medium">Renglones:</span> {productos?.length || 0}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="cuenta-origen">Cuenta de origen (egreso) *</Label>
            {loadingCuentas ? (
              <LoadingState message="Cargando cuentas..." />
            ) : (
              <select
                id="cuenta-origen"
                value={cuentaSeleccionada}
                onChange={(e) => setCuentaSeleccionada(e.target.value)}
                className="mt-2 flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">Seleccionar cuenta...</option>
                {cuentas.map((cuenta) => (
                  <option key={cuenta.id} value={cuenta.id}>
                    {cuenta.nombre} - Saldo: {formatearMoneda(cuenta.saldo)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <Label htmlFor="fecha-compra">Fecha de la compra</Label>
            <Input
              id="fecha-compra"
              type="date"
              value={fecha}
              max={fechaLocalISO()}
              onChange={(e) => setFecha(e.target.value)}
              className="mt-2 h-11"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Sirve para el costo histórico en reportes. Una compra con fecha anterior no pisa el costo vigente.
            </p>
          </div>
          <div>
            <Label htmlFor="comprobante-compra">N° de factura / remito del proveedor</Label>
            <Input
              id="comprobante-compra"
              type="text"
              value={comprobante}
              onChange={(e) => setComprobante(e.target.value)}
              placeholder="Opcional"
              maxLength={50}
              className="mt-2 h-11"
            />
          </div>
          <div>
            <Label>Stock</Label>
            <div className="mt-2 flex flex-col gap-2 text-sm">
              <label className="flex items-center">
                <input
                  type="radio"
                  checked={actualizarStock}
                  onChange={() => setActualizarStock(true)}
                  className="mr-2"
                />
                Sumar la mercadería al stock
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  checked={!actualizarStock}
                  onChange={() => setActualizarStock(false)}
                  className="mr-2"
                />
                No modificar el stock
              </label>
            </div>
          </div>
        </div>

        {cambios.length > 0 && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
            <h3 className="mb-2 text-sm font-semibold">Cambios que esta compra hará en el catálogo</h3>
            <ul className="space-y-1 text-sm">
              {cambios.map((c) => (
                <li key={c.id} className="flex flex-col sm:flex-row sm:justify-between">
                  <span className="font-medium">{c.nombre}</span>
                  <span className="text-muted-foreground">
                    {c.cambiaCosto && (
                      <>
                        Costo {formatearMoneda(c.costoAnterior)} → <strong>{formatearMoneda(c.costoNuevo)}</strong>
                      </>
                    )}
                    {c.cambiaCosto && c.cambiaPrecio && ' · '}
                    {c.cambiaPrecio && (
                      <>
                        Venta {formatearMoneda(c.precioAnterior)} → <strong>{formatearMoneda(c.precioNuevo)}</strong>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <Label htmlFor="observaciones-compra">Observaciones</Label>
          <textarea
            id="observaciones-compra"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className="mt-2 flex min-h-[64px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="Opcional"
          />
        </div>

        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
          <h3 className="mb-2 font-semibold text-destructive">Resumen (egreso)</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Subtotal (suma de renglones, sin IVA)</span>
              <span>{formatearMoneda(totales.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="iva-compra" className="font-normal">
                IVA (según alícuota de cada producto: {formatearMoneda(totales.ivaSugerido)})
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="iva-compra"
                  type="text"
                  inputMode="decimal"
                  value={ivaTexto}
                  placeholder={String(totales.ivaSugerido)}
                  onChange={(e) => handleIvaChange(e.target.value)}
                  className="h-9 w-32 text-right"
                />
                {totales.ivaEsManual && (
                  <Button type="button" variant="ghost" size="sm" onClick={restablecerIva}>
                    Restablecer
                  </Button>
                )}
              </div>
            </div>
            {totales.ivaEsManual && (
              <p className="text-xs text-amber-700">
                Corregiste el IVA a mano para que coincida con la factura del proveedor.
              </p>
            )}
            <div className="flex justify-between border-t pt-2 text-lg font-bold">
              <span>Total a egresar</span>
              <span className="text-destructive">{formatearMoneda(totales.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </FormModal>
  );
}
