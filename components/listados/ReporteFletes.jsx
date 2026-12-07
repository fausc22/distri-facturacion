import toast from '@/components/shared/toast';
import { useGenerarListados } from '../../hooks/listados/useGenerarListados';
import { ModalPDFUniversal } from '../../components/shared/ModalPDFUniversal';
import { PanelCard } from '@/components/shared/PanelCard';
import { Button } from '@/components/ui/button';
import { MonthYearPicker } from '@/components/shared/MonthYearPicker';
import { useListadosUIStore } from '@/stores/listadosUIStore';

export default function ReporteFletes() {
  const {
    loading,
    generarPdfReporteFletes,
    pdfURL,
    mostrarModalPDF,
    nombreArchivo,
    tituloModal,
    subtituloModal,
    descargarPDF,
    compartirPDF,
    cerrarModalPDF,
  } = useGenerarListados();

  const { fletes, setFletes } = useListadosUIStore();

  const handleGenerar = () => {
    if (!fletes.mesDesde || !fletes.anioDesde || !fletes.mesHasta || !fletes.anioHasta) {
      toast.error('Debe seleccionar el mes de inicio y el mes de fin');
      return;
    }
    generarPdfReporteFletes(fletes);
  };

  return (
    <PanelCard
      title="LISTADO DE FLETES"
      description="Facturas, notas de débito y notas de crédito con flete. Cada fila es un comprobante y los importes son solo del flete."
    >
      <div className="space-y-4">
        <MonthYearPicker
          mes={fletes.mesDesde}
          anio={fletes.anioDesde}
          onMesChange={(mesDesde) => setFletes({ mesDesde })}
          onAnioChange={(anioDesde) => setFletes({ anioDesde })}
          mesLabel="Mes desde"
          anioLabel="Año desde"
          disabled={loading}
        />
        <MonthYearPicker
          mes={fletes.mesHasta}
          anio={fletes.anioHasta}
          onMesChange={(mesHasta) => setFletes({ mesHasta })}
          onAnioChange={(anioHasta) => setFletes({ anioHasta })}
          mesLabel="Mes hasta"
          anioLabel="Año hasta"
          disabled={loading}
        />

        <Button className="w-full" onClick={handleGenerar} disabled={loading}>
          {loading ? 'Generando...' : 'Generar listado de fletes'}
        </Button>
      </div>

      <ModalPDFUniversal
        mostrar={mostrarModalPDF}
        pdfURL={pdfURL}
        nombreArchivo={nombreArchivo}
        titulo={tituloModal}
        subtitulo={subtituloModal}
        onDescargar={descargarPDF}
        onCompartir={compartirPDF}
        onCerrar={cerrarModalPDF}
        zIndex={70}
      />
    </PanelCard>
  );
}
