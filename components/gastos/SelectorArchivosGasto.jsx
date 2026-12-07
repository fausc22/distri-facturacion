import toast from '@/components/shared/toast';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useGasto } from '@/context/GastosContext';

/** Comprobante opcional: foto del ticket o PDF. Se sube después de registrar el gasto. */
export default function SelectorArchivosGasto() {
  const { formData, handleArchivoChange, hayArchivo, getArchivoInfo, limpiarArchivo } = useGasto();

  const archivoInfo = getArchivoInfo();
  const preview = formData.archivoPreview;

  const onChange = (e) => {
    const resultado = handleArchivoChange(e);
    if (resultado && resultado.valido === false) {
      toast.error(resultado.mensaje);
      e.target.value = '';
    }
  };

  return (
    <div>
      <Label htmlFor="comprobante">Comprobante (foto o archivo)</Label>
      <input
        id="comprobante"
        name="comprobante"
        type="file"
        onChange={onChange}
        accept="image/*,.pdf,.doc,.docx"
        className="mt-2 block w-full text-sm file:mr-3 file:min-h-[44px] file:rounded-md file:border file:border-input file:bg-background file:px-4 file:text-sm"
      />
      <p className="mt-1 text-xs text-muted-foreground">JPG, PNG, PDF, DOC o DOCX. Máximo 10MB.</p>

      {hayArchivo() && archivoInfo && (
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          {preview ? (
            <img src={preview} alt="Vista previa del comprobante" className="h-14 w-14 rounded border object-cover" />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded border bg-muted text-xs">Archivo</div>
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium text-emerald-900">{archivoInfo.nombre}</p>
            <p className="text-xs text-emerald-700">{archivoInfo.tamaño}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={limpiarArchivo}>
            Quitar
          </Button>
        </div>
      )}
    </div>
  );
}
