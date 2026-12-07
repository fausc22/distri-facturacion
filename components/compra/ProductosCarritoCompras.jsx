import { useEffect, useState } from 'react';
import { MdDeleteForever } from 'react-icons/md';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCompra } from '@/context/ComprasContext';
import { formatearMoneda } from '@/utils/formatearMoneda';
import {
  advertenciasLinea,
  calcularMargenPorcentaje,
  calcularVariacionPorcentaje,
  etiquetaOrigenCosto,
  parseNumeroInput,
} from '@/utils/compraCalculo';

/** Campo numérico que acepta "1.234,56": solo confirma al store cuando el texto es un número válido. */
function CampoNumerico({ id, value, onCommit, placeholder }) {
  const [texto, setTexto] = useState(String(value ?? ''));
  const [enFoco, setEnFoco] = useState(false);

  useEffect(() => {
    if (!enFoco) setTexto(String(value ?? ''));
  }, [value, enFoco]);

  return (
    <Input
      id={id}
      type="text"
      inputMode="decimal"
      value={texto}
      placeholder={placeholder}
      onFocus={() => setEnFoco(true)}
      onBlur={() => {
        setEnFoco(false);
        setTexto(String(value ?? ''));
      }}
      onChange={(e) => {
        setTexto(e.target.value);
        const n = parseNumeroInput(e.target.value);
        if (Number.isFinite(n) && n >= 0) onCommit(n);
      }}
      className="mt-1"
    />
  );
}

function LineaCompra({ linea, index, onActualizar, onEliminar }) {
  const margen = calcularMargenPorcentaje(linea.precio_costo, linea.precio_venta);
  const variacionCosto = calcularVariacionPorcentaje(linea.costo_catalogo, linea.precio_costo);
  const avisos = advertenciasLinea(linea);
  const origen = etiquetaOrigenCosto(linea.origen_costo);

  return (
    <div className="rounded-lg border bg-background p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="break-words font-semibold leading-snug">{linea.nombre}</h4>
          <p className="text-xs text-muted-foreground">
            Unidad: {linea.unidad_medida || '-'}
            {origen && !linea.costo_editado ? ` · ${origen}` : ''}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onEliminar(index)}
          aria-label={`Quitar ${linea.nombre}`}
          className="min-h-[44px] min-w-[44px] shrink-0 text-red-600"
        >
          <MdDeleteForever size={22} />
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <Label htmlFor={`cant-${linea.id}`}>Cantidad</Label>
          <CampoNumerico
            id={`cant-${linea.id}`}
            value={linea.cantidad}
            onCommit={(n) => onActualizar(index, { cantidad: n })}
          />
        </div>
        <div>
          <Label htmlFor={`costo-${linea.id}`}>Costo (sin IVA)</Label>
          <CampoNumerico
            id={`costo-${linea.id}`}
            value={linea.precio_costo}
            onCommit={(n) => onActualizar(index, { precio_costo: n })}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Ficha: {formatearMoneda(linea.costo_catalogo)}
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
          <Label htmlFor={`precio-${linea.id}`}>Precio de venta</Label>
          <CampoNumerico
            id={`precio-${linea.id}`}
            value={linea.precio_venta}
            onCommit={(n) => onActualizar(index, { precio_venta: n })}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Ficha: {formatearMoneda(linea.precio_catalogo)}
            {margen !== null && <span> · Margen {margen}%</span>}
          </p>
        </div>
        <div className="flex flex-col justify-center">
          <span className="text-xs text-muted-foreground">Subtotal</span>
          <span className="text-lg font-bold">{formatearMoneda(linea.subtotal)}</span>
        </div>
      </div>

      {avisos.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          {avisos.map((aviso) => (
            <Badge key={aviso} variant="warning" className="w-fit whitespace-normal text-left">
              {aviso}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductosCarritoCompra() {
  const { productos, updateLinea, removeProducto } = useCompra();

  if (productos.length === 0) {
    return (
      <div className="rounded-lg border border-dashed bg-background p-6 text-center text-muted-foreground">
        No hay productos agregados
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {productos.map((linea, index) => (
        <LineaCompra
          key={linea.id}
          linea={linea}
          index={index}
          onActualizar={updateLinea}
          onEliminar={removeProducto}
        />
      ))}
    </div>
  );
}
