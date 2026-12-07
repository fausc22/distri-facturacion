import { create } from 'zustand';
import { calcularSubtotalLinea } from '@/utils/compraCalculo';

const filtrosIniciales = {
  busqueda: '',
  desde: '',
  hasta: '',
};

export const useComprasUIStore = create((set, get) => ({
  // --- Historial ---
  vistaActiva: 'compras',
  setVistaActiva: (vistaActiva) => set({ vistaActiva }),

  filtros: { ...filtrosIniciales },
  setFiltros: (partial) => set((s) => ({ filtros: { ...s.filtros, ...partial } })),
  resetFiltros: () => set({ filtros: { ...filtrosIniciales } }),

  mostrarFiltros: false,
  setMostrarFiltros: (mostrarFiltros) => set({ mostrarFiltros }),

  paginacionCompras: { paginaActual: 1, registrosPorPagina: 10 },
  paginacionGastos: { paginaActual: 1, registrosPorPagina: 10 },
  setPaginacionCompras: (partial) =>
    set((s) => ({ paginacionCompras: { ...s.paginacionCompras, ...partial } })),
  setPaginacionGastos: (partial) =>
    set((s) => ({ paginacionGastos: { ...s.paginacionGastos, ...partial } })),

  seleccion: { compras: [], gastos: [] },
  toggleSeleccionCompra: (id) =>
    set((s) => ({
      seleccion: {
        ...s.seleccion,
        compras: s.seleccion.compras.includes(id)
          ? s.seleccion.compras.filter((x) => x !== id)
          : [...s.seleccion.compras, id],
      },
    })),
  toggleSeleccionGasto: (id) =>
    set((s) => ({
      seleccion: {
        ...s.seleccion,
        gastos: s.seleccion.gastos.includes(id)
          ? s.seleccion.gastos.filter((x) => x !== id)
          : [...s.seleccion.gastos, id],
      },
    })),
  setSeleccionCompras: (compras) =>
    set((s) => ({ seleccion: { ...s.seleccion, compras } })),
  setSeleccionGastos: (gastos) =>
    set((s) => ({ seleccion: { ...s.seleccion, gastos } })),
  clearSeleccion: () => set({ seleccion: { compras: [], gastos: [] } }),

  modales: {
    detalleCompra: false,
    detalleGasto: false,
    comprobante: false,
    salida: false,
    confirmacionCompra: false,
    salidaCompra: false,
  },
  setModal: (modal, estado) =>
    set((s) => ({ modales: { ...s.modales, [modal]: estado } })),
  openModal: (modal) =>
    set((s) => ({ modales: { ...s.modales, [modal]: true } })),
  closeModal: (modal) =>
    set((s) => ({ modales: { ...s.modales, [modal]: false } })),

  detalleCompra: { compra: null, productos: [] },
  setDetalleCompra: (compra, productos = []) =>
    set({ detalleCompra: { compra, productos } }),
  clearDetalleCompra: () => set({ detalleCompra: { compra: null, productos: [] } }),

  detalleGasto: { gasto: null },
  setDetalleGasto: (gasto) => set({ detalleGasto: { gasto } }),
  clearDetalleGasto: () => set({ detalleGasto: { gasto: null } }),

  comprobante: { tipo: '', id: null },
  setComprobante: (tipo, id) => set({ comprobante: { tipo, id } }),
  clearComprobante: () => set({ comprobante: { tipo: '', id: null } }),

  loading: { compras: false, gastos: false, operacion: false, productos: false },
  setLoading: (partial) =>
    set((s) => ({ loading: { ...s.loading, ...partial } })),

  // --- Registro de compra (carrito) ---
  // total = subtotal neto (sin IVA) de los renglones; el IVA y el total final se calculan
  // con calcularTotalesCarrito para que pantalla, confirmación y servidor coincidan.
  proveedor: null,
  productos: [],
  total: 0,
  ivaManual: null,

  setProveedor: (proveedor) => set({ proveedor }),
  clearProveedor: () => set({ proveedor: null }),
  setIvaManual: (ivaManual) => set({ ivaManual }),

  /**
   * Agrega un renglón. Un producto solo puede estar una vez en la compra:
   * si ya existe devuelve 'duplicado' y no modifica el carrito.
   */
  addProducto: (linea) => {
    const existente = get().productos.some((p) => Number(p.id) === Number(linea.id));
    if (existente) return 'duplicado';
    set((s) => {
      const productos = [...s.productos, normalizarLinea(linea)];
      return { productos, total: sumarSubtotales(productos) };
    });
    return 'ok';
  },

  removeProducto: (index) =>
    set((s) => {
      if (!s.productos[index]) return s;
      const productos = s.productos.filter((_, i) => i !== index);
      return { productos, total: sumarSubtotales(productos) };
    }),

  /** Edita cantidad, costo y/o precio de venta de un renglón (recalcula su subtotal). */
  updateLinea: (index, patch) =>
    set((s) => {
      const actual = s.productos[index];
      if (!actual) return s;
      const marcas = {};
      if (patch.precio_costo !== undefined) marcas.costo_editado = true;
      if (patch.precio_venta !== undefined) marcas.precio_editado = true;
      const productos = [...s.productos];
      productos[index] = normalizarLinea({ ...actual, ...patch, ...marcas });
      return { productos, total: sumarSubtotales(productos) };
    }),

  updateCantidad: (index, cantidad) => get().updateLinea(index, { cantidad }),

  /**
   * Actualiza la referencia (catálogo / última compra) de renglones ya cargados, por ejemplo
   * al cambiar de proveedor. Solo pisa costo/precio de venta si el usuario no los editó.
   */
  aplicarReferencias: (referenciasPorProducto) =>
    set((s) => {
      const productos = s.productos.map((p) => {
        const ref = referenciasPorProducto[p.id];
        if (!ref) return p;
        const parche = {
          costo_catalogo: ref.costo_catalogo,
          precio_catalogo: ref.precio_catalogo,
          origen_costo: ref.origen,
        };
        if (!p.costo_editado) parche.precio_costo = ref.costo;
        if (!p.precio_editado) parche.precio_venta = ref.precio_venta;
        return normalizarLinea({ ...p, ...parche });
      });
      return { productos, total: sumarSubtotales(productos) };
    }),

  restaurarBorrador: ({ proveedor, productos, ivaManual }) =>
    set(() => {
      const lineas = (productos || []).map(normalizarLinea);
      return {
        proveedor: proveedor || null,
        productos: lineas,
        ivaManual: ivaManual ?? null,
        total: sumarSubtotales(lineas),
      };
    }),

  clearCompra: () => set({ proveedor: null, productos: [], total: 0, ivaManual: null }),
}));

function normalizarLinea(linea) {
  const cantidad = Number(linea.cantidad) || 0;
  const costo = Number(linea.precio_costo) || 0;
  return {
    ...linea,
    cantidad: linea.cantidad,
    subtotal: calcularSubtotalLinea(cantidad, costo),
  };
}

function sumarSubtotales(productos) {
  return Number(productos.reduce((acc, p) => acc + Math.round(Number(p.subtotal) * 100), 0) / 100);
}

export default useComprasUIStore;
