import toast from '@/components/shared/toast';
import { useGenerarListados } from '../../hooks/listados/useGenerarListados';
import { ModalPDFUniversal } from '../../components/shared/ModalPDFUniversal';
import { PanelCard } from '@/components/shared/PanelCard';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MESES, getAniosOptions } from '@/components/shared/MonthYearPicker';
import { useListadosUIStore } from '@/stores/listadosUIStore';
import { ajustarMesHasta, descripcionPeriodoFletes } from '../../utils/periodoFletes';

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
  const anios = getAniosOptions(6);

  const mesDesdeNum = parseInt(fletes.mesDesde, 10) || 1;
  const mesesHasta = MESES.filter((m) => parseInt(m.value, 10) >= mesDesdeNum);
  const resumenPeriodo = descripcionPeriodoFletes(fletes);

  const cambiarMesDesde = (mesDesde) => {
    setFletes({ mesDesde, mesHasta: ajustarMesHasta(mesDesde, fletes.mesHasta) });
  };

  const handleGenerar = () => {
    if (!fletes.anio || !fletes.mesDesde || !fletes.mesHasta) {
      toast.error('Seleccioná el año, el mes desde y el mes hasta');
      return;
    }
    generarPdfReporteFletes(fletes);
  };

  return (
    <PanelCard
      title="LISTADO DE FLETES"
      description="Elegí el año y el rango de meses. Si el mes desde y el mes hasta son el mismo, se emite solo ese mes."
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Año</Label>
            <Select
              value={fletes.anio || ''}
              onValueChange={(anio) => setFletes({ anio })}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccione un año" />
              </SelectTrigger>
              <SelectContent>
                {anios.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Mes desde</Label>
            <Select
              value={fletes.mesDesde || ''}
              onValueChange={cambiarMesDesde}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccione un mes" />
              </SelectTrigger>
              <SelectContent>
                {MESES.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Mes hasta</Label>
            <Select
              value={fletes.mesHasta || ''}
              onValueChange={(mesHasta) => setFletes({ mesHasta })}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccione un mes" />
              </SelectTrigger>
              <SelectContent>
                {mesesHasta.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {resumenPeriodo && (
          <p className="rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground">
            Se emitirá: <span className="font-medium text-foreground">{resumenPeriodo}</span>
          </p>
        )}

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
