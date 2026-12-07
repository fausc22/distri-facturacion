import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import { FiX, FiMenu, FiWifi, FiWifiOff } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { getAppMode } from '../utils/offlineManager';
import { useConnectionContext } from '../context/ConnectionContext';
import { LinkGuard } from './OfflineGuard';
import { Z_INDEX } from '../constants/zIndex';

function AppHeader() {
  const [showMenu, setShowMenu] = useState(false);
  const [role, setRole] = useState(null);
  const [empleado, setEmpleado] = useState(null);
  const [openSubMenu, setOpenSubMenu] = useState(null);
  const [isPWALocal, setIsPWALocal] = useState(false);
  const router = useRouter();

  // ✅ CONEXIÓN CENTRALIZADA - Única fuente de verdad
  const { modoOffline, isPWA } = useConnectionContext();

  // ✅ NAVEGACIÓN CON VERIFICACIÓN DE CONEXIÓN
  const handleNavigationWithCheck = async (href) => {
    // Rutas que siempre están disponibles (registrar pedido funciona offline)
    const alwaysAvailableRoutes = [
      '/ventas/RegistrarPedido',
      '/ventas/HistorialPedidosOffline',
      '/compras/RegistrarGasto', // el gasto se guarda en el teléfono y se envía al volver la señal
      '/inicio',
      '/login',
      '/'
    ];
    
    // Cerrar menús inmediatamente
    setShowMenu(false);
    setOpenSubMenu(null);
    
    if (alwaysAvailableRoutes.includes(href)) {
      // Navegación directa para rutas siempre disponibles
      console.log(`🔄 Navegación directa a: ${href}`);
      
      try {
        await router.push(href);
        console.log('✅ Navegación exitosa');
      } catch (error) {
        console.log('⚠️ Router falló, forzando navegación directa...');
        window.location.href = href;
      }
      
    } else {
      // Para otras rutas, verificar si estamos en modo offline
      if (isPWA && modoOffline) {
        console.log(`📴 Modo offline activo, bloqueando navegación a: ${href}`);
        toast('📴 Esta sección requiere conexión a internet', {
          duration: 3000,
          icon: '📴',
          style: {
            background: '#f59e0b',
            color: '#fff',
          },
        });
        return;
      }
      
      // Si hay conexión, navegar
      console.log(`🌐 Navegando a: ${href}`);
      try {
        await router.push(href);
      } catch (error) {
        console.log('⚠️ Error navegando, usando navegación directa');
        window.location.href = href;
      }
    }
  };

  // Componente MenuLink
  const MenuLink = ({ href, className, children, requiresOnline = false }) => {
    const handleClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      handleNavigationWithCheck(href);
    };

    // Determinar si mostrar como deshabilitado
    const shouldDisable = isPWA && requiresOnline && modoOffline;

    return (
      <a 
        href="#" 
        className={`${className} ${
          shouldDisable 
            ? 'opacity-60 cursor-not-allowed text-gray-400' 
            : 'hover:bg-gray-100'
        }`}
        onClick={shouldDisable ? (e) => e.preventDefault() : handleClick}
        onTouchStart={(e) => e.preventDefault()}
        title={shouldDisable ? "Requiere conexión a internet" : ""}
      >
        <span className="flex items-center gap-2">
          {children}
          {shouldDisable && <span className="text-xs">🔒</span>}
        </span>
      </a>
    );
  };

  useEffect(() => {
    // Obtener rol y datos del empleado
    const roleFromStorage = localStorage.getItem("role");
    const empleadoFromStorage = localStorage.getItem("empleado");
    
    setRole(roleFromStorage);
    setIsPWALocal(getAppMode() === 'pwa');
    
    if (empleadoFromStorage) {
      try {
        const empleadoData = JSON.parse(empleadoFromStorage);
        setEmpleado(empleadoData);
      } catch (error) {
        console.error('Error parsing empleado data:', error);
        setEmpleado(null);
      }
    }
  }, []);

  useEffect(() => {
    const handleRouteChange = () => {
      setShowMenu(false);
      setOpenSubMenu(null);
    };

    router.events.on('routeChangeStart', handleRouteChange);

    return () => {
      router.events.off('routeChangeStart', handleRouteChange);
    };
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("role");
    localStorage.removeItem("token");
    localStorage.removeItem("empleado");
    
    setRole(null);
    setEmpleado(null);
    
    router.push("/");
  };

  const toggleMenu = () => {
    setShowMenu(!showMenu);
    setOpenSubMenu(null);
  };

  const toggleSubMenu = (menuName) => {
    setOpenSubMenu(openSubMenu === menuName ? null : menuName);
  };

  const handleManualAppUpdate = async () => {
    try {
      if (typeof window === 'undefined') return;
      if (typeof window.__forcePwaUpdate !== 'function') {
        toast('ℹ️ Actualización manual no disponible', {
          duration: 2500,
          icon: 'ℹ️',
        });
        return;
      }
      await window.__forcePwaUpdate();
    } catch (error) {
      toast.error('❌ No se pudo iniciar la actualización');
    }
  };

  const getUserName = () => {
    if (empleado?.nombre) {
      return `${empleado.nombre} ${empleado.apellido || ''}`.trim();
    }
    return 'Usuario';
  };

  // Variantes de animación
  const subMenuVariants = {
    open: { opacity: 1, y: 0, display: 'block' },
    closed: { opacity: 0, y: -10, display: 'none' },
  };

  const logoVariants = {
    hover: { scale: 1.1 },
    tap: { scale: 0.9 },
  };

  const menuItemVariants = {
    hover: { scale: 1.05, transition: { duration: 0.2 } },
    tap: { scale: 0.95 },
  };

  const logoutVariants = {
    hover: { scale: 1.1, backgroundColor: 'rgba(255, 0, 0, 0.2)' },
    tap: { scale: 0.9 },
  };

  // ✅ DETERMINAR TEMA SEGÚN CONECTIVIDAD - Usa ConnectionContext
  const getNavbarTheme = () => {
    if (!isPWA) return 'bg-brand';
    return modoOffline ? 'bg-offline' : 'bg-brand';
  };

  // ✅ OBTENER ESTILO DE MENÚ SEGÚN DISPONIBILIDAD OFFLINE
  const getMenuItemStyle = (requiresOnline = false) => {
    if (!isPWA) {
      return "text-white focus:outline-none font-bold";
    }
    
    if (!modoOffline) {
      return "text-white focus:outline-none font-bold";
    }
    
    if (requiresOnline) {
      return "text-orange-200 focus:outline-none font-bold opacity-60 cursor-not-allowed";
    }
    
    return "text-white focus:outline-none font-bold";
  };

  // ✅ Determinar estado de conexión para mostrar
  const isOnlineDisplay = !modoOffline;

  return (
    <>
      <nav
        className={`${getNavbarTheme()} text-white py-4 sticky top-0 transition-colors duration-300`}
        style={{ zIndex: Z_INDEX.HEADER_STICKY }}
      >
        <div className="container mx-auto flex justify-between items-center">
          {/* Logo */}
          <motion.div
            variants={logoVariants}
            whileHover="hover"
            whileTap="tap"
          >
            <Link href="/" className="text-xl sm:text-3xl font-bold">
              VERTIMAR SRL
            </Link>
          </motion.div>

          {/* ✅ INDICADOR DE CONECTIVIDAD - Usa ConnectionContext */}
          {isPWA && (
            <div className="flex items-center gap-2 bg-black bg-opacity-20 px-3 py-1 rounded-full">
              {isOnlineDisplay ? (
                <>
                  <FiWifi className="text-green-300" size={16} />
                  <span className="text-green-300 text-sm font-medium">ONLINE</span>
                </>
              ) : (
                <>
                  <FiWifiOff className="text-orange-300" size={16} />
                  <span className="text-orange-300 text-sm font-medium">OFFLINE</span>
                </>
              )}
            </div>
          )}

          {/* Menú para pantallas pequeñas */}
          <div className="sm:hidden ml-auto">
            <motion.button onClick={toggleMenu} className="text-white focus:outline-none">
              {showMenu ? <FiX size={24} /> : <FiMenu size={24} />}
            </motion.button>
          </div>

          {/* Menú para pantallas grandes */}
          <div className="hidden sm:flex flex-grow justify-center space-x-6 items-center">
            {/* VENTAS - SIEMPRE DISPONIBLE (RegistrarPedido funciona offline) */}
            {(role === 'GERENTE' || role === 'VENDEDOR') && (
              <motion.div className="relative" variants={menuItemVariants} whileHover="hover" whileTap="tap">
                <button 
                  onClick={() => toggleSubMenu('ventas')} 
                  className={getMenuItemStyle(false)}
                  disabled={false}
                >
                  VENTAS
                </button>
                <motion.div
                  className="absolute top-full left-0 bg-white text-black shadow-md rounded-md p-2 mt-1 origin-top transition duration-200 ease-in-out"
                  variants={subMenuVariants}
                  initial="closed"
                  animate={openSubMenu === 'ventas' ? 'open' : 'closed'}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  style={{ minWidth: '200px' }}
                >
                  <MenuLink 
                    href="/ventas/RegistrarPedido" 
                    className="block py-2 px-4 text-sm whitespace-nowrap"
                    requiresOnline={false}
                  >
                    Registrar Pedido 
                  </MenuLink>
                  <MenuLink 
                    href="/ventas/HistorialPedidos" 
                    className="block py-2 px-4 text-sm whitespace-nowrap border-b border-black-200"
                    requiresOnline={true}
                  >
                    Modificar Nota de Pedido
                  </MenuLink>
                  
                  {(role === 'GERENTE') && (
                    <>
                    <MenuLink 
                        href="/ventas/VentaDirecta" 
                        className="block py-2 px-4 text-sm whitespace-nowrap"
                        requiresOnline={true}
                      >
                        Venta Directa
                      </MenuLink>
                      <MenuLink 
                        href="/ventas/Facturacion" 
                        className="block py-2 px-4 text-sm whitespace-nowrap mt-1 border-b border-black-200"
                        requiresOnline={true}
                      >
                        Facturación
                      </MenuLink>
                      <MenuLink 
                        href="/ventas/ListaPrecios" 
                        className="block py-2 px-4 text-sm whitespace-nowrap"
                        requiresOnline={true}
                      >
                        Generar Lista de Precios
                      </MenuLink>
                      
                    </>
                  )}
                  <MenuLink 
                    href="/ventas/comprobantes" 
                    className="block py-2 px-4 text-sm whitespace-nowrap"
                    requiresOnline={true}
                  >
                    Gestión de Comprobantes
                  </MenuLink>
                </motion.div>
              </motion.div>
            )}

            {/* INVENTARIO - Requiere online */}
            {(role === 'GERENTE' || role === 'VENDEDOR') && (
              <motion.div className="relative" variants={menuItemVariants} whileHover="hover" whileTap="tap">
                <button 
                  onClick={() => isPWA && modoOffline ? null : toggleSubMenu('inventario')} 
                  className={getMenuItemStyle(true)}
                  disabled={isPWA && modoOffline}
                  title={isPWA && modoOffline ? "Requiere conexión a internet" : ""}
                >
                  INVENTARIO
                  {isPWA && modoOffline && <span className="ml-1 text-xs">🔒</span>}
                </button>
                {(!modoOffline || !isPWA) && (
                  <motion.div
                    className="absolute top-full left-0 bg-white text-black shadow-md rounded-md p-2 mt-1 origin-top transition duration-200 ease-in-out"
                    variants={subMenuVariants}
                    initial="closed"
                    animate={openSubMenu === 'inventario' ? 'open' : 'closed'}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    style={{ minWidth: '200px' }}
                  >
                    {(role === 'GERENTE') && ( 
                      <MenuLink 
                        href="/inventario/Productos" 
                        className="block py-2 px-4 text-sm whitespace-nowrap"
                        requiresOnline={true}
                      >
                        Productos
                      </MenuLink>
                    )}
                    <MenuLink 
                      href="/inventario/consultaStock" 
                      className="block py-2 px-4 text-sm whitespace-nowrap border-b border-gray-200"
                      requiresOnline={true}
                    >
                      Consulta de STOCK
                    </MenuLink>
                    <MenuLink 
                      href="/inventario/Remitos" 
                      className="block py-2 px-4 text-sm whitespace-nowrap"
                      requiresOnline={true}
                    >
                      Remitos
                    </MenuLink>
                  </motion.div>
                )}
              </motion.div>
            )}

            {/* COMPRAS - Registrar Gasto funciona offline; el resto requiere conexión */}
            <motion.div className="relative" variants={menuItemVariants} whileHover="hover" whileTap="tap">
              <button 
                onClick={() => toggleSubMenu('compras')} 
                className={getMenuItemStyle(true)}
              >
                COMPRAS
              </button>
              {(
                <motion.div
                  className="absolute top-full left-0 bg-white text-black shadow-md rounded-md p-2 mt-1 origin-top transition duration-200 ease-in-out"
                  variants={subMenuVariants}
                  initial="closed"
                  animate={openSubMenu === 'compras' ? 'open' : 'closed'}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  style={{ minWidth: '200px' }}
                >
                  {role === 'GERENTE' && (
                    <MenuLink 
                      href="/compras/RegistrarCompra" 
                      className="block py-2 px-4 text-sm whitespace-nowrap"
                      requiresOnline={true}
                    >
                      Registrar Compra
                    </MenuLink>
                  )}
                  
                  {(role === 'GERENTE' || role === 'VENDEDOR') && (
                    <MenuLink 
                      href="/compras/RegistrarGasto" 
                      className="block py-2 px-4 text-sm whitespace-nowrap border-b border-gray-200"
                      requiresOnline={false}
                    >
                      Registrar Gasto
                    </MenuLink>
                  )}
                  
                  {role === 'GERENTE' && (
                    <MenuLink 
                      href="/compras/HistorialCompras" 
                      className="block py-2 px-4 text-sm whitespace-nowrap"
                      requiresOnline={true}
                    >
                      Historial de Compras
                    </MenuLink>
                  )}
                </motion.div>
              )}
            </motion.div>

            {/* FINANZAS - Listados para gerente y vendedor; el resto solo gerentes. Requiere online */}
            {(role === 'GERENTE' || role === 'VENDEDOR') && (
              <motion.div className="relative" variants={menuItemVariants} whileHover="hover" whileTap="tap">
                <button 
                  onClick={() => isPWA && modoOffline ? null : toggleSubMenu('finanzas')} 
                  className={getMenuItemStyle(true)}
                  disabled={isPWA && modoOffline}
                  title={isPWA && modoOffline ? "Requiere conexión a internet" : ""}
                >
                  FINANZAS
                  {isPWA && modoOffline && <span className="ml-1 text-xs">🔒</span>}
                </button>
                {(!modoOffline || !isPWA) && (
                  <motion.div
                    className="absolute top-full left-0 bg-white text-black shadow-md rounded-md p-2 mt-1 origin-top transition duration-200 ease-in-out"
                    variants={subMenuVariants}
                    initial="closed"
                    animate={openSubMenu === 'finanzas' ? 'open' : 'closed'}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    style={{ minWidth: '200px' }}
                  >
                    {role === 'GERENTE' && (
                      <>
                        <MenuLink 
                          href="/finanzas/fondos" 
                          className="block py-2 px-4 text-sm whitespace-nowrap"
                          requiresOnline={true}
                        >
                          Fondos
                        </MenuLink>
                        <MenuLink 
                          href="/finanzas/ingresos" 
                          className="block py-2 px-4 text-sm whitespace-nowrap"
                          requiresOnline={true}
                        >
                          Historial de Ingresos
                        </MenuLink>
                        <MenuLink 
                          href="/finanzas/egresos" 
                          className="block py-2 px-4 text-sm whitespace-nowrap border-b border-gray-200"
                          requiresOnline={true}
                        >
                          Historial de Egresos
                        </MenuLink>
                        <MenuLink 
                          href="/finanzas/reportes" 
                          className="block py-2 px-4 text-sm whitespace-nowrap"
                          requiresOnline={true}
                        >
                          Reportes Financieros
                        </MenuLink>
                      </>
                    )}
                    <MenuLink 
                      href="/finanzas/Listados" 
                      className="block py-2 px-4 text-sm whitespace-nowrap"
                      requiresOnline={true}
                    >
                      Listados
                    </MenuLink>
                  </motion.div>
                )}
              </motion.div>
            )}

            {/* EDICION - Requiere online */}
            <motion.div className="relative" variants={menuItemVariants} whileHover="hover" whileTap="tap">
              <button 
                onClick={() => isPWA && modoOffline ? null : toggleSubMenu('edicion')} 
                className={getMenuItemStyle(true)}
                disabled={isPWA && modoOffline}
                title={isPWA && modoOffline ? "Requiere conexión a internet" : ""}
              >
                EDICION
                {isPWA && modoOffline && <span className="ml-1 text-xs">🔒</span>}
              </button>
              {(!modoOffline || !isPWA) && (
                <motion.div
                  className="absolute top-full left-0 bg-white text-black shadow-md rounded-md p-2 mt-1 origin-top transition duration-200 ease-in-out"
                  variants={subMenuVariants}
                  initial="closed"
                  animate={openSubMenu === 'edicion' ? 'open' : 'closed'}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  style={{ minWidth: '200px' }}
                >
                  <MenuLink 
                    href="/edicion/Clientes" 
                    className="block py-2 px-4 text-sm whitespace-nowrap"
                    requiresOnline={true}
                  >
                    Clientes
                  </MenuLink>
                  
                  {role === 'GERENTE' && (
                    <>
                      <MenuLink 
                        href="/edicion/Proveedores" 
                        className="block py-2 px-4 text-sm whitespace-nowrap"
                        requiresOnline={true}
                      >
                        Proveedores
                      </MenuLink>
                      <MenuLink 
                        href="/edicion/Empleados" 
                        className="block py-2 px-4 text-sm whitespace-nowrap"
                        requiresOnline={true}
                      >
                        Empleados
                      </MenuLink>
                      <MenuLink 
                        href="/auditoria/Auditoria" 
                        className="block py-2 px-4 text-sm whitespace-nowrap border-t border-gray-200 mt-1 pt-3"
                        requiresOnline={true}
                      >
                        Auditoría del Sistema
                      </MenuLink>
                      <MenuLink 
                        href="/edicion/WhatsAppEmpresa" 
                        className="block py-2 px-4 text-sm whitespace-nowrap"
                        requiresOnline={true}
                      >
                        WhatsApp empresa
                      </MenuLink>
                    </>
                  )}
                </motion.div>
              )}
            </motion.div>
          </div>

          {/* ✅ INFORMACIÓN DEL USUARIO */}
          <div className="hidden sm:flex items-center space-x-2">
            {isPWA && (
              <motion.button
                onClick={handleManualAppUpdate}
                className="text-white focus:outline-none bg-emerald-600 hover:bg-emerald-700 px-4 py-2 rounded font-bold"
                variants={menuItemVariants}
                whileHover="hover"
                whileTap="tap"
              >
                Actualizar app
              </motion.button>
            )}
            <div className="text-right text-sm">
              <p className="font-medium">{getUserName()}</p>
              <p className={`text-xs ${isOnlineDisplay ? 'text-blue-200' : 'text-orange-200'}`}>{role}</p>
            </div>
            
            <motion.button
              onClick={handleLogout}
              className="text-white focus:outline-none bg-red-500 hover:bg-red-600 px-4 py-2 rounded font-bold"
              variants={logoutVariants}
              whileHover="hover"
              whileTap="tap"
            >
              Cerrar Sesión
            </motion.button>
          </div>
        </div>

        {/* ✅ MENU MÓVIL CON NAVEGACIÓN OFFLINE */}
        {showMenu && (
          <div className="sm:hidden bg-brand py-2 px-4 flex flex-col items-center">
            {/* Información del usuario en móvil */}
            <div className={`w-full text-center mb-4 rounded p-3 ${
              isOnlineDisplay ? 'bg-brand/80' : 'bg-offline/90'
            }`}>
              <p className="font-medium text-white">{getUserName()}</p>
              <p className="text-blue-200 text-sm">{role}</p>
              {isPWA && (
                <div className="flex items-center justify-center gap-2 mt-1">
                  {isOnlineDisplay ? (
                    <FiWifi className="text-green-300" size={14} />
                  ) : (
                    <FiWifiOff className="text-orange-300" size={14} />
                  )}
                </div>
              )}
            </div>

            {/* VENTAS MÓVIL - SIEMPRE DISPONIBLE */}
            {(role === 'GERENTE' || role === 'VENDEDOR') && (
              <div className="w-full mb-2">
                <motion.button
                  onClick={() => toggleSubMenu('ventas-mobile')}
                  className="w-full text-white py-2 focus:outline-none text-left font-bold"
                >
                  VENTAS
                </motion.button>
                <motion.div
                  variants={subMenuVariants}
                  initial="closed"
                  animate={openSubMenu === 'ventas-mobile' ? 'open' : 'closed'}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <MenuLink 
                    href="/ventas/RegistrarPedido" 
                    className="block py-2 px-4 hover:bg-blue-600 text-white"
                    requiresOnline={false}
                  >
                    Registrar Pedido
                  </MenuLink>
                  {(!modoOffline || !isPWA) && (
                    <>
                      <MenuLink 
                        href="/ventas/HistorialPedidos" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={true}
                      >
                        Modificar Nota de Pedido
                      </MenuLink>
                      
                      {(role === 'GERENTE') && (
                        <>
                        <MenuLink 
                            href="/ventas/VentaDirecta" 
                            className="block py-2 px-4 hover:bg-blue-600 text-white"
                            requiresOnline={true}
                          >
                             Venta Directa
                          </MenuLink>
                          <MenuLink 
                            href="/ventas/Facturacion" 
                            className="block py-2 px-4 hover:bg-blue-600 text-white"
                            requiresOnline={true}
                          >
                            Facturación
                          </MenuLink>
                          <MenuLink 
                            href="/ventas/ListaPrecios" 
                            className="block py-2 px-4 hover:bg-blue-600 text-white"
                            requiresOnline={true}
                          >
                            Generar Lista de Precios
                          </MenuLink>
                          
                        </>
                      )}
                      <MenuLink 
                        href="/ventas/comprobantes" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={true}
                      >
                        Gestión de Comprobantes
                      </MenuLink>
                    </>
                  )}
                </motion.div>
              </div>
            )}

            {/* Sin conexión: el gasto se guarda en el teléfono (el resto de COMPRAS requiere conexión) */}
            {isPWA && modoOffline && (role === 'GERENTE' || role === 'VENDEDOR') && (
              <div className="w-full mb-2">
                <motion.button
                  onClick={() => toggleSubMenu('compras-offline-mobile')}
                  className="w-full text-white py-2 focus:outline-none text-left font-bold"
                >
                  COMPRAS
                </motion.button>
                <motion.div
                  variants={subMenuVariants}
                  initial="closed"
                  animate={openSubMenu === 'compras-offline-mobile' ? 'open' : 'closed'}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <MenuLink
                    href="/compras/RegistrarGasto"
                    className="block py-2 px-4 hover:bg-blue-600 text-white"
                    requiresOnline={false}
                  >
                    Registrar Gasto
                  </MenuLink>
                </motion.div>
              </div>
            )}

            {/* RESTO DE MENÚS MÓVILES - Solo cuando online */}
            {(!modoOffline || !isPWA) && (
              <>
                {/* INVENTARIO MÓVIL */}
                {(role === 'GERENTE' || role === 'VENDEDOR') && (
                  <div className="w-full mb-2">
                    <motion.button
                      onClick={() => toggleSubMenu('inventario-mobile')}
                      className="w-full text-white py-2 focus:outline-none text-left font-bold"
                    >
                      INVENTARIO
                    </motion.button>
                    <motion.div
                      variants={subMenuVariants}
                      initial="closed"
                      animate={openSubMenu === 'inventario-mobile' ? 'open' : 'closed'}
                      transition={{ duration: 0.3, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      {role === 'GERENTE' && (
                        <MenuLink 
                          href="/inventario/Productos" 
                          className="block py-2 px-4 hover:bg-blue-600 text-white"
                          requiresOnline={true}
                        >
                          Productos
                        </MenuLink>
                      )}
                      <MenuLink 
                        href="/inventario/consultaStock" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={true}
                      >
                        Consulta de STOCK
                      </MenuLink>
                      <MenuLink 
                        href="/inventario/Remitos" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={true}
                      >
                        Remitos
                      </MenuLink>
                    </motion.div>
                  </div>
                )}

                {/* COMPRAS MÓVIL */}
                <div className="w-full mb-2">
                  <motion.button
                    onClick={() => toggleSubMenu('compras-mobile')}
                    className="w-full text-white py-2 focus:outline-none text-left font-bold"
                  >
                    COMPRAS
                  </motion.button>
                  <motion.div
                    variants={subMenuVariants}
                    initial="closed"
                    animate={openSubMenu === 'compras-mobile' ? 'open' : 'closed'}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    {role === 'GERENTE' && (
                      <MenuLink 
                        href="/compras/RegistrarCompra" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={true}
                      >
                        Registrar Compra
                      </MenuLink>
                    )}
                    
                    {(role === 'GERENTE' || role === 'VENDEDOR') && (
                      <MenuLink 
                        href="/compras/RegistrarGasto" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={false}
                      >
                        Registrar Gasto
                      </MenuLink>
                    )}
                    
                    {role === 'GERENTE' && (
                      <MenuLink 
                        href="/compras/HistorialCompras" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={true}
                      >
                        Historial de Compras
                      </MenuLink>
                    )}
                  </motion.div>
                </div>

                {/* FINANZAS MÓVIL */}
                {(role === 'GERENTE' || role === 'VENDEDOR') && (
                  <div className="w-full mb-2">
                    <motion.button
                      onClick={() => toggleSubMenu('finanzas-mobile')}
                      className="w-full text-white py-2 focus:outline-none text-left font-bold"
                    >
                      FINANZAS
                    </motion.button>
                    <motion.div
                      variants={subMenuVariants}
                      initial="closed"
                      animate={openSubMenu === 'finanzas-mobile' ? 'open' : 'closed'}
                      transition={{ duration: 0.3, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      {role === 'GERENTE' && (
                        <>
                          <MenuLink 
                            href="/finanzas/fondos" 
                            className="block py-2 px-4 hover:bg-blue-600 text-white"
                            requiresOnline={true}
                          >
                            Fondos
                          </MenuLink>
                          <MenuLink 
                            href="/finanzas/ingresos" 
                            className="block py-2 px-4 hover:bg-blue-600 text-white"
                            requiresOnline={true}
                          >
                            Historial de Ingresos
                          </MenuLink>
                          <MenuLink 
                            href="/finanzas/egresos" 
                            className="block py-2 px-4 hover:bg-blue-600 text-white"
                            requiresOnline={true}
                          >
                            Historial de Egresos
                          </MenuLink>
                          <MenuLink 
                            href="/finanzas/reportes" 
                            className="block py-2 px-4 hover:bg-blue-600 text-white"
                            requiresOnline={true}
                          >
                            Reportes Financieros
                          </MenuLink>
                        </>
                      )}
                      <MenuLink 
                        href="/finanzas/Listados" 
                        className="block py-2 px-4 hover:bg-blue-600 text-white"
                        requiresOnline={true}
                      >
                        Listados
                      </MenuLink>
                    </motion.div>
                  </div>
                )}

                {/* EDICION MÓVIL */}
                <div className="w-full mb-2">
                  <motion.button
                    onClick={() => toggleSubMenu('edicion-mobile')}
                    className="w-full text-white py-2 focus:outline-none text-left font-bold"
                  >
                    EDICION
                  </motion.button>
                  <motion.div
                    variants={subMenuVariants}
                    initial="closed"
                    animate={openSubMenu === 'edicion-mobile' ? 'open' : 'closed'}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <MenuLink 
                      href="/edicion/Clientes" 
                      className="block py-2 px-4 hover:bg-blue-600 text-white"
                      requiresOnline={true}
                    >
                      Clientes
                    </MenuLink>
                    
                    {role === 'GERENTE' && (
                      <>
                        <MenuLink 
                          href="/edicion/Proveedores" 
                          className="block py-2 px-4 hover:bg-blue-600 text-white"
                          requiresOnline={true}
                        >
                          Proveedores
                        </MenuLink>
                        <MenuLink 
                          href="/edicion/Empleados" 
                          className="block py-2 px-4 hover:bg-blue-600 text-white"
                          requiresOnline={true}
                        >
                          Empleados
                        </MenuLink>
                        <MenuLink 
                          href="/auditoria/Auditoria" 
                          className="block py-2 px-4 hover:bg-blue-600 text-white border-t border-blue-400 mt-2 pt-3"
                          requiresOnline={true}
                        >
                          Auditoría del Sistema
                        </MenuLink>
                        <MenuLink 
                          href="/edicion/WhatsAppEmpresa" 
                          className="block py-2 px-4 hover:bg-blue-600 text-white"
                          requiresOnline={true}
                        >
                          WhatsApp empresa
                        </MenuLink>
                      </>
                    )}
                  </motion.div>
                </div>
              </>
            )}

            {/* ✅ MENSAJE INFORMATIVO OFFLINE EN MÓVIL */}
            {isPWA && modoOffline && (
              <div className="w-full mb-4 p-3 bg-orange-600 bg-opacity-50 rounded text-center">
                <p className="text-xs text-orange-100">
                  🔒 Algunas secciones requieren conexión a internet
                </p>
              </div>
            )}

            {isPWA && (
              <motion.button
                onClick={handleManualAppUpdate}
                className="w-full text-white py-2 focus:outline-none bg-emerald-600 hover:bg-emerald-700 rounded font-bold mb-2"
                variants={menuItemVariants}
                whileHover="hover"
                whileTap="tap"
              >
                Actualizar app
              </motion.button>
            )}

            <motion.button
              onClick={handleLogout}
              className="w-full text-white py-2 focus:outline-none bg-red-500 hover:bg-red-600 rounded font-bold mt-4"
              variants={logoutVariants}
              whileHover="hover"
              whileTap="tap"
            >
              Cerrar Sesión
            </motion.button>
          </div>
        )}
      </nav>
    </>
  );
}

export default AppHeader;
