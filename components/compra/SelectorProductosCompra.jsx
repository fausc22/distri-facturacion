import { useEffect, useState } from 'react';
import { MdSearch } from 'react-icons/md';
import toast from '@/components/shared/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCompra } from '@/context/ComprasContext';
import { useProductoSearchCompra } from '@/hooks/compra/useBusquedaProductosCompra';
import { fetchUltimosCostos } from '@/hooks/compra/useUltimosCostos';
import { formatearCantidad } from '@/utils/formatearCantidad';
import { formatearMoneda } from '@/utils/formatearMoneda';
import {
  calcularMargenPorcentaje,
  calcularSubtotalLinea,
  calcularVariacionPorcentaje,
  etiquetaOrigenCosto,
  parseNumeroInput,
} from '@/utils/compraCalculo';

function ModalProductos({ resultados, onSeleccionar, onCerrar, loading, yaAgregados }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 sm:p-4">
      <div className="flex h-[100dvh] w-screen flex-col bg-background p-4 sm:h-auto sm:max-h-[90vh] sm:w-full sm:max-w-lg sm:rounded-lg">
        <h3 className="mb-4 shrink-0 text-lg font-semibold">Seleccionar producto</h3>
        <ul className="min-h-0 flex-1 overflow-y-auto pr-1 sm:max-h-[70vh]">
          {loading ? (
            <li className="p-4 text-center text-muted-foreground">Buscando...</li>
          ) : resultados.length > 0 ? (
            resultados.map((producto) => {
              const agregado = yaAgregados.has(Number(producto.id));
              return (
                <li key={producto.id}>
                  <button
                    type="button"
                    className="w-full border-b p-3 text-left hover:bg-muted/60 disabled:opacity-60"
                    onClick={() => onSeleccionar(producto)}
                    disabled={agregado}
                  >
                    <p className="break-words text-sm font-medium leading-snug sm:text-base">
                      {producto.nombre}
                      {agregado && (
                        <Badge variant="secondary" className="ml-2">
                          Ya en la compra
                        </Badge>
                      )}
                    </p>
                    <div className="mt-1 flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:justify-between">
                      <span>
                        Stock: {formatearCantidad(producto.stock_actual || 0)} {producto.unidad_medida}
                      </span>
                      <span>
                        Costo: {formatearMoneda(producto.costo || 0)} · Venta:{' '}
                        {formatearMoneda(producto.precio || 0)}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })
          ) : (
            <li className="p-4 text-center text-muted-foreground">No se encontraron resultados.</li>
          )}
        </ul>
        <Button type="button" variant="outline" onClick={onCerrar} className="mt-4 min-h-[44px] shrink-0">
          Cerrar
        </Button>
      </div>
    </div>
  );
}

function DetalleProductoAgregar({ draft, onChange, onAgregar, onCancelar, cargando }) {
  const cantidad = parseNumeroInput(draft.cantidad);
  const costo = parseNumeroInput(draft.costo);
  const precio = parseNumeroInput(draft.precioVenta);
  const subtotal = Number.isFinite(cantidad) && Number.isFinite(costo) ? calcularSubtotalLinea(cantidad, costo) : 0;
  const precioEfectivo = Number.isFinite(precio) && precio > 0 ? precio : draft.precio_catalogo;
  const margen = calcularMargenPorcentaje(costo, precioEfectivo);
  const variacionCosto = calcularVariacionPorcentaje(draft.costo_catalogo, costo);
  const origenTexto = etiquetaOrigenCosto(draft.origen);

  return (
    <div className="mt-4 space-y-4 rounded-lg border bg-background p-4">
      <div>
        <p className="font-medium">{draft.producto.nombre}</p>
        <p className="text-xs text-muted-foreground">
          Unidad: {draft.producto.unidad_medida || '-'} · Stock actual:{' '}
          {formatearCantidad(draft.producto.stock_actual || 0)}
        </p>
        {origenTexto && (
          <p className="mt-1 text-xs text-blue-700">
            {origenTexto}
            {draft.fecha ? ` (${String(draft.fecha).slice(0, 10)}${draft.proveedor_nombre ? ` · ${draft.proveedor_nombre}` : ''})` : ''}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="compra-cantidad">Cantidad</Label>
          <Input
            id="compra-cantidad"
            type="text"
            inputMode="decimal"
            value={draft.cantidad}
            onChange={(e) => onChange({ cantidad: e.target.value })}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="compra-costo">Costo del proveedor (sin IVA)</Label>
          <Input
            id="compra-costo"
            type="text"
            inputMode="decimal"
            value={draft.costo}
            onChange={(e) => onChange({ costo: e.target.value })}
            className="mt-1"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Ficha: {formatearMoneda(draft.costo_catalogo)}
            {variacionCosto !== null && variacionCosto !== 0 && (
              <span className={variacionCosto > 0 ? 'text-red-600' : 'text-emerald-600'}>
                {' '}
                ({variacionCosto > 0 ? '+' : ''}
                {variacionCosto}%)
              </span>
            )}
          </p>
        </div>
        <div>
          <Label htmlFor="compra-precio">Nuevo precio de venta (sin IVA)</Label>
          <Input
            id="compra-precio"
            type="text"
            inputMode="decimal"
            value={draft.precioVenta}
            onChange={(e) => onChange({ precioVenta: e.target.value })}
            placeholder="Sin cambio"
            className="mt-1"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Ficha: {formatearMoneda(draft.precio_catalogo)}
            {margen !== null && <span> · Margen {margen}%</span>}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-lg font-bold">Subtotal: {formatearMoneda(subtotal)}</span>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={onCancelar} className="min-h-[44px]">
            Cancelar
          </Button>
          <Button type="button" onClick={onAgregar} disabled={cargando} className="min-h-[44px]">
            Agregar a la compra
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function SelectorProductosCompra() {
  const { proveedor, productos, addProducto } = useCompra();
  const search = useProductoSearchCompra();
  const [draft, setDraft] = useState(null);
  const [cargandoReferencia, setCargandoReferencia] = useState(false);

  const yaAgregados = new Set(productos.map((p) => Number(p.id)));

  const handleSeleccionar = async (producto) => {
    search.setMostrarModal(false);
    if (yaAgregados.has(Number(producto.id))) {
      toast.info('Ese producto ya está en la compra. Edite sus datos en el carrito.');
      return;
    }
    setCargandoReferencia(true);
    try {
      const [ref] = await fetchUltimosCostos({ proveedorId: proveedor?.id, productoIds: [producto.id] });
      setDraft({
        producto,
        cantidad: '1',
        costo: String(ref?.costo ?? producto.costo ?? 0),
        precioVenta: String(ref?.precio_venta ?? producto.precio ?? 0),
        origen: ref?.origen ?? 'CATALOGO',
        fecha: ref?.fecha ?? null,
        proveedor_nombre: ref?.proveedor_nombre ?? null,
        costo_catalogo: Number(ref?.costo_catalogo ?? producto.costo) || 0,
        precio_catalogo: Number(ref?.precio_catalogo ?? producto.precio) || 0,
        iva: ref?.iva ?? producto.iva,
      });
      search.limpiarBusqueda();
    } finally {
      setCargandoReferencia(false);
    }
  };

  const handleAgregar = () => {
    if (!draft) return;
    const cantidad = parseNumeroInput(draft.cantidad);
    const costo = parseNumeroInput(draft.costo);
    const precioIngresado = parseNumeroInput(draft.precioVenta);

    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      toast.error('La cantidad debe ser mayor a 0');
      return;
    }
    if (!Number.isFinite(costo) || costo <= 0) {
      toast.error('El costo del proveedor debe ser mayor a 0');
      return;
    }
    if (Number.isFinite(precioIngresado) && precioIngresado < 0) {
      toast.error('El precio de venta no puede ser negativo');
      return;
    }
    const precioVenta = Number.isFinite(precioIngresado) && precioIngresado > 0 ? precioIngresado : draft.precio_catalogo;

    const resultado = addProducto({
      id: draft.producto.id,
      nombre: draft.producto.nombre,
      unidad_medida: draft.producto.unidad_medida,
      iva: draft.iva,
      cantidad,
      precio_costo: costo,
      precio_venta: precioVenta,
      costo_catalogo: draft.costo_catalogo,
      precio_catalogo: draft.precio_catalogo,
      origen_costo: draft.origen,
      costo_editado: true,
      precio_editado: true,
    });
    if (resultado === 'duplicado') {
      toast.info('Ese producto ya está en la compra. Edite sus datos en el carrito.');
      return;
    }
    setDraft(null);
  };

  return (
    <div className="flex-1">
      <div className="flex gap-2">
        <Input
          type="text"
          placeholder="Buscar producto por nombre o categoría"
          value={search.busqueda}
          onChange={(e) => search.setBusqueda(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              search.buscarProducto();
            }
          }}
          className="h-11"
        />
        <Button
          type="button"
          onClick={search.buscarProducto}
          disabled={search.loading || cargandoReferencia}
          className="min-h-[44px]"
          title="Buscar producto"
        >
          <MdSearch size={22} />
        </Button>
      </div>
      {!proveedor && (
        <p className="mt-2 text-xs text-amber-700">
          Elija primero el proveedor para precargar el último costo que le pagó.
        </p>
      )}

      {draft && (
        <DetalleProductoAgregar
          draft={draft}
          onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          onAgregar={handleAgregar}
          onCancelar={() => setDraft(null)}
          cargando={cargandoReferencia}
        />
      )}

      {search.mostrarModal && (
        <ModalProductos
          resultados={search.resultados}
          loading={search.loading}
          yaAgregados={yaAgregados}
          onSeleccionar={handleSeleccionar}
          onCerrar={() => search.setMostrarModal(false)}
        />
      )}
    </div>
  );
}
