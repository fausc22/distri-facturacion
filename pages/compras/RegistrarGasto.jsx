import Head from 'next/head';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import toast from '@/components/shared/toast';
import useAuth from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GastoProvider, useGasto } from '@/context/GastosContext';
import { useGastosHybrid } from '@/hooks/gastos/useGastosHybrid';
import GastosPendientesPanel from '@/components/gastos/GastosPendientesPanel';
import { useCategoriasGasto } from '@/hooks/gastos/useCategoriasGasto';
import { useCuentasGasto } from '@/hooks/gastos/useCuentasGasto';
import { usePreferenciasGasto } from '@/hooks/gastos/usePreferenciasGasto';
import FormularioGasto from '@/components/gastos/FormularioGasto';
import { ModalConfirmacionGasto } from '@/components/gastos/ModalesConfirmacionGasto';
import PedidoFormActionBar from '@/components/pedidos/PedidoFormActionBar';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { formatearMoneda } from '@/utils/formatearMoneda';
import { parseMontoGasto, validarGastoLocal } from '@/utils/gastoHelpers';

function RegistrarGastoContent() {
  const { user } = useAuth();
  const router = useRouter();
  const puedeRegistrarGastos = ['GERENTE', 'VENDEDOR'].includes(user?.rol);
  const esGerente = user?.rol === 'GERENTE';

  const {
    formData,
    setFormData,
    resetForm,
    obtenerArchivo,
    hayArchivo,
    hasUnsavedData,
    getArchivoInfo,
    modales,
    openModal,
    closeModal,
  } = useGasto();

  const { registrar, loading, offline } = useGastosHybrid(user?.id);
  const enModoOffline = offline.isPWA && offline.modoOffline;
  const { categorias } = useCategoriasGasto(puedeRegistrarGastos);
  const { cuentas, loadingCuentas } = useCuentasGasto(puedeRegistrarGastos);
  const { leerPreferencias, guardarPreferencias } = usePreferenciasGasto(user?.id);
  const [mostrarErrores, setMostrarErrores] = useState(false);

  useEffect(() => {
    if (user && !puedeRegistrarGastos) router.push('/inicio');
  }, [user, puedeRegistrarGastos, router]);

  // Última cuenta y forma de pago usadas: se precargan solo si siguen siendo válidas.
  const prefsAplicadasRef = useRef(false);
  useEffect(() => {
    if (!user?.id || cuentas.length === 0 || prefsAplicadasRef.current) return;
    prefsAplicadasRef.current = true;
    const prefs = leerPreferencias();
    const parche = {};
    if (!formData.cuentaId && prefs.cuentaId && cuentas.some((c) => String(c.id) === prefs.cuentaId)) {
      parche.cuentaId = prefs.cuentaId;
    }
    if (!formData.formaPago && prefs.formaPago) parche.formaPago = prefs.formaPago;
    if (Object.keys(parche).length > 0) setFormData(parche);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, cuentas]);

  const validacion = useMemo(() => validarGastoLocal(formData), [formData]);
  const errores = mostrarErrores ? validacion.errores : {};

  const cuentaNombre = cuentas.find((c) => String(c.id) === String(formData.cuentaId))?.nombre;
  const archivoInfo = getArchivoInfo();
  const resumen = {
    descripcion: formData.descripcion,
    montoFormateado: formatearMoneda(parseMontoGasto(formData.monto)),
    formaPago: formData.formaPago,
    cuentaNombre,
    observaciones: formData.observaciones?.trim() || '',
    tieneComprobante: hayArchivo(),
    nombreComprobante: archivoInfo?.nombre || null,
  };

  const handleConfirmarGasto = () => {
    if (!validacion.valido) {
      setMostrarErrores(true);
      toast.error(Object.values(validacion.errores)[0]);
      return;
    }
    openModal('confirmacion');
  };

  const handleRegistrarGasto = async () => {
    const resultado = await registrar(formData, obtenerArchivo(), { cuentaNombre });
    if (!resultado.success) return;

    guardarPreferencias({ cuentaId: formData.cuentaId, formaPago: formData.formaPago });
    const { cuentaId, formaPago } = formData;
    resetForm();
    // El siguiente gasto casi siempre sale de la misma cuenta y con el mismo medio de pago.
    setFormData({ cuentaId, formaPago });
    setMostrarErrores(false);
    closeModal('confirmacion');
  };

  const handleSalir = () => {
    if (hasUnsavedData()) {
      openModal('salida');
    } else {
      window.location.href = '/';
    }
  };

  if (!user || !puedeRegistrarGastos) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-4">
        <Card className="max-w-md p-8 text-center shadow-lg">
          <CardHeader>
            <CardTitle>Acceso Restringido</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-6 text-muted-foreground">No tenés permisos para registrar gastos.</p>
            <Button type="button" onClick={() => router.push('/inicio')}>
              Volver al Inicio
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/30 p-3 sm:p-4">
      <Head>
        <title>VERTIMAR | Registrar Gasto</title>
        <meta name="description" content="Registro rápido de gastos VERTIMAR" />
      </Head>

      <Card className="mx-auto w-full max-w-xl shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">REGISTRAR GASTO</CardTitle>
          <CardDescription>Cargalo apenas lo pagás: categoría, monto y de qué cuenta salió.</CardDescription>
        </CardHeader>
        <CardContent>
          {enModoOffline && (
            <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              📴 Sin conexión: los gastos se guardan en este teléfono y se envían solos cuando vuelva la señal.
            </div>
          )}
          <GastosPendientesPanel offline={offline} className="mb-4" />

          <FormularioGasto
            categorias={categorias}
            cuentas={cuentas}
            loadingCuentas={loadingCuentas}
            mostrarSaldos={esGerente && !enModoOffline}
            errores={errores}
          />

          <PedidoFormActionBar
            showTotalsDetail={false}
            variant={enModoOffline ? 'offline' : 'default'}
            primaryLabel={enModoOffline ? 'Guardar en el teléfono' : 'Registrar gasto'}
            secondaryLabel="Volver al Menú"
            onPrimary={handleConfirmarGasto}
            onSecondary={handleSalir}
            loading={loading}
          />
        </CardContent>
      </Card>

      {modales.confirmacion && (
        <ModalConfirmacionGasto
          mostrar
          resumen={resumen}
          onConfirmar={handleRegistrarGasto}
          onCancelar={() => closeModal('confirmacion')}
          loading={loading}
          modoOffline={enModoOffline}
        />
      )}

      <ConfirmModal
        open={modales.salida}
        onOpenChange={(open) => !open && closeModal('salida')}
        title="¿Salir sin guardar?"
        description="Si sale ahora, se perderán los datos ingresados y el comprobante seleccionado."
        confirmLabel="Sí, Salir sin Guardar"
        cancelLabel="Continuar Editando"
        variant="danger"
        onConfirm={() => {
          window.location.href = '/';
        }}
      />
    </div>
  );
}

export default function RegistrarGasto() {
  return (
    <GastoProvider>
      <RegistrarGastoContent />
    </GastoProvider>
  );
}
