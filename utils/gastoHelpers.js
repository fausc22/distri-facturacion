/**
 * Reglas puras del registro de gastos (testeables sin React).
 * Las usan el formulario online y la cola offline para no divergir:
 * mismas validaciones, mismo payload, mismas decisiones de sincronización.
 * Espejan backend/utils/gastosValidacion.js (que sigue siendo la autoridad).
 */

export const CATEGORIA_OTROS = 'Otros gastos operativos';
export const MAX_MONTO_GASTO = 99999999.99;
export const MAX_DETALLE_GASTO = 1000;

export const FORMAS_PAGO_GASTO = [
  'Efectivo',
  'Transferencia',
  'Cheque',
  'Tarjeta de débito',
  'Tarjeta de crédito',
];

/** Se usa solo si /compras/categorias-gasto no responde (sin red o sin caché). */
export const CATEGORIAS_GASTO_FALLBACK = [
  'Combustible',
  'Mantenimiento de vehículos',
  'Servicios públicos (luz, gas, agua)',
  'Internet y telefonía',
  'Material de oficina',
  'Limpieza y mantenimiento',
  'Seguros',
  'Impuestos y tasas',
  'Publicidad y marketing',
  'Capacitación y cursos',
  'Herramientas y equipos',
  'Reparaciones menores',
  'Viáticos y comidas',
  'Alquiler de equipos',
  'Honorarios profesionales',
  'Gastos bancarios',
  CATEGORIA_OTROS,
];

export const TIPOS_COMPROBANTE_GASTO = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
export const MAX_COMPROBANTE_BYTES = 10 * 1024 * 1024;

/**
 * "12.500,50" | "12500,5" | "12500.50" | "12.500" (miles) | 12500 -> número. 0 si no es válido.
 * Regla de punto sin coma: si hay más de un punto o el último grupo no tiene 1-2 dígitos, son miles.
 */
export function parseMontoGasto(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (valor === undefined || valor === null) return 0;
  let texto = String(valor).trim().replace(/\s|\$/g, '');
  if (texto === '') return 0;
  if (texto.includes(',')) {
    texto = texto.replace(/\./g, '').replace(',', '.');
  } else {
    const partes = texto.split('.');
    if (partes.length > 2 || (partes.length === 2 && partes[1].length > 2)) {
      texto = texto.replace(/\./g, '');
    }
  }
  const n = Number(texto);
  return Number.isFinite(n) ? n : 0;
}

/** Valida lo mínimo antes de enviar o encolar. Devuelve { valido, errores: { campo: mensaje } }. */
export function validarGastoLocal({ descripcion, monto, formaPago, cuentaId, observaciones } = {}) {
  const errores = {};
  const desc = (descripcion || '').trim();
  const detalle = (observaciones || '').trim();
  const montoNum = parseMontoGasto(monto);

  if (!desc) errores.descripcion = 'Elija una categoría';
  if (!(montoNum > 0)) errores.monto = 'Ingrese un monto mayor a 0';
  else if (montoNum > MAX_MONTO_GASTO) errores.monto = 'El monto no puede exceder $99.999.999,99';
  if (!(formaPago || '').trim()) errores.formaPago = 'Elija la forma de pago';
  if (!cuentaId) errores.cuentaId = 'Elija la cuenta de la que sale el dinero';
  if (detalle.length > MAX_DETALLE_GASTO) errores.observaciones = `Máximo ${MAX_DETALLE_GASTO} caracteres`;
  if (desc === CATEGORIA_OTROS && detalle.length < 3) {
    errores.observaciones = 'Para "Otros" cuente en qué se gastó';
  }
  return { valido: Object.keys(errores).length === 0, errores };
}

/** Cuerpo exacto que recibe POST /compras/nuevo-gasto. `fecha` solo se envía si se captura offline. */
export function construirPayloadGasto(
  { descripcion, monto, formaPago, cuentaId, observaciones },
  { operacionId, fecha = null } = {}
) {
  const payload = {
    descripcion: (descripcion || '').trim(),
    monto: parseMontoGasto(monto),
    forma_pago: (formaPago || '').trim(),
    observaciones: observaciones && observaciones.trim() ? observaciones.trim() : null,
    cuentaId: cuentaId ? Number(cuentaId) : null,
  };
  if (operacionId) payload.operacion_id = operacionId;
  if (fecha) payload.fecha = fecha;
  return payload;
}

/** Valida un archivo de comprobante. */
export function validarComprobante(archivo) {
  if (!archivo) return { valido: true, mensaje: '' };
  if (archivo.size > MAX_COMPROBANTE_BYTES) {
    return { valido: false, mensaje: 'El archivo es demasiado grande. Máximo 10MB.' };
  }
  if (!TIPOS_COMPROBANTE_GASTO.includes(archivo.type)) {
    return { valido: false, mensaje: 'Tipo de archivo no válido. Use JPG, PNG, PDF, DOC o DOCX.' };
  }
  return { valido: true, mensaje: '' };
}

/**
 * Decisión tras la respuesta del servidor a un gasto (online u offline).
 * Regla: solo se da por sincronizado con id confirmado o duplicado explícito (existing).
 * @returns {{ action: 'remove_synced'|'remove_duplicate'|'keep_ambiguous'|'keep_error', serverGastoId: number|string|null, message?: string }}
 */
export function decideGastoSyncOutcome(responseData = {}) {
  const serverGastoId = responseData.data?.id ?? responseData.id ?? responseData.gastoId ?? null;

  if (responseData.success && responseData.existing) {
    return { action: 'remove_duplicate', serverGastoId, message: responseData.message };
  }
  if (responseData.success && serverGastoId) {
    return { action: 'remove_synced', serverGastoId, message: responseData.message };
  }
  if (responseData.success && !serverGastoId) {
    return { action: 'keep_ambiguous', serverGastoId: null, message: 'Respuesta incompleta del servidor' };
  }
  return { action: 'keep_error', serverGastoId: null, message: responseData.message || 'Error del servidor' };
}

/**
 * Decisión ante un error al enviar un gasto.
 * - red / 5xx / 408 / 429 / OPERACION_EN_CURSO: se reintenta con el MISMO operacion_id (puede haberse guardado).
 * - 401: sesión vencida, el gasto queda guardado hasta que vuelva a iniciar sesión.
 * - 4xx de validación: no se reintenta solo; el usuario debe corregirlo.
 * - OPERACION_CONFLICTO: el servidor ya tiene esa operación con otro contenido; requiere revisión.
 * @returns {{ action: 'retry'|'auth'|'needs_fix'|'conflict', message: string }}
 */
export function decideGastoErrorOutcome({ status = null, code = null, message = '' } = {}) {
  if (code === 'OPERACION_CONFLICTO') {
    return {
      action: 'conflict',
      message: message || 'Esta operación ya existe en el servidor con otros datos. Revise el historial de gastos.',
    };
  }
  if (status === 401) {
    return { action: 'auth', message: 'Sesión vencida. Inicie sesión para terminar de enviar.' };
  }
  if (status === null || status === 0 || status >= 500 || status === 408 || status === 429 || code === 'OPERACION_EN_CURSO') {
    return { action: 'retry', message: message || 'Sin conexión o servidor no disponible' };
  }
  return { action: 'needs_fix', message: message || 'El servidor rechazó el gasto' };
}

/** Ordena la cola por fecha de captura y descarta nada: el orden de envío es el orden en que ocurrieron. */
export function ordenarColaGastos(items = []) {
  return [...items].sort((a, b) => {
    const fa = Date.parse(a.fechaCaptura || a.fechaCreacion || 0) || 0;
    const fb = Date.parse(b.fechaCaptura || b.fechaCreacion || 0) || 0;
    return fa - fb || String(a.tempId).localeCompare(String(b.tempId));
  });
}