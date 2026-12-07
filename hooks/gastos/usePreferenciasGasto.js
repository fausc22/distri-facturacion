import { useCallback } from 'react';

const clave = (userId) => `vertimar_gasto_prefs:${userId ?? 'anon'}`;

export function leerPreferenciasGasto(userId) {
  try {
    const crudo = localStorage.getItem(clave(userId));
    const data = crudo ? JSON.parse(crudo) : {};
    return { cuentaId: data.cuentaId || '', formaPago: data.formaPago || '' };
  } catch {
    return { cuentaId: '', formaPago: '' };
  }
}

/** Recuerda la última cuenta y forma de pago del usuario: el 90% de los gastos repite ambas. */
export function usePreferenciasGasto(userId) {
  const leer = useCallback(() => leerPreferenciasGasto(userId), [userId]);
  const guardar = useCallback(
    ({ cuentaId, formaPago }) => {
      try {
        localStorage.setItem(clave(userId), JSON.stringify({ cuentaId: String(cuentaId || ''), formaPago: formaPago || '' }));
      } catch {
        /* sin storage */
      }
    },
    [userId]
  );
  return { leerPreferencias: leer, guardarPreferencias: guardar };
}
