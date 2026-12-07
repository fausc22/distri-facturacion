/**
 * Período del listado de fletes: un año y, dentro de ese año, mes desde / mes hasta.
 * Reglas puras (testeables sin React). Si desde y hasta son el mismo mes, es solo ese mes.
 */

export const NOMBRES_MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function entero(valor) {
  const n = Number.parseInt(valor, 10);
  return Number.isInteger(n) ? n : NaN;
}

/** Si el mes final queda antes que el inicial, lo sube al inicial. */
export function ajustarMesHasta(mesDesde, mesHasta) {
  const desde = entero(mesDesde);
  const hasta = entero(mesHasta);
  if (!desde) return mesHasta;
  if (!hasta || hasta < desde) return String(desde);
  return String(hasta);
}

/** Período por defecto: del primer mes del trimestre anterior al mes pasado, dentro de un mismo año. */
export function periodoFletesPorDefecto(hoy = new Date()) {
  const mesPasado = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const mesHasta = mesPasado.getMonth() + 1;
  return {
    anio: String(mesPasado.getFullYear()),
    mesDesde: String(Math.max(1, mesHasta - 2)),
    mesHasta: String(mesHasta)
  };
}

export function descripcionPeriodoFletes({ anio, mesDesde, mesHasta }) {
  const desde = entero(mesDesde);
  const hasta = entero(mesHasta);
  if (!anio || !desde || !hasta || hasta < desde) return '';
  if (desde === hasta) return `Solo ${NOMBRES_MESES[desde - 1]} ${anio}`;
  return `${NOMBRES_MESES[desde - 1]} a ${NOMBRES_MESES[hasta - 1]} ${anio}`;
}

/**
 * Valida y arma lo que se envía al servidor.
 * `mes`/`anio` (primer mes) los lee un servidor viejo, que solo sabe emitir un mes: con un solo mes
 * funciona igual que siempre. El servidor nuevo usa el rango. Con más de un mes, la pantalla exige
 * que el servidor confirme la versión nueva (`multiple`) para no entregar solo el primer mes.
 */
export function armarSolicitudFletes({ anio, mesDesde, mesHasta }) {
  const a = entero(anio);
  const desde = entero(mesDesde);
  const hasta = entero(mesHasta);

  if (!a || !desde || !hasta) {
    return { error: 'Seleccioná el año, el mes desde y el mes hasta.' };
  }
  if (hasta < desde) {
    return { error: 'El mes hasta no puede ser anterior al mes desde.' };
  }

  const mm = (n) => String(n).padStart(2, '0');
  return {
    data: { mes: desde, anio: a, anioDesde: a, mesDesde: desde, anioHasta: a, mesHasta: hasta },
    multiple: hasta > desde,
    etiqueta: descripcionPeriodoFletes({ anio: a, mesDesde: desde, mesHasta: hasta }),
    nombreArchivo: desde === hasta
      ? `Listado_Fletes_${a}-${mm(desde)}.pdf`
      : `Listado_Fletes_${a}-${mm(desde)}_a_${a}-${mm(hasta)}.pdf`
  };
}
