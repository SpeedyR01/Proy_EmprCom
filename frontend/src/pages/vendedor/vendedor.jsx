/* ─── PANEL VENDEDOR — Vender · Clientes · Devoluciones ─── */
import React, { useEffect, useState, useCallback } from 'react';
import { apiCatalogo, apiVentas, apiInventarios } from '../../api';
import { colors, roles, fonts, radius, shadow } from '../../theme';
import PanelLayout from '../../components/PanelLayout';
import { ProductCard, CartRow, Button, Card, Input, Badge, Table, Toast, Skeleton } from '../../components/ui';

const ACCENT = roles.VENDEDOR.accent;
const ICONOS = [
  [/taladro/i, '🔧'],
  [/pulidora/i, '⚙️'],
  [/martillo/i, '🔨'],
  [/destornillador/i, '🪛'],
  [/tornillo/i, '🔩'],
  [/anclaje/i, '🧱'],
  [/pintura/i, '🪣'],
  [/esmalte/i, '🖌️'],
  [/casco/i, '⛑️'],
  [/guante/i, '🧤'],
];
const iconoDe = (nombre = '') => (ICONOS.find(([re]) => re.test(nombre)) || [null, '📦'])[1];
const TIPOS_DOC = ['CC', 'NIT', 'CE', 'PAS'];
const COLOR_ESTADO_DEV = {
  SOLICITADA: '#E08A00',
  APROBADA: colors.success,
  RECHAZADA: colors.error,
};

export default function Vendedor() {
  const [vista, setVista] = useState('vender'); // 'vender' | 'clientes' | 'devoluciones'
  const [productos, setProductos] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [inventarioCargado, setInventarioCargado] = useState(false);
  const [almacenes, setAlmacenes] = useState([]);
  const [idAlmacen, setIdAlmacen] = useState('1');
  const [clientes, setClientes] = useState([]);
  const [ventasList, setVentasList] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [idClienteVenta, setIdClienteVenta] = useState('1');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });

  // Form nuevo cliente
  const [mostrarFormCli, setMostrarFormCli] = useState(false);
  const [guardandoCli, setGuardandoCli] = useState(false);
  const [cli, setCli] = useState({
    tipo_documento: 'CC',
    num_documento: '',
    nombre_completo: '',
    correo: '',
    telefono: '',
  });

  // Form nueva devolución
  const [guardandoDev, setGuardandoDev] = useState(false);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [dev, setDev] = useState({
    id_venta: '',
    motivo: '',
    items: [],
  });

  const showToast = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast((t) => ({ ...t, visible: false })), 3000);
  };

  const cargar = useCallback(() => {
    setLoading(true);
    Promise.all([
      apiCatalogo
        .get('/catalogo/productos')
        .then((r) => r.data.map((p) => ({ ...p, emoji: iconoDe(p.nombre) })))
        .catch(() => [
          { id_producto: 1, nombre: 'Auriculares BT', precio_lista: 89900, emoji: '🎧' },
          { id_producto: 2, nombre: 'Termo Acero', precio_lista: 45000, emoji: '🧴' },
          { id_producto: 3, nombre: 'Mochila Urban', precio_lista: 120000, emoji: '🎒' },
        ]),
      apiCatalogo.get('/catalogo/clientes').then((r) => r.data).catch(() => []),
      apiCatalogo.get('/catalogo/almacenes').then((r) => r.data).catch(() => []),
      apiInventarios
        .get('/inventarios')
        .then((r) => ({ ok: true, data: r.data }))
        .catch(() => ({ ok: false, data: [] })),
      apiVentas.get('/ventas').then((r) => r.data).catch(() => []),
      apiVentas.get('/ventas/devoluciones').then((r) => r.data).catch(() => []),
    ])
      .then(([prods, clis, alms, invRes, vts, devs]) => {
        setProductos(prods);
        setClientes(clis);
        if (clis.length > 0 && !clis.some((c) => String(c.id_cliente) === String(idClienteVenta))) {
          setIdClienteVenta(String(clis[0].id_cliente));
        }
        setAlmacenes(alms);
        if (alms.length > 0 && !alms.some((a) => String(a.id_almacen) === String(idAlmacen))) {
          setIdAlmacen(String(alms[0].id_almacen));
        }
        setInventario(invRes.data);
        setInventarioCargado(invRes.ok);
        setVentasList(vts);
        setDevoluciones(devs);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  /* ─── Stock del producto en el almacén seleccionado ─── */
  const getStockInfo = (idProducto) => {
    if (!inventarioCargado) return { stock: null, stockMinimo: 5 };
    const fila = inventario.find(
      (i) => Number(i.id_almacen) === Number(idAlmacen) && Number(i.id_producto) === Number(idProducto)
    );
    return {
      stock: fila ? Number(fila.existencia_actual) : 0,
      stockMinimo: fila ? Number(fila.stock_minimo) : 5,
    };
  };

  /* ─── Carrito ─── */
  const addToCart = (product) => {
    const { stock } = getStockInfo(product.id_producto);
    const actual = carrito.find((i) => i.id_producto === product.id_producto)?.cantidad || 0;
    if (stock !== null && actual + 1 > stock) {
      showToast(`⚠️ Stock insuficiente para ${product.nombre} (disponible: ${stock})`, 'error');
      return;
    }
    setCarrito((prev) => {
      const existing = prev.find((i) => i.id_producto === product.id_producto);
      if (existing) {
        return prev.map((i) =>
          i.id_producto === product.id_producto ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...prev, { ...product, cantidad: 1, precio_unitario: product.precio_lista }];
    });
  };

  const increase = (id) => {
    const { stock } = getStockInfo(id);
    const item = carrito.find((i) => i.id_producto === id);
    if (stock !== null && item && item.cantidad + 1 > stock) {
      showToast(`⚠️ Solo hay ${stock} unidades disponibles`, 'error');
      return;
    }
    setCarrito((prev) =>
      prev.map((i) => (i.id_producto === id ? { ...i, cantidad: i.cantidad + 1 } : i))
    );
  };

  const decrease = (id) => {
    setCarrito((prev) =>
      prev
        .map((i) => (i.id_producto === id ? { ...i, cantidad: i.cantidad - 1 } : i))
        .filter((i) => i.cantidad > 0)
    );
  };

  const total = carrito.reduce((s, i) => s + i.precio_unitario * i.cantidad, 0);

  /* ─── Confirmar venta ─── */
  const confirmarVenta = async () => {
    try {
      const items = carrito.map((i) => ({
        id_producto: i.id_producto,
        cantidad: i.cantidad,
        precio_unitario: i.precio_unitario,
      }));

      const almObj = almacenes.find((a) => String(a.id_almacen) === String(idAlmacen));
      const { data: pedido } = await apiVentas.post('/ventas/pedidos', {
        id_sede: almObj?.id_sede || 1,
        id_almacen: Number(idAlmacen) || 1,
        id_cliente: Number(idClienteVenta) || 1,
        id_empleado: 4,
        items,
      });

      const { data: venta } = await apiVentas.post(`/ventas/confirmar/${pedido.id_pedido}`);

      showToast(`🎉 Venta #${venta.id_venta} confirmada`, 'success');
      setCarrito([]);
      cargar();
    } catch (e) {
      showToast(e.response?.data?.error || '❌ Error al crear la venta', 'error');
    }
  };

  /* ─── Crear cliente ─── */
  const crearCliente = async (e) => {
    e.preventDefault();
    setGuardandoCli(true);
    try {
      await apiCatalogo.post('/catalogo/clientes', cli);
      showToast('✅ Cliente creado', 'success');
      setCli({ tipo_documento: 'CC', num_documento: '', nombre_completo: '', correo: '', telefono: '' });
      setMostrarFormCli(false);
      cargar();
    } catch (err) {
      showToast('❌ ' + (err.response?.data?.error || 'Error al crear cliente'), 'error');
    } finally {
      setGuardandoCli(false);
    }
  };

  /* ─── Crear devolución ─── */
  const nombreProducto = (id) =>
    productos.find((p) => Number(p.id_producto) === Number(id))?.nombre || `Producto #${id}`;

  const seleccionarVentaDev = async (idVenta) => {
    setDev((prev) => ({ ...prev, id_venta: idVenta, items: [] }));
    if (!idVenta) return;
    setCargandoDetalle(true);
    try {
      const { data } = await apiVentas.get(`/ventas/${idVenta}/detalle`);
      setDev((prev) => ({
        ...prev,
        items: data.map((it) => ({
          id_producto: it.id_producto,
          maxCantidad: Number(it.cantidad),
          cantidad: String(Number(it.cantidad)),
          condicion_producto: 'BUENO',
          incluir: true,
        })),
      }));
    } catch {
      showToast('❌ No se pudo cargar el detalle de esa venta', 'error');
    } finally {
      setCargandoDetalle(false);
    }
  };

  const actualizarItemDev = (idx, key, val) => {
    setDev((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, [key]: val } : it)),
    }));
  };

  const crearDevolucion = async (e) => {
    e.preventDefault();
    if (!dev.id_venta || !dev.motivo.trim()) {
      showToast('Completa la venta y el motivo', 'error');
      return;
    }
    const itemsValidos = dev.items
      .filter((it) => it.incluir && Number(it.cantidad) > 0)
      .map((it) => ({
        id_producto: Number(it.id_producto),
        cantidad: Number(it.cantidad),
        condicion_producto: it.condicion_producto,
      }));

    if (itemsValidos.length === 0) {
      showToast('Selecciona al menos un producto con cantidad válida para devolver', 'error');
      return;
    }

    setGuardandoDev(true);
    try {
      const { data } = await apiVentas.post('/ventas/devoluciones', {
        id_venta: Number(dev.id_venta),
        motivo: dev.motivo.trim(),
        items: itemsValidos,
      });
      showToast(`✅ Devolución #${data.id_devolucion} solicitada`, 'success');
      setDev({ id_venta: '', motivo: '', items: [] });
      cargar();
    } catch (err) {
      showToast('❌ ' + (err.response?.data?.error || 'Error al crear devolución'), 'error');
    } finally {
      setGuardandoDev(false);
    }
  };

  /* ─── Responsive: detect mobile ─── */
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  const colClientes = [
    { key: 'id_cliente', label: 'ID', bold: true },
    { key: 'tipo_documento', label: 'Tipo' },
    { key: 'num_documento', label: 'Documento' },
    { key: 'nombre_completo', label: 'Nombre completo', bold: true },
    { key: 'correo', label: 'Correo' },
    { key: 'telefono', label: 'Teléfono' },
  ];

  const colDevoluciones = [
    { key: 'id_devolucion', label: '# Dev.', bold: true },
    { key: 'id_venta', label: '# Venta' },
    { key: 'motivo', label: 'Motivo' },
    {
      key: 'fecha_solicitud',
      label: 'Fecha',
      render: (r) => (r.fecha_solicitud ? new Date(r.fecha_solicitud).toLocaleDateString('es-CO') : '—'),
    },
    {
      key: 'estado',
      label: 'Estado',
      render: (r) => <Badge color={COLOR_ESTADO_DEV[r.estado] || ACCENT}>{r.estado}</Badge>,
    },
  ];

  return (
    <PanelLayout rol="VENDEDOR">
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <Button variant={vista === 'vender' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('vender')}>
          🛍️ Vender
        </Button>
        <Button variant={vista === 'clientes' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('clientes')}>
          👥 Clientes
        </Button>
        <Button variant={vista === 'devoluciones' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('devoluciones')}>
          ↩️ Devoluciones
        </Button>
      </div>

      {vista === 'vender' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : '1fr 360px',
            gap: '28px',
            alignItems: 'start',
          }}
        >
          {/* ─── COLUMNA IZQUIERDA: Catálogo ─── */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
              <h2
                style={{
                  fontFamily: fonts.heading,
                  fontWeight: 600,
                  fontSize: '22px',
                  color: colors.textPrimary,
                  margin: 0,
                }}
              >
                🛒 Catálogo
              </h2>
              {almacenes.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: '12px', color: colors.textSecondary, textTransform: 'uppercase' }}>
                    Almacén:
                  </span>
                  <select
                    value={idAlmacen}
                    onChange={(e) => {
                      setIdAlmacen(e.target.value);
                      setCarrito([]);
                    }}
                    style={{ ...selectStyle, width: 'auto', padding: '8px 12px', fontSize: '13px' }}
                  >
                    {almacenes.map((a) => (
                      <option key={a.id_almacen} value={a.id_almacen}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {loading ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fill, minmax(180px, 1fr))',
                  gap: '16px',
                }}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    style={{
                      background: colors.card,
                      borderRadius: radius.card,
                      overflow: 'hidden',
                      boxShadow: shadow.card,
                    }}
                  >
                    <Skeleton height="120px" borderRadius="0" />
                    <div style={{ padding: '16px' }}>
                      <Skeleton width="70%" height="16px" style={{ marginBottom: '8px' }} />
                      <Skeleton width="40%" height="22px" style={{ marginBottom: '12px' }} />
                      <Skeleton height="38px" borderRadius={radius.button} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fill, minmax(180px, 1fr))',
                  gap: '16px',
                }}
              >
                {productos.map((p) => {
                  const { stock, stockMinimo } = getStockInfo(p.id_producto);
                  const enCarrito = carrito.find((i) => i.id_producto === p.id_producto)?.cantidad || 0;
                  return (
                    <ProductCard
                      key={p.id_producto}
                      product={p}
                      accent={ACCENT}
                      onAdd={addToCart}
                      stock={stock}
                      stockMinimo={stockMinimo}
                      enCarrito={enCarrito}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* ─── COLUMNA DERECHA: Carrito ─── */}
          <div>
            <Card style={{ position: isMobile ? 'static' : 'sticky', top: '88px' }}>
              <h3
                style={{
                  fontFamily: fonts.heading,
                  fontWeight: 600,
                  fontSize: '18px',
                  color: colors.textPrimary,
                  marginBottom: '16px',
                }}
              >
                Tu pedido
              </h3>

              {clientes.length > 0 && (
                <div style={{ marginBottom: '14px' }}>
                  <label style={lbl}>Cliente</label>
                  <select
                    value={idClienteVenta}
                    onChange={(e) => setIdClienteVenta(e.target.value)}
                    style={{ ...selectStyle, padding: '10px 12px', fontSize: '14px' }}
                  >
                    {clientes.map((c) => (
                      <option key={c.id_cliente} value={c.id_cliente}>
                        {c.nombre_completo} ({c.num_documento})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {carrito.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>🧺</div>
                  <p
                    style={{
                      fontFamily: fonts.body,
                      color: colors.textSecondary,
                      fontSize: '14px',
                    }}
                  >
                    Todavía está vacío
                  </p>
                </div>
              ) : (
                <>
                  <div style={{ maxHeight: '340px', overflowY: 'auto', marginBottom: '16px' }}>
                    {carrito.map((item) => (
                      <CartRow
                        key={item.id_producto}
                        item={item}
                        accent={ACCENT}
                        onIncrease={() => increase(item.id_producto)}
                        onDecrease={() => decrease(item.id_producto)}
                      />
                    ))}
                  </div>

                  {/* Total */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '16px 0 0',
                      borderTop: `2px solid ${colors.border}`,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: fonts.body,
                        fontWeight: 700,
                        color: colors.textSecondary,
                        fontSize: '14px',
                      }}
                    >
                      Total
                    </span>
                    <span
                      style={{
                        fontFamily: fonts.heading,
                        fontWeight: 600,
                        fontSize: '24px',
                        color: ACCENT,
                      }}
                    >
                      ${total.toLocaleString('es-CO')}
                    </span>
                  </div>

                  <Button
                    accent={ACCENT}
                    fullWidth
                    onClick={confirmarVenta}
                    style={{ marginTop: '16px', fontSize: '16px' }}
                  >
                    Confirmar venta ✨
                  </Button>
                </>
              )}
            </Card>
          </div>
        </div>
      ) : vista === 'clientes' ? (
        <div className="animate-fadeInUp">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: 20, color: colors.textPrimary, marginBottom: 2 }}>
                👥 Clientes
              </h2>
              <p style={{ fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary }}>
                {clientes.length} cliente{clientes.length !== 1 ? 's' : ''} registrado{clientes.length !== 1 ? 's' : ''}
              </p>
            </div>
            <Button accent={ACCENT} onClick={() => setMostrarFormCli((v) => !v)}>
              {mostrarFormCli ? 'Cancelar' : '+ Nuevo cliente'}
            </Button>
          </div>

          {mostrarFormCli && (
            <Card style={{ marginBottom: 24 }} className="animate-fadeInUp">
              <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 16 }}>Crear cliente</h3>
              <form onSubmit={crearCliente}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px,1fr))', gap: 12 }}>
                  <div style={{ marginBottom: 16 }}>
                    <label style={lbl}>Tipo documento *</label>
                    <select
                      value={cli.tipo_documento}
                      onChange={(e) => setCli({ ...cli, tipo_documento: e.target.value })}
                      style={selectStyle}
                    >
                      {TIPOS_DOC.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <Input label="Número de documento *" accent={ACCENT} value={cli.num_documento} onChange={(e) => setCli({ ...cli, num_documento: e.target.value })} required />
                  <Input label="Nombre completo *" accent={ACCENT} value={cli.nombre_completo} onChange={(e) => setCli({ ...cli, nombre_completo: e.target.value })} required />
                  <Input label="Correo *" type="email" accent={ACCENT} value={cli.correo} onChange={(e) => setCli({ ...cli, correo: e.target.value })} required />
                  <Input label="Teléfono *" accent={ACCENT} value={cli.telefono} onChange={(e) => setCli({ ...cli, telefono: e.target.value })} required />
                </div>
                <Button type="submit" accent={ACCENT} disabled={guardandoCli}>
                  {guardandoCli ? 'Guardando…' : 'Guardar cliente'}
                </Button>
              </form>
            </Card>
          )}

          {loading ? (
            <Skeleton height="200px" />
          ) : clientes.length ? (
            <Table columns={colClientes} data={clientes} accent={ACCENT} />
          ) : (
            <Card><p style={{ color: colors.textSecondary }}>No hay clientes registrados.</p></Card>
          )}
        </div>
      ) : (
        <div className="animate-fadeInUp">
          <Card style={{ marginBottom: 24 }}>
            <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 6 }}>↩️ Crear solicitud de devolución</h3>
            <p style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 18 }}>
              La devolución se crea en estado <strong>SOLICITADA</strong> y luego el cajero puede aprobarla.
            </p>
            <form onSubmit={crearDevolucion}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px,1fr))', gap: 12 }}>
                {ventasList.length > 0 ? (
                  <div style={{ marginBottom: 16 }}>
                    <label style={lbl}>Venta confirmada *</label>
                    <select
                      value={dev.id_venta}
                      onChange={(e) => seleccionarVentaDev(e.target.value)}
                      style={selectStyle}
                      required
                    >
                      <option value="">— Seleccionar venta —</option>
                      {ventasList
                        .filter((v) => v.estado === 'CONFIRMADA')
                        .map((v) => (
                          <option key={v.id_venta} value={v.id_venta}>
                            Venta #{v.id_venta} · ${Number(v.total_registrado || 0).toLocaleString('es-CO')}
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <Input
                    label="ID de venta *"
                    type="number"
                    min="1"
                    accent={ACCENT}
                    placeholder="Ej: 30"
                    value={dev.id_venta}
                    onChange={(e) => seleccionarVentaDev(e.target.value)}
                    required
                  />
                )}
                <Input
                  label="Motivo de devolución *"
                  accent={ACCENT}
                  placeholder="Ej: Producto defectuoso"
                  value={dev.motivo}
                  onChange={(e) => setDev({ ...dev, motivo: e.target.value })}
                  required
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={lbl}>Productos de la venta</label>
                {!dev.id_venta ? (
                  <p style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary }}>
                    Selecciona una venta confirmada para cargar automáticamente sus productos.
                  </p>
                ) : cargandoDetalle ? (
                  <Skeleton height="64px" />
                ) : dev.items.length === 0 ? (
                  <p style={{ fontFamily: fonts.body, fontSize: 13, color: colors.error }}>
                    No se encontraron productos para esta venta.
                  </p>
                ) : (
                  dev.items.map((it, idx) => (
                    <div
                      key={it.id_producto}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'auto 2fr 1fr 1.2fr',
                        gap: 10,
                        marginBottom: 10,
                        alignItems: 'center',
                        background: colors.bg,
                        padding: '10px 12px',
                        borderRadius: 12,
                        opacity: it.incluir ? 1 : 0.55,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={it.incluir}
                        onChange={(e) => actualizarItemDev(idx, 'incluir', e.target.checked)}
                        style={{ width: 18, height: 18, accentColor: ACCENT, cursor: 'pointer' }}
                      />
                      <div>
                        <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 14, color: colors.textPrimary }}>
                          {nombreProducto(it.id_producto)}
                        </div>
                        <div style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary }}>
                          Vendido: {it.maxCantidad}
                        </div>
                      </div>
                      <Input
                        placeholder="Cant."
                        type="number"
                        min="1"
                        max={it.maxCantidad}
                        disabled={!it.incluir}
                        accent={ACCENT}
                        style={{ marginBottom: 0 }}
                        value={it.cantidad}
                        onChange={(e) => actualizarItemDev(idx, 'cantidad', e.target.value)}
                        required={it.incluir}
                      />
                      <select
                        value={it.condicion_producto}
                        disabled={!it.incluir}
                        onChange={(e) => actualizarItemDev(idx, 'condicion_producto', e.target.value)}
                        style={selectStyle}
                      >
                        <option value="BUENO">BUENO</option>
                        <option value="DAÑADO">DAÑADO</option>
                      </select>
                    </div>
                  ))
                )}
              </div>

              <Button type="submit" accent={ACCENT} disabled={guardandoDev}>
                {guardandoDev ? 'Enviando…' : 'Solicitar devolución'}
              </Button>
            </form>
          </Card>

          <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 12 }}>Devoluciones registradas</h3>
          {devoluciones.length ? (
            <Table columns={colDevoluciones} data={devoluciones} accent={ACCENT} />
          ) : (
            <Card><p style={{ color: colors.textSecondary }}>No hay devoluciones registradas.</p></Card>
          )}
        </div>
      )}

      <Toast {...toast} />
    </PanelLayout>
  );
}

const lbl = {
  fontFamily: fonts.body,
  fontWeight: 700,
  fontSize: 13,
  color: colors.textSecondary,
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  marginBottom: 6,
  display: 'block',
};

const selectStyle = {
  width: '100%',
  padding: '14px 16px',
  fontFamily: fonts.body,
  fontSize: 15,
  color: colors.textPrimary,
  background: colors.card,
  border: `2px solid ${colors.border}`,
  borderRadius: radius.input,
  outline: 'none',
  cursor: 'pointer',
};
