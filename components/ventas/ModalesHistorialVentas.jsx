import React, { useState, useEffect } from "react";
import { toast } from 'react-hot-toast';
import { MdDeleteForever, MdExpandMore, MdExpandLess, MdRemoveRedEye } from "react-icons/md";
import { ModalPDFUniversal, BotonGenerarPDFUniversal } from '../shared/ModalPDFUniversal';
import { ModalDetalleCAE } from './ModalDetalleCAE';
import EnviarComprobanteSheet from './EnviarComprobanteSheet';
import { formatearMoneda } from '../../utils/formatearMoneda';

function esFacturaEnviable(venta) {
  if (!venta) return false;
  const tipoDoc = String(venta.tipo_doc || 'FACTURA').trim().toUpperCase();
  if (tipoDoc === 'NOTA_CREDITO' || tipoDoc === 'NOTA_DEBITO') return false;
  return true;
}

// Función helper para formatear fechas
const formatearFecha = (fecha) => {
  if (!fecha) return 'Fecha no disponible';
  
  return new Date(fecha).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
};

const formatearFechaSolo = (fecha) => {
  if (!fecha) return 'Fecha no disponible';
  
  return new Date(fecha).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

// COMPONENTE: Botón Ver Comprobante
function BotonVerComprobante({ venta, onVerComprobante }) {
  const tieneComprobante = venta?.comprobante_path;
  
  return (
    <button
      onClick={tieneComprobante ? onVerComprobante : undefined}
      disabled={!tieneComprobante}
      className={`text-sm sm:text-base font-semibold px-4 rounded-lg transition-colors w-full h-12 flex items-center justify-center gap-2 ${
        tieneComprobante
          ? 'bg-green-600 hover:bg-green-700 text-white cursor-pointer'
          : 'bg-gray-300 text-gray-500 cursor-not-allowed'
      }`}
      title={tieneComprobante ? 'Ver comprobante cargado' : 'No hay comprobante disponible'}
    >
      <MdRemoveRedEye className="text-lg flex-shrink-0" />
      <span className="hidden sm:inline truncate">VER COMPROBANTE</span>
      <span className="sm:hidden truncate">COMPROBANTE</span>
    </button>
  );
}

// COMPONENTE: Botón CAE Dinámico
function BotonCAE({ venta, onSolicitarCAE, onVerDetalleCAE, solicitandoCAE }) {
  const tieneCAE = venta?.cae_id;
  
  // ✅ NUEVA VALIDACIÓN: Verificar si es tipo X
  const tipoF = (venta?.tipo_f || '').toString().trim().toUpperCase();
  const esTipoX = tipoF === 'X';

  const handleClick = () => {
    if (esTipoX) {
      return; // No hacer nada si es tipo X
    }
    
    if (tieneCAE) {
      onVerDetalleCAE();
    } else {
      onSolicitarCAE(venta.id);
    }
  };

  // ✅ Si es tipo X, mostrar botón deshabilitado con mensaje
  if (esTipoX) {
    return (
      <button
        disabled
        className="text-sm sm:text-base font-semibold px-4 rounded-lg w-full h-12 flex items-center justify-center gap-2 bg-gray-300 text-gray-500 cursor-not-allowed"
        title="Las facturas tipo X no requieren CAE de AFIP"
      >
        <span className="text-lg flex-shrink-0">🚫</span>
        <span className="hidden sm:inline truncate">TIPO X - SIN CAE</span>
        <span className="sm:hidden truncate">SIN CAE</span>
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={solicitandoCAE}
      className={`text-sm sm:text-base font-semibold px-4 rounded-lg transition-colors w-full h-12 flex items-center justify-center gap-2 ${
        solicitandoCAE
          ? 'bg-gray-400 cursor-not-allowed'
          : tieneCAE
          ? 'bg-green-600 hover:bg-green-700 text-white'
          : 'bg-yellow-600 hover:bg-yellow-700 text-white'
      }`}
    >
      {solicitandoCAE ? (
        <>
          <svg className="animate-spin h-5 w-5 text-white flex-shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="hidden sm:inline truncate">Solicitando...</span>
          <span className="sm:hidden truncate">...</span>
        </>
      ) : tieneCAE ? (
        <>
          <span className="text-lg flex-shrink-0">✅</span>
          <span className="hidden sm:inline truncate">VER DETALLE CAE</span>
          <span className="sm:hidden truncate">CAE</span>
        </>
      ) : (
        <>
          <span className="text-lg flex-shrink-0">📋</span>
          <span className="hidden sm:inline truncate">SOLICITAR CAE</span>
          <span className="sm:hidden truncate">SOLICITAR</span>
        </>
      )}
    </button>
  );
}

function InformacionCliente({ venta, expandido, onToggleExpansion }) {
  return (
    <div className="bg-blue-50 rounded-lg overflow-hidden mb-4">
      <div 
        className="p-3 cursor-pointer hover:bg-blue-100 transition-colors flex items-center justify-between"
        onClick={onToggleExpansion}
      >
        <div>
          <h3 className="font-bold text-lg text-blue-800">{venta.cliente_nombre}</h3>
          <p className="text-blue-600 text-sm">
            {venta.cliente_ciudad || 'Ciudad no especificada'}
            {venta.cliente_provincia && `, ${venta.cliente_provincia}`}
          </p>
        </div>
        <div className="text-blue-600">
          {expandido ? <MdExpandLess size={24} /> : <MdExpandMore size={24} />}
        </div>
      </div>

      <div className={`transition-all duration-300 ease-in-out ${
        expandido ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
      } overflow-hidden`}>
        <div className="px-3 pb-3 border-t border-blue-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm mt-3">
            <div>
              <span className="font-medium text-blue-700">Dirección:</span>
              <p className="text-gray-700">{venta.cliente_direccion || 'No especificada'}</p>
            </div>
            <div>
              <span className="font-medium text-blue-700">Condición IVA:</span>
              <p className="text-gray-700">{venta.cliente_condicion || 'No especificada'}</p>
            </div>
            <div>
              <span className="font-medium text-blue-700">CUIT:</span>
              <p className="text-gray-700">{venta.cliente_cuit || 'No especificado'}</p>
            </div>
            <div>
              <span className="font-medium text-blue-700">Teléfono:</span>
              <p className="text-gray-700">{venta.cliente_telefono || 'No especificado'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InformacionAdicional({ venta, cuenta }) {
  const getDocumentoStyle = (tipoDoc) => {
    switch (tipoDoc) {
      case 'FACTURA':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'NOTA_DEBITO':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'NOTA_CREDITO':
        return 'bg-green-100 text-green-800 border-green-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getTipoFiscalStyle = (tipoF) => {
    switch (tipoF) {
      case 'A':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'B':
        return 'bg-indigo-100 text-indigo-800 border-indigo-300';
      case 'C':
        return 'bg-pink-100 text-pink-800 border-pink-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="bg-gray-100 p-4 rounded-lg mb-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

        {venta.numero_factura && (
          <div>
            <h3 className="font-bold text-xl mb-2 text-gray-800">Número de Factura</h3>
            <span className="inline-block px-3 py-1 rounded bg-blue-100 text-blue-800 text-sm font-mono font-bold">
              {venta.numero_factura}
            </span>
          </div>
        )}

        <div>
          <h3 className="font-bold text-xl mb-2 text-gray-800">Tipo Documento</h3>
          <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium border ${getDocumentoStyle(venta.tipo_doc)}`}>
            {venta.tipo_doc || 'No especificado'}
          </span>
        </div>

        <div>
          <h3 className="font-bold text-xl mb-2 text-gray-800">Tipo Fiscal</h3>
          <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium border ${getTipoFiscalStyle(venta.tipo_f)}`}>
            Tipo {venta.tipo_f || 'No especificado'}
          </span>
        </div>

        <div>
          <h3 className="font-bold text-xl mb-2 text-gray-800">Estado CAE</h3>
          <div className="flex items-center gap-2">
            {venta.cae_id ? (
              <>
                <span className="text-green-600 text-lg">✅</span>
                <span className="text-lg font-semibold text-green-600">Aprobado</span>
              </>
            ) : (
              <>
                <span className="text-red-600 text-lg">❌</span>
                <span className="text-lg font-semibold text-red-600">Pendiente</span>
              </>
            )}
          </div>
        </div>

        <div>
          <h3 className="font-bold text-xl mb-2 text-gray-800">Usuario</h3>
          <p className="text-lg font-semibold text-blue-600">
            {venta.empleado_nombre || 'No especificado'}
          </p>
        </div>

        <div>
          <h3 className="font-bold text-xl mb-2 text-gray-800">Cuenta Destino</h3>
          <p className="text-lg font-semibold text-blue-600">
            {cuenta?.nombre || 'No especificado'}
          </p>
        </div>

        <div>
          <h3 className="font-bold text-xl mb-2 text-gray-800">Observaciones</h3>
          <p className="text-lg text-gray-700 bg-white p-3 rounded border min-h-[2.5rem] break-words">
            {venta.observaciones && venta.observaciones !== 'sin observaciones' 
              ? venta.observaciones 
              : (
                <span className="text-gray-400 italic">
                  Sin observaciones especiales
                </span>
              )
            }
          </p>
        </div>
      </div>
    </div>
  );
}

function TablaProductosEscritorio({ productos }) {
  return (
    <div className="hidden lg:block overflow-x-auto bg-white rounded shadow">
      <table className="w-full text-sm">
        <thead className="bg-gray-200">
          <tr>
            <th className="p-2 text-left">Código</th>
            <th className="p-2 text-left">Nombre</th>
            <th className="p-2 text-center">UM</th>
            <th className="p-2 text-center">Cant.</th>
            <th className="p-2 text-right">Precio</th>
            <th className="p-2 text-center">Desc %</th>
            <th className="p-2 text-right">IVA</th>
            <th className="p-2 text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {productos.map((producto) => {
            const precio = Number(producto.precio) || 0;
            const cantidad = Number(producto.cantidad) || 0;
            const ivaValue = Number(producto.iva) || 0;
            const descuentoPorcentaje = Number(producto.descuento_porcentaje) || 0;
            const subtotalSinIva = Number.isFinite(Number(producto.subtotal))
              ? Number(producto.subtotal)
              : (cantidad * precio);
            const precioUnitarioMostrado = cantidad > 0 ? (subtotalSinIva / cantidad) : precio;

            return (
              <tr key={producto.id} className="hover:bg-gray-100 border-b">
                <td className="p-2 font-mono text-xs">{producto.producto_id}</td>
                <td className="p-2 font-medium">{producto.producto_nombre}</td>
                <td className="p-2 text-center">{producto.producto_um}</td>
                <td className="p-2 text-center font-semibold">{cantidad}</td>
                <td className="p-2 text-right whitespace-nowrap">{formatearMoneda(precioUnitarioMostrado)}</td>
                <td className="p-2 text-center">
                  {descuentoPorcentaje > 0 ? (
                    <span className="text-orange-600 font-semibold">{descuentoPorcentaje}%</span>
                  ) : (
                    <span className="text-gray-400">0%</span>
                  )}
                </td>
                <td className="p-2 text-right whitespace-nowrap">{formatearMoneda(ivaValue)}</td>
                <td className="p-2 text-right font-semibold text-green-600 whitespace-nowrap">{formatearMoneda(subtotalSinIva)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// COMPONENTE: Sección de productos colapsable en móvil
function SeccionProductosMovil({ productos, expandido, onToggle }) {
  return (
    <div className="lg:hidden">
      {/* Header colapsable */}
      <div 
        className="bg-gray-200 p-3 rounded-t-lg cursor-pointer hover:bg-gray-300 transition-colors flex items-center justify-between"
        onClick={onToggle}
      >
        <div className="flex items-center gap-2">
          <span className="text-lg">📦</span>
          <h3 className="font-semibold text-gray-800">
            Productos ({productos.length})
          </h3>
        </div>
        <div className="text-gray-600">
          {expandido ? <MdExpandLess size={24} /> : <MdExpandMore size={24} />}
        </div>
      </div>

      {/* Lista de productos colapsable - SIN MAX-HEIGHT PARA MOSTRAR TODOS */}
      <div className={`transition-all duration-300 ease-in-out overflow-y-auto ${
        expandido ? 'max-h-[600px] opacity-100' : 'max-h-0 opacity-0'
      }`}>
        <div className="space-y-3 p-3 bg-gray-50 rounded-b-lg">
          {productos.map((producto) => {
            const precio = Number(producto.precio) || 0;
            const cantidad = Number(producto.cantidad) || 0;
            const ivaValue = Number(producto.iva) || 0;
            const descuentoPorcentaje = Number(producto.descuento_porcentaje) || 0;
            const subtotalSinIva = Number.isFinite(Number(producto.subtotal))
              ? Number(producto.subtotal)
              : (cantidad * precio);
            const precioUnitarioMostrado = cantidad > 0 ? (subtotalSinIva / cantidad) : precio;

            return (
              <div key={producto.id} className="bg-white p-3 rounded shadow border">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-800 text-sm">{producto.producto_nombre}</h4>
                    <p className="text-xs text-gray-500">Código: {producto.producto_id}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-600 block">UM:</span>
                    <span className="font-medium">{producto.producto_um}</span>
                  </div>
                  <div>
                    <span className="text-gray-600 block">Cantidad:</span>
                    <span className="font-semibold text-blue-600">{cantidad}</span>
                  </div>
                  <div>
                    <span className="text-gray-600 block">Precio:</span>
                    <span className="font-medium">{formatearMoneda(precioUnitarioMostrado)}</span>
                  </div>
                  <div>
                    <span className="text-gray-600 block">Descuento:</span>
                    {descuentoPorcentaje > 0 ? (
                      <span className="font-semibold text-orange-600">{descuentoPorcentaje}%</span>
                    ) : (
                      <span className="text-gray-400">0%</span>
                    )}
                  </div>
                  <div>
                    <span className="text-gray-600 block">IVA:</span>
                    <span className="font-medium">{formatearMoneda(ivaValue)}</span>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-gray-200">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 text-xs">Subtotal:</span>
                    <span className="font-semibold text-green-600">{formatearMoneda(subtotalSinIva)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TablaProductos({ productos, loading }) {
  const [productosExpandidos, setProductosExpandidos] = useState(false);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-32">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
        <span className="ml-2">Cargando productos...</span>
      </div>
    );
  }

  if (productos.length === 0) {
    return (
      <div className="bg-white rounded shadow p-8 text-center text-gray-500">
        <div className="text-4xl mb-2">📦</div>
        <div className="font-medium">No hay productos en esta venta</div>
      </div>
    );
  }

  return (
    <>
      <TablaProductosEscritorio productos={productos} />
      <SeccionProductosMovil 
        productos={productos} 
        expandido={productosExpandidos}
        onToggle={() => setProductosExpandidos(!productosExpandidos)}
      />
    </>
  );
}

function ResumenTotales({ productos, venta }) {
  // Calcular siempre desde las filas para que el footer sea consistente con la tabla
  const subtotalNeto = productos.reduce((acc, prod) => {
    const precio = Number(prod.precio) || 0;
    const cantidad = Number(prod.cantidad) || 0;
    const subtotalLinea = Number.isFinite(Number(prod.subtotal)) ? Number(prod.subtotal) : (cantidad * precio);
    return acc + subtotalLinea;
  }, 0);

  const ivaTotal = productos.reduce((acc, prod) => {
    const ivaValue = Number(prod.iva) || 0;
    return acc + ivaValue;
  }, 0);
  
  const totalFinal = subtotalNeto + ivaTotal;

  if (productos.length === 0) return null;

  return (
    <div className="mt-4 bg-gray-50 rounded-lg p-3 border-2 border-gray-200">
      <div className="space-y-2">
        <div className="flex justify-between items-center py-1 border-b border-gray-300 text-sm">
          <span className="text-gray-700 font-medium">SUBTOTAL NETO:</span>
          <span className="font-semibold text-gray-800">{formatearMoneda(subtotalNeto)}</span>
        </div>
        
        <div className="flex justify-between items-center py-1 border-b border-gray-300 text-sm">
          <span className="text-gray-700 font-medium">IVA TOTAL:</span>
          <span className="font-semibold text-red-600">{formatearMoneda(ivaTotal)}</span>
        </div>
        
        <div className="flex justify-between items-center py-2 bg-green-300 rounded-lg px-3 border-2 border-green-400">
          <span className="text-black font-bold">TOTAL FACTURADO:</span>
          <span className="text-black text-lg font-bold">{formatearMoneda(totalFinal)}</span>
        </div>
      </div>
    </div>
  );
}

export function ModalDetalleVenta({ 
  venta,
  productos,
  loading,
  onClose,
  onImprimirFacturaIndividual,
  cuenta,
  generandoPDF = false,
  // Props para el modal PDF
  mostrarModalPDF,
  pdfURL,
  nombreArchivo,
  tituloModal,
  subtituloModal,
  onDescargarPDF,
  onCompartirPDF,
  onCerrarModalPDF,
  // Función para ver comprobante
  onVerComprobante,
  // Props para CAE
  onSolicitarCAE,
  solicitandoCAE = false,
  // NUEVA PROP: Función para recargar venta
  onRecargarVenta
}) {
  const [clienteExpandido, setClienteExpandido] = useState(false);
  const [mostrarModalCAE, setMostrarModalCAE] = useState(false);
  const [mostrarEnviar, setMostrarEnviar] = useState(false);
  const [ventaActual, setVentaActual] = useState(venta);

  // Actualizar venta actual cuando cambia la prop
  useEffect(() => {
    setVentaActual(venta);
  }, [venta]);

  if (!ventaActual) return null;

  const toggleClienteExpansion = () => {
    setClienteExpandido(!clienteExpandido);
  };

  const handleCerrarModal = () => {
    onClose();
  };

  const handleVerComprobante = () => {
    if (ventaActual?.comprobante_path && onVerComprobante) {
      console.log(`Ver comprobante de venta ${ventaActual.id}: ${ventaActual.comprobante_path}`);
      onVerComprobante(ventaActual.id, 'venta');
    } else {
      toast.error('No hay comprobante disponible para esta venta');
    }
  };

  const handleVerDetalleCAE = () => {
    setMostrarModalCAE(true);
  };

  // Handler mejorado para solicitar CAE con recarga
  const handleSolicitarCAE = async (ventaId) => {
    if (onSolicitarCAE) {
      await onSolicitarCAE(ventaId);
      
      // Recargar la venta después de solicitar CAE
      if (onRecargarVenta) {
        const ventaActualizada = await onRecargarVenta(ventaId);
        if (ventaActualizada) {
          setVentaActual(ventaActualizada);
          const tipoF = String(ventaActualizada.tipo_f || '').toUpperCase();
          const caeOk = Boolean(ventaActualizada.cae_id) &&
            String(ventaActualizada.cae_resultado || 'A').toUpperCase() === 'A';
          if ((tipoF === 'A' || tipoF === 'B') && caeOk && esFacturaEnviable(ventaActualizada)) {
            const abrir = window.confirm('CAE autorizado. ¿Querés enviar la factura ahora?');
            if (abrir) setMostrarEnviar(true);
          }
        }
      }
    }
  };

  return (
    <>
      <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50 p-2 sm:p-4">
        <div className="bg-white rounded-lg w-full max-w-xs sm:max-w-2xl lg:max-w-4xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto">
          <div className="p-3 sm:p-4 lg:p-6">
            {/* Header */}
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-800">
                Venta #{ventaActual.id}
              </h2>
              <button 
                onClick={onClose}
                className="text-gray-500 hover:text-gray-700 text-xl sm:text-2xl p-1"
              >
                ✕
              </button>
            </div>

            {/* Fecha y Estado */}
            <div className="mb-4">
              <h4 className="text-sm sm:text-lg font-semibold text-gray-700">
                <strong>Fecha:</strong> {formatearFecha(ventaActual.fecha)}
              </h4>
            </div>
            
            {/* Información del Cliente (colapsable) */}
            <InformacionCliente 
              venta={ventaActual} 
              expandido={clienteExpandido}
              onToggleExpansion={toggleClienteExpansion}
            />

            {/* Información Adicional */}
            <InformacionAdicional venta={ventaActual} cuenta={cuenta} />
            
            {/* Sección de productos */}
            <div className="mb-4">
              <h3 className="text-xl font-semibold mb-4 text-gray-800">Productos de la Venta</h3>
              
              <TablaProductos
                productos={productos}
                loading={loading}
              />

              <ResumenTotales productos={productos} venta={ventaActual} />
            </div>
              
            {/* BOTONES DE ACCIÓN MEJORADOS - Todos del mismo tamaño */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              <BotonGenerarPDFUniversal
                onGenerar={onImprimirFacturaIndividual}
                loading={generandoPDF}
                texto={
                  <>
                    <span className="hidden sm:inline">IMPRIMIR FACTURA</span>
                    <span className="sm:hidden">IMPRIMIR</span>
                  </>
                }
                icono="🖨️"
                className="bg-blue-600 hover:bg-blue-700 w-full h-12"
              />

              {esFacturaEnviable(ventaActual) && (
                <button
                  type="button"
                  onClick={() => setMostrarEnviar(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm sm:text-base font-semibold px-4 py-3 rounded-lg transition-colors w-full flex items-center justify-center gap-2 h-12"
                >
                  <span>📨</span>
                  <span>Enviar</span>
                </button>
              )}
              
              <BotonCAE
                venta={ventaActual}
                onSolicitarCAE={handleSolicitarCAE}
                onVerDetalleCAE={handleVerDetalleCAE}
                solicitandoCAE={solicitandoCAE}
              />
              
              <BotonVerComprobante 
                venta={ventaActual}
                onVerComprobante={handleVerComprobante}
              />
              
              <button
                onClick={handleCerrarModal}
                className="bg-gray-600 hover:bg-gray-700 text-white text-sm sm:text-base font-semibold px-4 py-3 rounded-lg transition-colors w-full flex items-center justify-center gap-2 h-12"
              >
                <span>❌</span>
                <span className="hidden sm:inline">CERRAR</span>
                <span className="sm:hidden">SALIR</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal PDF Unificado */}
      <ModalPDFUniversal
        mostrar={mostrarModalPDF}
        pdfURL={pdfURL}
        nombreArchivo={nombreArchivo}
        titulo={tituloModal}
        subtitulo={subtituloModal}
        onDescargar={onDescargarPDF}
        onCompartir={onCompartirPDF}
        onCerrar={onCerrarModalPDF}
        zIndex={70}
      />

      {/* Modal Detalle CAE */}
      <ModalDetalleCAE
        mostrar={mostrarModalCAE}
        venta={ventaActual}
        onCerrar={() => setMostrarModalCAE(false)}
      />

      <EnviarComprobanteSheet
        abierto={mostrarEnviar}
        onCerrar={() => setMostrarEnviar(false)}
        ventaId={ventaActual?.id}
      />
    </>
  );
}