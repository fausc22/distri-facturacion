import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { axiosAuth } from '@/utils/apiClient';
import { CATEGORIAS_GASTO_FALLBACK } from '@/utils/gastoHelpers';

const CACHE_KEY = 'vertimar_gastos_categorias_cache';

export const gastosQueryKeys = {
  categorias: ['gastos', 'categorias'],
};

function leerCache() {
  try {
    const crudo = localStorage.getItem(CACHE_KEY);
    const lista = crudo ? JSON.parse(crudo) : null;
    return Array.isArray(lista) && lista.length > 0 ? lista : null;
  } catch {
    return null;
  }
}

/**
 * Categorías de gasto: servidor -> última copia guardada en el teléfono -> lista local.
 * Así el formulario siempre tiene opciones, también sin señal.
 */
export function useCategoriasGasto(enabled = true) {
  const query = useQuery({
    queryKey: gastosQueryKeys.categorias,
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: 1,
    queryFn: async () => {
      const response = await axiosAuth.get('/compras/categorias-gasto');
      const lista = response.data?.categorias;
      if (!response.data?.success || !Array.isArray(lista) || lista.length === 0) {
        throw new Error('Categorías no disponibles');
      }
      return lista;
    },
  });

  useEffect(() => {
    if (!query.data) return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(query.data));
    } catch {
      /* sin storage */
    }
  }, [query.data]);

  const categorias = useMemo(() => {
    if (query.data) return query.data;
    const cache = typeof window !== 'undefined' ? leerCache() : null;
    if (cache) return cache;
    return CATEGORIAS_GASTO_FALLBACK.map((nombre) => ({ id: null, nombre, requiere_detalle: nombre.startsWith('Otros') }));
  }, [query.data]);

  return { categorias, loading: query.isLoading, refetch: query.refetch };
}
