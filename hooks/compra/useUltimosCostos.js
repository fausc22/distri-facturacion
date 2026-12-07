import { axiosAuth } from '@/utils/apiClient';

/**
 * Últimos costos conocidos para una lista de productos.
 * origen: PROVEEDOR (última compra a este proveedor) | OTRO_PROVEEDOR | CATALOGO (ficha del producto).
 * Nunca lanza: si falla devuelve [] y el formulario sigue con los datos de la ficha.
 */
export async function fetchUltimosCostos({ proveedorId, productoIds }) {
  const ids = [...new Set((productoIds || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return [];
  try {
    const params = { producto_ids: ids.join(',') };
    if (proveedorId) params.proveedor_id = proveedorId;
    const response = await axiosAuth.get('/compras/ultimos-costos', { params });
    return Array.isArray(response.data?.data) ? response.data.data : [];
  } catch (error) {
    console.warn('No se pudieron obtener los últimos costos:', error?.message);
    return [];
  }
}

export function indexarPorProducto(referencias = []) {
  return referencias.reduce((acc, ref) => {
    acc[ref.producto_id] = ref;
    return acc;
  }, {});
}
