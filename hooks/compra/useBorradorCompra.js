import { useCallback, useEffect, useState } from 'react';

const MAX_EDAD_MS = 24 * 60 * 60 * 1000;
const claveBorrador = (userId) => `vertimar_compra_borrador:${userId}`;

function leer(userId) {
  try {
    const crudo = localStorage.getItem(claveBorrador(userId));
    if (!crudo) return null;
    const data = JSON.parse(crudo);
    const antiguo = !data?.timestamp || Date.now() - data.timestamp > MAX_EDAD_MS;
    const vacio = !data?.proveedor && !(Array.isArray(data?.productos) && data.productos.length > 0);
    if (antiguo || vacio) {
      localStorage.removeItem(claveBorrador(userId));
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

/**
 * Borrador de la compra en curso (mismo criterio que el formulario de pedidos):
 * se guarda mientras se edita, se ofrece restaurar al volver y se borra al terminar o descartar.
 * No se guarda nada hasta que el usuario decide qué hacer con un borrador previo.
 */
export function useBorradorCompra({ userId, proveedor, productos, ivaManual, onRestaurar }) {
  const [borrador, setBorrador] = useState(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const previo = leer(userId);
    if (previo) setBorrador(previo);
    else setListo(true);
  }, [userId]);

  useEffect(() => {
    if (!userId || !listo) return;
    try {
      if (!proveedor && productos.length === 0) {
        localStorage.removeItem(claveBorrador(userId));
      } else {
        localStorage.setItem(
          claveBorrador(userId),
          JSON.stringify({ proveedor, productos, ivaManual, timestamp: Date.now() })
        );
      }
    } catch {
      /* storage lleno o bloqueado: el borrador es una ayuda, no un requisito */
    }
  }, [userId, listo, proveedor, productos, ivaManual]);

  const restaurar = useCallback(() => {
    if (!borrador) return;
    onRestaurar(borrador);
    setBorrador(null);
    setListo(true);
  }, [borrador, onRestaurar]);

  const descartar = useCallback(() => {
    try {
      localStorage.removeItem(claveBorrador(userId));
    } catch {
      /* noop */
    }
    setBorrador(null);
    setListo(true);
  }, [userId]);

  return { borradorPendiente: borrador, restaurarBorrador: restaurar, descartarBorrador: descartar };
}
