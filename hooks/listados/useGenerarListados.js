import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { axiosAuth } from '../../utils/apiClient';
import { useGenerarPDFUniversal } from '../shared/useGenerarPDFUniversal';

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

  // Listado de fletes entre dos meses, inclusive.
  const generarPdfReporteFletes = async ({ mesDesde, anioDesde, mesHasta, anioHasta }) => {
    const desde = parseInt(mesDesde, 10);
    const anioD = parseInt(anioDesde, 10);
    const hasta = parseInt(mesHasta, 10);
    const anioH = parseInt(anioHasta, 10);

    if (!desde || !anioD || !hasta || !anioH) {
      toast.error('Debe seleccionar el mes de inicio y el mes de fin.');
      return false;
    }

    const indiceDesde = anioD * 12 + desde;
    const indiceHasta = anioH * 12 + hasta;
    if (indiceHasta < indiceDesde) {
      toast.error('El mes final es anterior al mes inicial.');
      return false;
    }
    if (indiceHasta - indiceDesde + 1 > 12) {
      toast.error('El período no puede superar 12 meses.');
      return false;
    }

    const mesesNombres = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const etiqueta = indiceDesde === indiceHasta
      ? `${mesesNombres[desde - 1]} ${anioD}`
      : `${mesesNombres[desde - 1]} ${anioD} a ${mesesNombres[hasta - 1]} ${anioH}`;

    const apiCall = () => axiosAuth({
      url: `/listados/generarpdf-reporte-fletes`,
      method: 'POST',
      data: {
        mes: desde,
        anio: anioD,
        mesDesde: desde,
        anioDesde: anioD,
        mesHasta: hasta,
        anioHasta: anioH
      },
      responseType: 'blob'
    });

    const configuracion = {
      nombreArchivo: `Listado_Fletes_${anioD}-${String(desde).padStart(2, '0')}_a_${anioH}-${String(hasta).padStart(2, '0')}.pdf`,
      titulo: 'Listado de Fletes Generado',
      subtitulo: `Listado de Fletes - ${etiqueta}`,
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
