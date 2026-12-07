import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { axiosAuth } from '../../utils/apiClient';
import { useGenerarPDFUniversal } from '../shared/useGenerarPDFUniversal';
import { armarSolicitudFletes } from '../../utils/periodoFletes';

export function useGenerarListados() {
  // Hook unificado para PDFs
  const {
    loading: loadingPDF,
    pdfURL,
    mostrarModalPDF,
    nombreArchivo,
    tituloModal,
    subtituloModal,
    generarPDF,
    descargarPDF,
    compartirPDF,
    cerrarModalPDF
  } = useGenerarPDFUniversal();

  // Generar PDF del Libro IVA
  const generarPdfLibroIva = async (mes, anio) => {
    if (!mes || !anio) {
      toast.error('Debe seleccionar mes y año.');
      return false;
    }

    // Función que realizará la llamada a la API
    const apiCall = () => axiosAuth({
      url: `/listados/generarpdf-libro-iva`,
      method: 'POST',
      data: { mes, anio },
      responseType: 'blob'
    });

    // Configuración para el modal
    const mesesNombres = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const mesNombre = mesesNombres[mes - 1];

    const configuracion = {
      nombreArchivo: `Libro_IVA_${mesNombre}_${anio}.pdf`,
      titulo: 'Libro IVA Generado',
      subtitulo: `Libro IVA - ${mesNombre} ${anio}`,
      mensajeExito: 'Libro IVA generado con éxito',
      mensajeError: 'Error al generar el Libro IVA'
    };

    return await generarPDF(apiCall, configuracion);
  };

  // Listado de fletes: un año y un rango de meses dentro de ese año (mismo mes = solo ese mes).
  const generarPdfReporteFletes = async (periodo) => {
    const solicitud = armarSolicitudFletes(periodo || {});
    if (solicitud.error) {
      toast.error(solicitud.error);
      return false;
    }

    const apiCall = async () => {
      const response = await axiosAuth({
        url: `/listados/generarpdf-reporte-fletes`,
        method: 'POST',
        data: solicitud.data,
        responseType: 'blob'
      });

      // Un servidor sin la versión nueva solo emite el primer mes: no se entrega ese PDF como si fuera el pedido.
      if (solicitud.multiple && !response.headers?.['x-listado-fletes-version']) {
        const mensaje = 'El servidor todavía no tiene la versión nueva del listado de fletes (puede estar terminando de desplegarse). Esperá unos minutos y volvé a intentar, o emití un mes a la vez.';
        const error = new Error(mensaje);
        error.response = { data: new Blob([JSON.stringify({ error: mensaje })], { type: 'application/json' }) };
        throw error;
      }
      return response;
    };

    const configuracion = {
      nombreArchivo: solicitud.nombreArchivo,
      titulo: 'Listado de Fletes Generado',
      subtitulo: `Listado de Fletes - ${solicitud.etiqueta}`,
      mensajeError: 'Error al generar el listado de fletes'
    };

    return await generarPDF(apiCall, configuracion);
  };

  // Generar PDF de Lista de Precios (con filtro de categorías)
  const generarPdfListaPrecios = async (categorias = []) => {
    // Función que realizará la llamada a la API
    const apiCall = () => axiosAuth({
      url: `/listados/generarpdf-lista-precios`,
      method: 'POST',
      data: { categorias },
      responseType: 'blob'
    });

    // Configuración para el modal
    const configuracion = {
      nombreArchivo: `Lista_Precios_${new Date().toISOString().split('T')[0]}.pdf`,
      titulo: 'Lista de Precios Generada',
      subtitulo: categorias.length > 0
        ? `Lista de precios - ${categorias.length} categoría(s) seleccionada(s)`
        : 'Lista de precios - Todas las categorías',
      mensajeExito: 'Lista de precios generada con éxito',
      mensajeError: 'Error al generar la lista de precios'
    };

    return await generarPDF(apiCall, configuracion);
  };

  // Generar PDF de Listado de Vendedores
  const generarPdfListadoVendedores = async (vendedorId, mes, anio) => {
    if (!vendedorId || !mes || !anio) {
      toast.error('Debe seleccionar vendedor, mes y año.');
      return false;
    }

    // Función que realizará la llamada a la API
    const apiCall = () => axiosAuth({
      url: `/listados/generarpdf-listado-vendedores`,
      method: 'POST',
      data: { vendedorId, mes, anio },
      responseType: 'blob'
    });

    // Configuración para el modal
    const mesesNombres = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const mesNombre = mesesNombres[mes - 1];

    const configuracion = {
      nombreArchivo: `Listado_Vendedores_${mesNombre}_${anio}.pdf`,
      titulo: 'Listado de Vendedores Generado',
      subtitulo: `Listado de Vendedores - ${mesNombre} ${anio}`,
      mensajeExito: 'Listado de Vendedores generado con éxito',
      mensajeError: 'Error al generar el Listado de Vendedores'
    };

    return await generarPDF(apiCall, configuracion);
  };

  return {
    loading: loadingPDF,
    pdfURL,
    mostrarModalPDF,
    nombreArchivo,
    tituloModal,
    subtituloModal,
    generarPdfLibroIva,
    generarPdfReporteFletes,
    generarPdfListaPrecios,
    generarPdfListadoVendedores,
    descargarPDF,
    compartirPDF,
    cerrarModalPDF
  };
}
