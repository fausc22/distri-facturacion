import Head from 'next/head';
import { useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import toast from '@/components/shared/toast';
import useAuth from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PanelCard } from '@/components/shared/PanelCard';
import { CompraProvider, useCompra } from '@/context/ComprasContext';
import { useComprasUIStore } from '@/stores/comprasUIStore';
import { useRegistrarCompra } from '@/hooks/compra/useRegistrarCompra';
import { useBorradorCompra } from '@/hooks/compra/useBorradorCompra';
import { fetchUltimosCostos, indexarPorProducto } from '@/hooks/compra/useUltimosCostos';
import SelectorProveedores from '@/components/compra/SelectorProveedores';
import SelectorProductosCompra from '@/components/compra/SelectorProductosCompra';
import ProductosCarritoCompra from '@/components/compra/ProductosCarritoCompras';
import { ModalConfirmacionCompraCompleto } from '@/components/compra/ModalConfirmacionCompraCompleto';
import PedidoFormActionBar from '@/components/pedidos/PedidoFormActionBar';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { calcularTotalesCarrito, validarCarrito } from '@/utils/compraCalculo';

function RegistrarCompraContent() {
  const { user } = useAuth();
  const router = useRouter();
  const {
    proveedor,
    productos,
    ivaManual,
    setIvaManual,
    aplicarReferencias,
    restaurarBorrador: restaurarEnStore,
    clearCompra,
  } = useCompra();
  const { registrarCompra, loading } = useRegistrarCompra();
  const { modales, openModal, closeModal } = useComprasUIStore();

  const totales = useMemo(() => calcularTotalesCarrito(productos, ivaManual), [productos, ivaManual]);
  const hayContenido = !!proveedor || productos.length > 0;

  const { borradorPendiente, restaurarBorrador, descartarBorrador } = useBorradorCompra({
    userId: user?.id,
    proveedor,
    productos,
    ivaManual,
    onRestaurar: restaurarEnStore,
  });

  useEffect(() => {
    if (user && user.rol !== 'GERENTE') {
      router.push('/inicio');
    }
  }, [user, router]);

  // Si cambia el proveedor con renglones ya cargados: se refresca la referencia (última compra,
  // ficha) pero NO se pisan los importes que el usuario ya confirmó; se avisa para que los revise.
  const proveedorPrevioRef = useRef(null);
  const productosRef = useRef(productos);
  productosRef.current = productos;
  useEffect(() => {
    const idActual = proveedor?.id ?? null;
    const idPrevio = proveedorPrevioRef.current;
    proveedorPrevioRef.current = idActual;
    if (!idActual || idActual === idPrevio) return;
    const lineas = productosRef.current;
    if (lineas.length === 0) return;
    let cancelado = false;
    fetchUltimosCostos({ proveedorId: idActual, productoIds: lineas.map((p) => p.id) }).then((refs) => {
      if (cancelado || refs.length === 0) return;
      aplicarReferencias(indexarPorProducto(refs));
      if (idPrevio) {
        toast.info('Cambió el proveedor: los costos cargados se mantuvieron. Revíselos antes de confirmar.');
      }
    });
    return () => {
      cancelado = true;
    };
  }, [proveedor?.id, aplicarReferencias]);

  // Aviso nativo si se intenta cerrar la pestaña con una compra a medias.
  const salidaConfirmadaRef = useRef(false);
  useEffect(() => {
    if (!hayContenido) return undefined;
    const handler = (e) => {
      if (salidaConfirmadaRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hayContenido]);

  const handleConfirmarCompra = () => {
    if (!proveedor) {
      toast.error('Debe seleccionar un proveedor');
      return;
    }
    if (productos.length === 0) {
      toast.error('Debe agregar al menos un producto');
      return;
    }
    const problemas = validarCarrito(productos);
    if (problemas.length > 0) {
      toast.error(problemas[0]);
      return;
    }
    openModal('confirmacionCompra');
  };

  const handleRegistrarCompra = async (datosCompra) => {
    const resultado = await registrarCompra(datosCompra);
    if (!resultado.success) return false;

    clearCompra();
    closeModal('confirmacionCompra');
    const id = resultado.data?.compra_id;
    const actualizaciones = resultado.data?.actualizaciones_catalogo?.filter((a) => a.catalogo_actualizado) ?? [];
    if (!resultado.existing) {
      toast.success(
        `Compra registrada${id ? ` (N° ${id})` : ''}${
          actualizaciones.length > 0 ? ` · ${actualizaciones.length} producto(s) con costo/precio actualizado` : ''
        }`
      );
    }
    return true;
  };

  const handleSalir = () => {
    if (hayContenido) {
      openModal('salidaCompra');
    } else {
      salidaConfirmadaRef.current = true;
      window.location.href = '/';
    }
  };

  if (!user || user.rol !== 'GERENTE') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-4">
        <Card className="max-w-md p-8 text-center shadow-lg">
          <CardHeader>
            <CardTitle>Acceso Restringido</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-6 text-muted-foreground">Solo los gerentes pueden registrar compras.</p>
            <Button type="button" onClick={() => router.push('/inicio')}>
              Volver al Inicio
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/30 p-4">
      <Head>
        <title>VERTIMAR | Registrar Compra</title>
        <meta
          name="description"
          content="Registro de compras a proveedores: carga el costo, el nuevo precio de venta y el egreso en una sola operación"
        />
      </Head>

      <Card className="mx-auto w-full max-w-6xl shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">REGISTRAR COMPRA</CardTitle>
          <CardDescription>
            Cargue la mercadería con el costo del proveedor y el nuevo precio de venta. Se actualizan el stock, el
            costo, el precio y el egreso de la cuenta en la misma operación.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {borradorPendiente && (
            <div className="mb-4 flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span>
                Hay una compra sin terminar
                {borradorPendiente.proveedor?.nombre ? ` de ${borradorPendiente.proveedor.nombre}` : ''} (
                {borradorPendiente.productos?.length || 0} producto(s)).
              </span>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={restaurarBorrador}>
                  Retomar
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={descartarBorrador}>
                  Descartar
                </Button>
              </div>
            </div>
          )}

          <div className="mb-6 flex flex-col gap-6 md:flex-row">
            <PanelCard title="Proveedor" className="flex-1">
              <SelectorProveedores />
            </PanelCard>
            <PanelCard title="Agregar producto" className="flex-1">
              <SelectorProductosCompra />
            </PanelCard>
          </div>

          <PanelCard title="Productos de la compra">
            <ProductosCarritoCompra />
          </PanelCard>

          <PedidoFormActionBar
            totalProductos={productos.length}
            subtotal={totales.subtotal}
            totalIva={totales.iva}
            total={totales.total}
            primaryLabel="Revisar y confirmar"
            secondaryLabel="Volver al Menú"
            onPrimary={handleConfirmarCompra}
            onSecondary={handleSalir}
            loading={loading}
          />
        </CardContent>
      </Card>

      {modales.confirmacionCompra && (
        <ModalConfirmacionCompraCompleto
          mostrar
          proveedor={proveedor}
          productos={productos}
          ivaManual={ivaManual}
          onIvaManualChange={setIvaManual}
          onConfirmarCompra={handleRegistrarCompra}
          userId={user?.id}
          onClose={() => closeModal('confirmacionCompra')}
          loading={loading}
        />
      )}

      <ConfirmModal
        open={modales.salidaCompra}
        onOpenChange={(open) => !open && closeModal('salidaCompra')}
        title="¿Estás seguro que deseas salir?"
        description="La compra quedará guardada como borrador por 24 horas en este dispositivo."
        confirmLabel="Sí, Salir"
        cancelLabel="No, Cancelar"
        variant="danger"
        onConfirm={() => {
          salidaConfirmadaRef.current = true;
          window.location.href = '/';
        }}
      />
    </div>
  );
}

export default function RegistrarCompra() {
  return (
    <CompraProvider>
      <RegistrarCompraContent />
    </CompraProvider>
  );
}
