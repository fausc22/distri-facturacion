/**
 * Cálculos puros del carrito de compra a proveedores (testeables sin React).
 * Espejo de backend/utils/comprasCalculo.js: el servidor recalcula y valida, esto solo
 * muestra lo mismo que el servidor va a guardar (centavos enteros, sin IVA fijo del 21%).
 * Convención: costo y precio de venta son NETOS (sin IVA), igual que en la ficha del producto.
 */

export const ALICUOTAS_IVA = [0, 10.5, 21];

/** YYYY-MM-DD en hora LOCAL (toISOString usa UTC y a la noche devolvería el día siguiente). */
export function fechaLocalISO(fecha = new Date()) {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const aCentavos = (valor) => Math.round((Number(valor) + Number.EPSILON) * 100);
const deCentavos = (centavos) => Number((centavos / 100).toFixed(2));

/** '1.234,56' | '1234,56' | '1234.56' | 12 -> número (NaN si no es válido). */
export function parseNumeroInput(valor) {
  if (typeof valor === 'number') return valor;
  const texto = String(valor ?? '').trim();
  if (texto === '') return NaN;
  const tieneComa = texto.includes(',');
  const normalizado = tieneComa ? texto.replace(/\./g, '').replace(',', '.') : texto;
  return Number(normalizado);
}

export function calcularSubtotalLinea(cantidad, costo) {
  const cantMilesimas = Math.round(Number(cantidad) * 1000);
  const costoCentavos = aCentavos(costo);
  if (!Number.isFinite(cantMilesimas) || !Number.isFinite(costoCentavos)) return 0;
  return deCentavos(Math.round((cantMilesimas * costoCentavos) / 1000));
}

export function alicuotaProducto(producto) {
  const n = Number(producto?.iva);
  return ALICUOTAS_IVA.includes(n) ? n : 21;
}

/** IVA sugerido: la alícuota de cada producto aplicada a su subtotal. */
export function calcularIvaSugerido(productos = []) {
  const centavos = productos.reduce(
    (acc, p) => acc + Math.round((aCentavos(p.subtotal) * alicuotaProducto(p)) / 100),
    0
  );
  return deCentavos(centavos);
}

/**
 * Totales del carrito. `ivaManual` (número) pisa el sugerido; null/undefined usa el sugerido.
 * total = subtotal + IVA (no hay un "total" editable que se desconcilie del detalle).
 */
export function calcularTotalesCarrito(productos = [], ivaManual = null) {
  const subtotalCentavos = productos.reduce((acc, p) => acc + aCentavos(p.subtotal), 0);
  const ivaSugerido = calcularIvaSugerido(productos);
  const usaManual = ivaManual !== null && ivaManual !== undefined && Number.isFinite(Number(ivaManual));
  const ivaCentavos = usaManual ? aCentavos(Math.max(0, Number(ivaManual))) : aCentavos(ivaSugerido);
  return {
    subtotal: deCentavos(subtotalCentavos),
    iva: deCentavos(ivaCentavos),
    ivaSugerido,
    total: deCentavos(subtotalCentavos + ivaCentavos),
    ivaEsManual: usaManual && ivaCentavos !== aCentavos(ivaSugerido),
  };
}

/** Margen bruto orientativo sobre precio de venta neto: (precio - costo) / precio. null si no aplica. */
export function calcularMargenPorcentaje(costo, precioVenta) {
  const c = Number(costo);
  const p = Number(precioVenta);
  if (!Number.isFinite(c) || !Number.isFinite(p) || p <= 0) return null;
  return Number((((p - c) / p) * 100).toFixed(1));
}

/** Variación porcentual nueva vs. anterior. null si no hay base. */
export function calcularVariacionPorcentaje(anterior, nuevo) {
  const a = Number(anterior);
  const n = Number(nuevo);
  if (!Number.isFinite(a) || !Number.isFinite(n) || a <= 0) return null;
  return Number((((n - a) / a) * 100).toFixed(1));
}

export function etiquetaOrigenCosto(origen) {
  switch (origen) {
    case 'PROVEEDOR':
      return 'Última compra a este proveedor';
    case 'OTRO_PROVEEDOR':
      return 'Última compra a otro proveedor';
    case 'CATALOGO':
      return 'Costo de la ficha del producto';
    default:
      return '';
  }
}

/**
 * Cambios que esta compra hará en el catálogo (para mostrarlos antes de confirmar).
 * Solo lista productos donde costo o precio realmente cambian.
 */
export function listarCambiosCatalogo(productos = []) {
  return productos
    .map((p) => {
      const costoAnterior = Number(p.costo_catalogo) || 0;
      const precioAnterior = Number(p.precio_catalogo) || 0;
      const costoNuevo = Number(p.precio_costo) || 0;
      const precioNuevo = Number(p.precio_venta) > 0 ? Number(p.precio_venta) : precioAnterior;
      return {
        id: p.id,
        nombre: p.nombre,
        costoAnterior,
        costoNuevo,
        precioAnterior,
        precioNuevo,
        cambiaCosto: aCentavos(costoAnterior) !== aCentavos(costoNuevo),
        cambiaPrecio: aCentavos(precioAnterior) !== aCentavos(precioNuevo),
      };
    })
    .filter((c) => c.cambiaCosto || c.cambiaPrecio);
}

/** Advertencias de carga: precio de venta por debajo del costo, costo con salto brusco, etc. */
export function advertenciasLinea(linea) {
  const avisos = [];
  const costo = Number(linea.precio_costo) || 0;
  const precio = Number(linea.precio_venta) || 0;
  if (precio > 0 && precio < costo) avisos.push('El precio de venta es menor al costo: se vendería a pérdida.');
  const variacion = calcularVariacionPorcentaje(linea.costo_catalogo, costo);
  if (variacion !== null && Math.abs(variacion) >= 30) {
    avisos.push(`El costo cambia ${variacion > 0 ? '+' : ''}${variacion}% respecto al catálogo. Verifique el importe.`);
  }
  return avisos;
}

/** Valida el carrito antes de abrir la confirmación. Devuelve la lista de problemas. */
export function validarCarrito(productos = []) {
  const problemas = [];
  const vistos = new Set();
  productos.forEach((p, i) => {
    const nombre = p.nombre || `renglón ${i + 1}`;
    if (!(Number(p.cantidad) > 0)) problemas.push(`${nombre}: la cantidad debe ser mayor a 0`);
    if (!(Number(p.precio_costo) > 0)) problemas.push(`${nombre}: el costo debe ser mayor a 0`);
    if (p.precio_venta !== '' && p.precio_venta !== null && Number(p.precio_venta) < 0) {
      problemas.push(`${nombre}: el precio de venta no puede ser negativo`);
    }
    if (vistos.has(p.id)) problemas.push(`${nombre}: está repetido`);
    vistos.add(p.id);
  });
  return problemas;
}
