/* ─── PANEL CAJERO — Pagos · Devoluciones (crear y aprobar) ─── */
import React, { useEffect, useState, useCallback } from 'react';
import { apiVentas, apiCatalogo } from '../../api';
import { colors, roles, fonts, radius } from '../../theme';
import PanelLayout from '../../components/PanelLayout';
import { Card, Table, Button, Input, Badge, Toast, Skeleton } from '../../components/ui';

const ACCENT = roles.CAJERO.accent;

const COLOR_ESTADO_DEV = {
  SOLICITADA: '#E08A00',
  APROBADA: colors.success,
  RECHAZADA: colors.error,
};

export default function Cajero() {
  const [vista, setVista] = useState('pagos'); // 'pagos' | 'devoluciones'
  const [pedidos, setPedidos] = useState([]);
  const [ventasList, setVentasList] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });

  // Form de pago
  const [pago, setPago] = useState({ id_venta: '', valor: '', medio_pago: 'EFECTIVO' });

  // Form crear devolución
  const [guardandoDev, setGuardandoDev] = useState(false);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [aprobandoId, setAprobandoId] = useState(null);
  const [dev, setDev] = useState({
    id_venta: '',
    motivo: '',
    items: [],
  });

  const notify = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: '', type }), 3000);
  };

  const cargar = useCallback(() => {
    setLoading(true);
    Promise.all([
      apiVentas.get('/ventas/pedidos').then((r) => r.data).catch(() => []),
      apiVentas.get('/ventas').then((r) => r.data).catch(() => []),
      apiVentas.get('/ventas/devoluciones').then((r) => r.data).catch(() => []),
      apiCatalogo.get('/catalogo/productos').then((r) => r.data).catch(() => []),
    ])
      .then(([ped, vts, devs, prods]) => {
        setPedidos(ped);
        setVentasList(vts);
        setDevoluciones(devs);
        setProductos(prods);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  /* ── Registrar pago ── */
  const registrarPago = async (e) => {
    e.preventDefault();
    try {
      const { data } = await apiVentas.post('/ventas/pagos', {
        id_venta: Number(pago.id_venta),
        valor: Number(pago.valor),
        medio_pago: pago.medio_pago,
      });
      notify(`✅ Pago registrado · Saldo pendiente: $${Number(data.saldo_pendiente ?? 0).toLocaleString('es-CO')}`);
      setPago({ id_venta: '', valor: '', medio_pago: 'EFECTIVO' });
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al registrar pago'), 'error');
    }
  };

  /* ── Crear devolución ── */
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
      notify('❌ No se pudo cargar el detalle de esa venta', 'error');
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
      notify('Completa la venta y el motivo', 'error');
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
      notify('Selecciona al menos un producto con cantidad válida para devolver', 'error');
      return;
    }

    setGuardandoDev(true);
    try {
      const { data } = await apiVentas.post('/ventas/devoluciones', {
        id_venta: Number(dev.id_venta),
        motivo: dev.motivo.trim(),
        items: itemsValidos,
      });
      notify(`✅ Devolución #${data.id_devolucion} creada (SOLICITADA)`);
      setDev({ id_venta: '', motivo: '', items: [] });
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al crear devolución'), 'error');
    } finally {
      setGuardandoDev(false);
    }
  };

  /* ── Aprobar devolución ── */
  const aprobarDevolucion = async (idDev) => {
    setAprobandoId(idDev);
    try {
      const { data } = await apiVentas.post(`/ventas/devoluciones/${idDev}/aprobar`);
      notify(`✅ ${data.mensaje || `Devolución #${idDev} aprobada`}`);
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al aprobar devolución'), 'error');
    } finally {
      setAprobandoId(null);
    }
  };

  const colPedidos = [
    { key: 'id_pedido', label: '# Pedido', bold: true },
    { key: 'id_cliente', label: 'Cliente' },
    { key: 'estado', label: 'Estado', render: (r) => <Badge color={ACCENT}>{r.estado}</Badge> },
    {
      key: 'total_registrado',
      label: 'Total',
      render: (r) => <span style={{ fontFamily: fonts.heading, fontWeight: 600, color: ACCENT }}>${Number(r.total_registrado).toLocaleString('es-CO')}</span>,
    },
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
    {
      key: 'acciones',
      label: 'Acción',
      render: (r) =>
        r.estado === 'SOLICITADA' ? (
          <Button
            variant="small"
            accent={ACCENT}
            disabled={aprobandoId === r.id_devolucion}
            onClick={() => aprobarDevolucion(r.id_devolucion)}
            style={{ padding: '7px 14px', fontSize: '12px' }}
          >
            {aprobandoId === r.id_devolucion ? 'Aprobando…' : '✅ Aprobar'}
          </Button>
        ) : (
          <span style={{ color: colors.textSecondary, fontSize: 13 }}>{r.estado}</span>
        ),
    },
  ];

  return (
    <PanelLayout rol="CAJERO">
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <Button variant={vista === 'pagos' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('pagos')}>
          💵 Pagos
        </Button>
        <Button variant={vista === 'devoluciones' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('devoluciones')}>
          ↩️ Devoluciones
        </Button>
      </div>

      {vista === 'pagos' ? (
        <>
          <Card style={{ marginBottom: 24 }}>
            <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 16 }}>Registrar pago</h3>
            <form onSubmit={registrarPago}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px,1fr))', gap: 12 }}>
                {ventasList.length > 0 ? (
                  <div style={{ marginBottom: 16 }}>
                    <label style={lbl}>Venta *</label>
                    <select
                      value={pago.id_venta}
                      onChange={(e) => setPago({ ...pago, id_venta: e.target.value })}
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
                  <Input label="ID Venta" type="number" accent={ACCENT} value={pago.id_venta} onChange={(e) => setPago({ ...pago, id_venta: e.target.value })} required />
                )}
                <Input label="Valor" type="number" min="1" accent={ACCENT} value={pago.valor} onChange={(e) => setPago({ ...pago, valor: e.target.value })} required />
                <div style={{ marginBottom: 16 }}>
                  <label style={lbl}>MEDIO DE PAGO</label>
                  <select value={pago.medio_pago} onChange={(e) => setPago({ ...pago, medio_pago: e.target.value })} style={selectStyle}>
                    <option value="EFECTIVO">EFECTIVO</option>
                    <option value="TARJETA">TARJETA</option>
                    <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                    <option value="OTRO">OTRO</option>
                  </select>
                </div>
              </div>
              <Button type="submit" accent={ACCENT}>Registrar pago</Button>
            </form>
          </Card>

          <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 12 }}>Pedidos</h3>
          {loading ? <Skeleton height="200px" />
            : pedidos.length ? <Table columns={colPedidos} data={pedidos} accent={ACCENT} />
              : <Card><p style={{ color: colors.textSecondary }}>No hay pedidos.</p></Card>}
        </>
      ) : (
        <div className="animate-fadeInUp">
          {/* Crear devolución */}
          <Card style={{ marginBottom: 24 }}>
            <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 6 }}>↩️ Crear devolución</h3>
            <p style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 18 }}>
              Al aprobar una devolución, los productos en condición <strong>BUENO</strong> reingresan automáticamente al inventario.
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
                    value={dev.id_venta}
                    onChange={(e) => seleccionarVentaDev(e.target.value)}
                    required
                  />
                )}
                <Input
                  label="Motivo *"
                  accent={ACCENT}
                  placeholder="Ej: Producto en mal estado"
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
                {guardandoDev ? 'Creando…' : 'Crear devolución'}
              </Button>
            </form>
          </Card>

          {/* Aprobar devoluciones */}
          <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 12 }}>Devoluciones registradas</h3>
          {loading ? <Skeleton height="200px" />
            : devoluciones.length ? <Table columns={colDevoluciones} data={devoluciones} accent={ACCENT} />
              : <Card><p style={{ color: colors.textSecondary }}>No hay devoluciones registradas.</p></Card>}
        </div>
      )}

      <Toast {...toast} />
    </PanelLayout>
  );
}

const lbl = { fontFamily: fonts.body, fontWeight: 700, fontSize: 13, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6, display: 'block' };
const selectStyle = { width: '100%', padding: '14px 16px', fontFamily: fonts.body, fontSize: 15, color: colors.textPrimary, background: colors.card, border: `2px solid ${colors.border}`, borderRadius: radius.input, outline: 'none', cursor: 'pointer' };
