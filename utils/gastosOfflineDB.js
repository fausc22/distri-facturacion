/**
 * Cola de gastos offline en IndexedDB (la PWA ya usa localStorage para pedidos, pero los gastos
 * pueden llevar una foto del ticket: los archivos no entran en localStorage).
 * API nativa, sin dependencias nuevas. Una única base y un único almacén indexado por usuario.
 */

const DB_NAME = 'vertimar_gastos_offline';
const DB_VERSION = 1;
const STORE = 'gastos';

/** Espejo liviano para que _app.jsx sepa (síncrono) si hay gastos sin enviar antes de recargar por un update. */
export const GASTOS_COUNT_KEY = 'vertimar_gastos_pendientes_count';
export const GASTOS_CHANGED_EVENT = 'vertimar:gastos-offline-changed';

let dbPromise = null;

export function indexedDBDisponible() {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function abrirDB() {
  if (!indexedDBDisponible()) {
    return Promise.reject(new Error('Este dispositivo no permite guardar datos sin conexión'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'tempId' });
        store.createIndex('userId', 'userId', { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('No se pudo abrir el almacenamiento local'));
    };
    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('El almacenamiento local está bloqueado por otra pestaña'));
    };
  });
  return dbPromise;
}

function transaccion(modo, fn) {
  return abrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, modo);
        const store = tx.objectStore(STORE);
        let resultado;
        try {
          resultado = fn(store);
        } catch (error) {
          reject(error);
          return;
        }
        tx.oncomplete = () => {
          if (resultado && typeof resultado === 'object' && 'result' in resultado) resolve(resultado.result);
          else resolve(resultado);
        };
        tx.onerror = () => reject(tx.error || new Error('Error de almacenamiento local'));
        tx.onabort = () => reject(tx.error || new Error('Almacenamiento local cancelado (¿sin espacio?)'));
      })
  );
}

function espejarConteo() {
  if (typeof window === 'undefined') return;
  transaccion('readonly', (store) => store.count())
    .then((n) => {
      try {
        if (n > 0) localStorage.setItem(GASTOS_COUNT_KEY, String(n));
        else localStorage.removeItem(GASTOS_COUNT_KEY);
      } catch {
        /* sin localStorage */
      }
      window.dispatchEvent(new Event(GASTOS_CHANGED_EVENT));
    })
    .catch(() => {});
}

export const gastosOfflineDB = {
  async listar(userId) {
    const todos = await transaccion('readonly', (store) => store.getAll());
    return (todos || []).filter((item) => String(item.userId) === String(userId));
  },

  async obtener(tempId) {
    return transaccion('readonly', (store) => store.get(tempId));
  },

  async guardar(item) {
    await transaccion('readwrite', (store) => {
      store.put(item);
    });
    espejarConteo();
  },

  async eliminar(tempId) {
    await transaccion('readwrite', (store) => {
      store.delete(tempId);
    });
    espejarConteo();
  },

  /** Pide al navegador que no borre la cola si falta espacio (iOS/Android pueden limpiar datos "temporales"). */
  async pedirPersistencia() {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        await navigator.storage.persist();
      }
    } catch {
      /* mejor esfuerzo */
    }
  },
};

export function hayGastosPendientesLocal() {
  try {
    return Number(localStorage.getItem(GASTOS_COUNT_KEY)) > 0;
  } catch {
    return false;
  }
}
