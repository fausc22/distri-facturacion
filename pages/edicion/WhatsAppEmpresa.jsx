import { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import useAuth from '../../hooks/useAuth';
import { axiosAuth } from '../../utils/apiClient';
import { toast } from 'react-hot-toast';

export default function WhatsAppEmpresaPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [telefono, setTelefono] = useState('');
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generando, setGenerando] = useState(false);

  useEffect(() => {
    if (!authLoading && user && user.rol !== 'GERENTE') {
      router.replace('/inicio');
    }
  }, [user, authLoading, router]);

  const cargarEstado = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosAuth.get('/envio-comprobante/whatsapp/estado');
      setStatus(res.data);
      if (res.data?.pairingPhone) {
        const p = String(res.data.pairingPhone);
        setTelefono((prev) => {
          if (prev) return prev;
          return p.startsWith('549') && p.length === 13 ? p.slice(3) : p;
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo leer el estado');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.rol === 'GERENTE') cargarEstado();
  }, [user?.rol, cargarEstado]);

  useEffect(() => {
    if (!status?.pairingCode || status?.connected) return undefined;
    const t = setInterval(cargarEstado, 4000);
    return () => clearInterval(t);
  }, [status?.pairingCode, status?.connected, cargarEstado]);

  const generarCodigo = async () => {
    setGenerando(true);
    try {
      const res = await axiosAuth.post('/envio-comprobante/whatsapp/vincular', { telefono });
      if (res.data?.success) {
        setStatus(res.data);
        if (res.data.pairingCode) {
          toast.success('Código generado — leelo a quien tenga el teléfono');
        } else if (res.data.connected) {
          toast.success('WhatsApp ya está vinculado');
        }
      } else {
        toast.error(res.data?.message || 'No se pudo generar');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al generar código');
    } finally {
      setGenerando(false);
      await cargarEstado();
    }
  };

  const desconectar = async () => {
    if (!window.confirm('¿Desvincular el WhatsApp de la empresa?')) return;
    try {
      const res = await axiosAuth.post('/envio-comprobante/whatsapp/desconectar');
      setStatus(res.data);
      toast.success('Sesión desvinculada');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al desconectar');
    }
  };

  if (authLoading || !user || user.rol !== 'GERENTE') {
    return (
      <div className="p-6 text-gray-500">Cargando…</div>
    );
  }

  const code = status?.pairingCode;

  return (
    <>
      <Head>
        <title>WhatsApp empresa | Vertimar</title>
      </Head>
      <div className="max-w-lg mx-auto p-4 sm:p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">WhatsApp de la empresa</h1>
        <p className="text-sm text-gray-600 mb-6">
          Vinculá el celular que va a enviar las facturas. La persona del teléfono no entra al ERP:
          le dictás el código de 8 dígitos.
        </p>

        <div className={`rounded-xl border px-4 py-3 mb-4 text-sm ${
          status?.connected
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}>
          {loading && !status && 'Consultando…'}
          {status?.connected && 'Conectado — listo para enviar facturas'}
          {!status?.connected && status && `Estado: ${status.status || 'desconectado'}`}
          {status?.error && (
            <div className="mt-1 text-xs opacity-80">{status.error}</div>
          )}
        </div>

        <label className="block text-sm mb-4">
          <span className="font-medium text-gray-700">Celular de la empresa</span>
          <input
            type="tel"
            inputMode="numeric"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="2302651250"
            className="mt-1 w-full border rounded-lg px-3 py-3 text-base"
            disabled={Boolean(status?.connected)}
          />
          <span className="text-xs text-gray-500 mt-1 block">
            10 dígitos, sin 0 ni 15 (ej. 2302651250)
          </span>
        </label>

        {!status?.connected && (
          <button
            type="button"
            onClick={generarCodigo}
            disabled={generando || !telefono.trim()}
            className="w-full h-12 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold disabled:opacity-50 mb-4"
          >
            {generando ? 'Generando…' : 'Generar código'}
          </button>
        )}

        {code && !status?.connected && (
          <div className="rounded-2xl border-2 border-green-400 bg-green-50 p-6 text-center mb-4">
            <p className="text-sm text-green-800 mb-2">Código para vincular</p>
            <p className="text-4xl sm:text-5xl font-mono font-bold tracking-widest text-green-900 select-all">
              {code}
            </p>
            <ol className="text-left text-sm text-green-900 mt-4 space-y-1 list-decimal list-inside">
              <li>En el teléfono: WhatsApp → Ajustes → Dispositivos vinculados</li>
              <li>Vincular dispositivo → Vincular con número de teléfono</li>
              <li>Tipeá este código antes de que se venza</li>
            </ol>
          </div>
        )}

        {status?.connected && (
          <button
            type="button"
            onClick={desconectar}
            className="w-full h-11 rounded-xl border border-red-300 text-red-700 font-medium hover:bg-red-50"
          >
            Desvincular
          </button>
        )}

        <button
          type="button"
          onClick={cargarEstado}
          className="mt-3 w-full h-10 text-sm text-gray-600 underline"
        >
          Actualizar estado
        </button>
      </div>
    </>
  );
}
