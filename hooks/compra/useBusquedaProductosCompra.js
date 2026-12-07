import { useState } from 'react';
import { fetchAuth } from '../../utils/apiClient';

/**
 * Búsqueda de productos para la compra.
 * `fresh=1` evita la caché de 2 minutos del listado: el costo/precio cambian con cada compra
 * y el formulario no debe mostrar valores viejos.
 */
export function useProductoSearchCompra() {
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mostrarModal, setMostrarModal] = useState(false);

  const buscarProducto = async () => {
    const termino = busqueda.trim();
    if (!termino) return;

    setLoading(true);
    setMostrarModal(true);
    try {
      const data = await fetchAuth(
        `/productos/buscar-producto?search=${encodeURIComponent(termino)}&fresh=1`
      );
      setResultados(Array.isArray(data?.data) ? data.data : []);
    } catch (error) {
      console.error('Error al buscar producto:', error);
      setResultados([]);
    } finally {
      setLoading(false);
    }
  };

  const limpiarBusqueda = () => {
    setBusqueda('');
    setResultados([]);
    setMostrarModal(false);
  };

  return {
    busqueda,
    setBusqueda,
    resultados,
    loading,
    mostrarModal,
    setMostrarModal,
    buscarProducto,
    limpiarBusqueda,
  };
}
