import { useEffect, useMemo } from 'react';
import { useFondosCuentasQuery } from '@/hooks/queries/finanzasQueries';

const CACHE_KEY = 'vertimar_gastos_cuentas_cache';

export function leerCuentasCache() {
  try {
    const crudo = localStorage.getItem(CACHE_KEY);
    const lista = crudo ? JSON.parse(crudo) : null;
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

/**
 * Cuentas para elegir de dónde sale el gasto. Se guarda una copia mínima (id y nombre, SIN saldos)
 * para poder cargar gastos sin señal. Los saldos solo se muestran al gerente.
 */
export function useCuentasGasto(enabled = true) {
  const query = useFondosCuentasQuery(enabled);

  useEffect(() => {
    if (!query.data) return;
    try {
      const minimas = query.data.map((c) => ({ id: c.id, nombre: c.nombre }));
      localStorage.setItem(CACHE_KEY, JSON.stringify(minimas));
    } catch {
      /* sin storage */
    }
  }, [query.data]);

  const cuentas = useMemo(() => {
    if (query.data) return query.data;
    return typeof window !== 'undefined' ? leerCuentasCache() : [];
  }, [query.data]);

  return {
    cuentas,
    loadingCuentas: query.isLoading && cuentas.length === 0,
    usandoCopiaLocal: !query.data && cuentas.length > 0,
  };
}
