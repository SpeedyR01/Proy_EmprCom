/* ─── PANEL BODEGUERO — Inventario · Recepciones · Transferencias ─── */
import React, { useEffect, useState, useCallback } from 'react';
import { apiInventarios, apiCatalogo, apiCompras, apiTransferencias } from '../../api';
import { colors, roles, fonts, radius } from '../../theme';
import PanelLayout from '../../components/PanelLayout';
import { Card, Table, Button, Input, Badge, Toast, Skeleton } from '../../components/ui';

const ACCENT = roles.BODEGUERO.accent;

const COLOR_ESTADO_TRANSF = {
  SOLICITADA: '#E08A00',
  DESPACHADA: '#4C6EF5',
  RECIBIDA: colors.success,
  ANULADA: colors.error,
};

const COLOR_ESTADO_ORDEN = {
  BORRADOR: colors.textSecondary,
  ENVIADA: '#0FA3B1',
  RECIBIDA: colors.success,
  ANULADA: colors.error,
};

export default function Bodeguero() {
  const [vista, setVista] = useState('inventario'); // 'inventario' | 'recepciones' | 'transferencias'
  const [inventario, setInventario] = useState([]);
  const [ordenes, setOrdenes] = useState([]);
  const [transferencias, setTransferencias] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [sedeFiltro, setSedeFiltro] = useState(''); // '' = Todas
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });

  // Form movimiento inventario
  const [mov, setMov] = useState({ id_almacen: '', id_producto: '', tipo_movimiento: 'ENTRADA', cantidad: '' });

  // Form recepción de compra
  const [rec, setRec] = useState({
    id_orden_compra: '',
    estado: 'COMPLETA',
    items: [{ id_producto: '', cantidad_recibida: '' }],
  });
  const [guardandoRec, setGuardandoRec] = useState(false);

  // Form transferencia
  const [transf, setTransf] = useState({
    id_almacen_origen: '',
    id_almacen_destino: '',
    items: [{ id_producto: '', cantidad_enviada: '' }],
  });
  const [guardandoTransf, setGuardandoTransf] = useState(false);
  const [recibiendoId, setRecibiendoId] = useState(null);

  const notify = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: '', type }), 3000);
  };

  const cargar = useCallback(() => {
    setLoading(true);
    Promise.all([
      apiInventarios.get('/inventarios').then((r) => r.data).catch(() => []),
      apiCompras.get('/compras/ordenes').then((r) => r.data).catch(() => []),
      apiTransferencias.get('/transferencias').then((r) => r.data).catch(() => []),
      apiCatalogo.get('/catalogo/almacenes').then((r) => r.data).catch(() => []),
      apiCatalogo.get('/catalogo/sedes').then((r) => r.data).catch(() => []),
      apiCatalogo.get('/catalogo/productos').then((r) => r.data).catch(() => []),
    ])
      .then(([inv, ord, tr, alm, sed, prod]) => {
        setInventario(inv);
        setOrdenes(ord);
        setTransferencias(tr);
        setAlmacenes(alm);
        setSedes(sed);
        setProductos(prod);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const nombreAlmacen = (id) => almacenes.find((a) => Number(a.id_almacen) === Number(id))?.nombre || `Almacén #${id}`;
  const sedeIdDeAlmacen = (idAlmacen) => almacenes.find((a) => Number(a.id_almacen) === Number(idAlmacen))?.id_sede;
  const nombreSede = (idSede) => sedes.find((s) => Number(s.id_sede) === Number(idSede))?.nombre || (idSede ? `Sede #${idSede}` : '—');
  const nombreProducto = (id) => productos.find((p) => Number(p.id_producto) === Number(id))?.nombre || `Producto #${id}`;

  /* ── 1. Movimiento de inventario ── */
  const registrarMovimiento = async (e) => {
    e.preventDefault();
    try {
      await apiInventarios.post('/inventarios/movimientos', {
        id_almacen: Number(mov.id_almacen),
        id_producto: Number(mov.id_producto),
        tipo_movimiento: mov.tipo_movimiento,
        cantidad: Number(mov.cantidad),
      });
      notify(`✅ Movimiento ${mov.tipo_movimiento} registrado`);
      setMov({ id_almacen: '', id_producto: '', tipo_movimiento: 'ENTRADA', cantidad: '' });
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al registrar movimiento'), 'error');
    }
  };

  /* ── 2. Recepción de compra ── */
  const actualizarItemRec = (idx, key, val) => {
    setRec((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, [key]: val } : it)),
    }));
  };

  const registrarRecepcion = async (e) => {
    e.preventDefault();
    if (!rec.id_orden_compra) {
      notify('Selecciona o ingresa el # de orden de compra', 'error');
      return;
    }
    const itemsValidos = rec.items
      .filter((it) => it.id_producto && Number(it.cantidad_recibida) > 0)
      .map((it) => ({
        id_producto: Number(it.id_producto),
        cantidad_recibida: Number(it.cantidad_recibida),
      }));

    if (itemsValidos.length === 0) {
      notify('Agrega al menos un producto con cantidad válida', 'error');
      return;
    }

    const invOrigen = inventario.filter((i) => Number(i.id_almacen) === Number(transf.id_almacen_origen));
    if (invOrigen.length > 0) {
      for (const it of itemsValidos) {
        const disp = Number(invOrigen.find((i) => Number(i.id_producto) === it.id_producto)?.existencia_actual || 0);
        if (it.cantidad_enviada > disp) {
          notify(`⚠️ Stock insuficiente en origen para ${nombreProducto(it.id_producto)} (disponible: ${disp})`, 'error');
          return;
        }
      }
    }

    setGuardandoRec(true);
    try {
      const { data } = await apiCompras.post('/compras/recepciones', {
        id_orden_compra: Number(rec.id_orden_compra),
        estado: rec.estado,
        items: itemsValidos,
      });
      notify(`✅ Recepción #${data.id_recepcion} registrada y stock actualizado`);
      setRec({
        id_orden_compra: '',
        estado: 'COMPLETA',
        items: [{ id_producto: '', cantidad_recibida: '' }],
      });
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al registrar recepción'), 'error');
    } finally {
      setGuardandoRec(false);
    }
  };

  /* ── 3. Crear y recibir transferencia ── */
  const actualizarItemTransf = (idx, key, val) => {
    setTransf((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, [key]: val } : it)),
    }));
  };

  const crearTransferencia = async (e) => {
    e.preventDefault();
    if (!transf.id_almacen_origen || !transf.id_almacen_destino) {
      notify('Selecciona almacén de origen y destino', 'error');
      return;
    }
    if (String(transf.id_almacen_origen) === String(transf.id_almacen_destino)) {
      notify('El almacén de origen y destino deben ser distintos', 'error');
      return;
    }
    const itemsValidos = transf.items
      .filter((it) => it.id_producto && Number(it.cantidad_enviada) > 0)
      .map((it) => ({
        id_producto: Number(it.id_producto),
        cantidad_enviada: Number(it.cantidad_enviada),
      }));

    if (itemsValidos.length === 0) {
      notify('Agrega al menos un producto con cantidad válida', 'error');
      return;
    }

    const invOrigen = inventario.filter((i) => Number(i.id_almacen) === Number(transf.id_almacen_origen));
    if (invOrigen.length > 0) {
      for (const it of itemsValidos) {
        const disp = Number(invOrigen.find((i) => Number(i.id_producto) === it.id_producto)?.existencia_actual || 0);
        if (it.cantidad_enviada > disp) {
          notify(`⚠️ Stock insuficiente en origen para ${nombreProducto(it.id_producto)} (disponible: ${disp})`, 'error');
          return;
        }
      }
    }

    setGuardandoTransf(true);
    try {
      const { data } = await apiTransferencias.post('/transferencias', {
        id_almacen_origen: Number(transf.id_almacen_origen),
        id_almacen_destino: Number(transf.id_almacen_destino),
        items: itemsValidos,
      });
      notify(`✅ Transferencia #${data.id_transferencia} creada`);
      setTransf({
        id_almacen_origen: '',
        id_almacen_destino: '',
        items: [{ id_producto: '', cantidad_enviada: '' }],
      });
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al crear transferencia'), 'error');
    } finally {
      setGuardandoTransf(false);
    }
  };

  const recibirTransferencia = async (idT) => {
    setRecibiendoId(idT);
    try {
      await apiTransferencias.post(`/transferencias/${idT}/recibir`);
      notify(`📦 Transferencia #${idT} recibida y stock movido`);
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al recibir transferencia'), 'error');
    } finally {
      setRecibiendoId(null);
    }
  };

  const inventarioFiltrado = sedeFiltro
    ? inventario.filter((i) => Number(sedeIdDeAlmacen(i.id_almacen)) === Number(sedeFiltro))
    : inventario;

  const bajoMinimo = inventarioFiltrado.filter((i) => Number(i.existencia_actual) < Number(i.stock_minimo));

  const colInventario = [
    { key: 'sede', label: 'Sede', render: (r) => nombreSede(sedeIdDeAlmacen(r.id_almacen)) },
    { key: 'id_almacen', label: 'Almacén', bold: true, render: (r) => nombreAlmacen(r.id_almacen) },
    { key: 'id_producto', label: 'Producto', render: (r) => nombreProducto(r.id_producto) },
    {
      key: 'existencia_actual',
      label: 'Existencia',
      render: (r) => <span style={{ fontFamily: fonts.heading, fontWeight: 600, color: ACCENT }}>{r.existencia_actual}</span>,
    },
    { key: 'stock_minimo', label: 'Mínimo' },
    {
      key: 'estado',
      label: 'Estado',
      render: (r) =>
        Number(r.existencia_actual) < Number(r.stock_minimo)
          ? <Badge color={colors.error}>BAJO MÍNIMO</Badge>
          : <Badge color={colors.success}>OK</Badge>,
    },
  ];

  const colOrdenes = [
    { key: 'id_orden_compra', label: '# Orden', bold: true },
    { key: 'id_proveedor', label: 'Proveedor ID' },
    { key: 'id_almacen_destino', label: 'Almacén destino', render: (r) => nombreAlmacen(r.id_almacen_destino) },
    {
      key: 'fecha_orden',
      label: 'Fecha',
      render: (r) => (r.fecha_orden ? new Date(r.fecha_orden).toLocaleDateString('es-CO') : '—'),
    },
    {
      key: 'estado',
      label: 'Estado',
      render: (r) => <Badge color={COLOR_ESTADO_ORDEN[r.estado] || ACCENT}>{r.estado}</Badge>,
    },
  ];

  const colTransferencias = [
    { key: 'id_transferencia', label: '# Transf.', bold: true },
    { key: 'id_almacen_origen', label: 'Origen', render: (r) => nombreAlmacen(r.id_almacen_origen) },
    { key: 'id_almacen_destino', label: 'Destino', render: (r) => nombreAlmacen(r.id_almacen_destino) },
    {
      key: 'fecha_solicitud',
      label: 'Solicitud',
      render: (r) => (r.fecha_solicitud ? new Date(r.fecha_solicitud).toLocaleDateString('es-CO') : '—'),
    },
    {
      key: 'estado',
      label: 'Estado',
      render: (r) => <Badge color={COLOR_ESTADO_TRANSF[r.estado] || ACCENT}>{r.estado}</Badge>,
    },
    {
      key: 'acciones',
      label: 'Acción',
      render: (r) =>
        r.estado === 'RECIBIDA' || r.estado === 'ANULADA' ? (
          <span style={{ color: colors.textSecondary, fontSize: 13 }}>Finalizada</span>
        ) : (
          <Button
            variant="small"
            accent={ACCENT}
            disabled={recibiendoId === r.id_transferencia}
            onClick={() => recibirTransferencia(r.id_transferencia)}
            style={{ padding: '7px 14px', fontSize: '12px' }}
          >
            {recibiendoId === r.id_transferencia ? 'Recibiendo…' : '📦 Recibir'}
          </Button>
        ),
    },
  ];

  return (
    <PanelLayout rol="BODEGUERO">
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <Button variant={vista === 'inventario' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('inventario')}>
          📊 Inventario
        </Button>
        <Button variant={vista === 'recepciones' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('recepciones')}>
          🚚 Recepciones de compra
        </Button>
        <Button variant={vista === 'transferencias' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('transferencias')}>
          🔁 Transferencias
        </Button>
      </div>

      {loading ? (
        <Skeleton height="220px" />
      ) : vista === 'inventario' ? (
        <>
          <Card style={{ marginBottom: 24 }}>
            <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 16 }}>Registrar movimiento</h3>
            <form onSubmit={registrarMovimiento}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: 12 }}>
                {almacenes.length > 0 ? (
                  <div style={{ marginBottom: 16 }}>
                    <label style={lbl}>Almacén</label>
                    <select value={mov.id_almacen} onChange={(e) => setMov({ ...mov, id_almacen: e.target.value })} style={selectStyle} required>
                      <option value="">— Seleccionar —</option>
                      {almacenes.map((a) => (
                        <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <Input label="ID Almacén" type="number" accent={ACCENT} value={mov.id_almacen} onChange={(e) => setMov({ ...mov, id_almacen: e.target.value })} required />
                )}

                {productos.length > 0 ? (
                  <div style={{ marginBottom: 16 }}>
                    <label style={lbl}>Producto</label>
                    <select value={mov.id_producto} onChange={(e) => setMov({ ...mov, id_producto: e.target.value })} style={selectStyle} required>
                      <option value="">— Seleccionar —</option>
                      {productos.map((p) => (
                        <option key={p.id_producto} value={p.id_producto}>{p.nombre}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <Input label="ID Producto" type="number" accent={ACCENT} value={mov.id_producto} onChange={(e) => setMov({ ...mov, id_producto: e.target.value })} required />
                )}

                <div style={{ marginBottom: 16 }}>
                  <label style={lbl}>TIPO</label>
                  <select value={mov.tipo_movimiento} onChange={(e) => setMov({ ...mov, tipo_movimiento: e.target.value })} style={selectStyle}>
                    <option value="ENTRADA">ENTRADA</option>
                    <option value="SALIDA">SALIDA</option>
                    <option value="AJUSTE">AJUSTE</option>
                  </select>
                </div>
                <Input label="Cantidad" type="number" min="1" accent={ACCENT} value={mov.cantidad} onChange={(e) => setMov({ ...mov, cantidad: e.target.value })} required />
              </div>
              <Button type="submit" accent={ACCENT}>Registrar</Button>
            </form>
          </Card>

          <Card style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={iconBox}>⚠️</div>
              <div>
                <div style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: 28, color: bajoMinimo.length ? colors.error : ACCENT }}>
                  {bajoMinimo.length}
                </div>
                <div style={{ color: colors.textSecondary, fontFamily: fonts.body, fontSize: 14 }}>
                  productos bajo mínimo {sedeFiltro ? `en ${nombreSede(sedeFiltro)}` : '(todas las sedes)'}
                </div>
              </div>
            </div>

            {/* Filtro por sede */}
            {sedes.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 12, color: colors.textSecondary, textTransform: 'uppercase' }}>
                  Filtrar sede:
                </span>
                <Button
                  variant={sedeFiltro === '' ? 'small' : 'outline'}
                  accent={ACCENT}
                  onClick={() => setSedeFiltro('')}
                  style={{ padding: '6px 14px', fontSize: 12 }}
                >
                  Todas
                </Button>
                {sedes.map((s) => (
                  <Button
                    key={s.id_sede}
                    variant={String(sedeFiltro) === String(s.id_sede) ? 'small' : 'outline'}
                    accent={ACCENT}
                    onClick={() => setSedeFiltro(String(s.id_sede))}
                    style={{ padding: '6px 14px', fontSize: 12 }}
                  >
                    {s.nombre}
                  </Button>
                ))}
              </div>
            )}
          </Card>

          {inventarioFiltrado.length ? <Table columns={colInventario} data={inventarioFiltrado} accent={ACCENT} />
            : <Card><p style={{ color: colors.textSecondary }}>No hay existencias registradas{sedeFiltro ? ` en ${nombreSede(sedeFiltro)}` : ''}.</p></Card>}
        </>
      ) : vista === 'recepciones' ? (
        <>
          <Card style={{ marginBottom: 24 }}>
            <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 6 }}>🚚 Registrar recepción de compra</h3>
            <p style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 18 }}>
              Al guardar la recepción se suma automáticamente el stock al almacén destino de la orden.
            </p>
            <form onSubmit={registrarRecepcion}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px,1fr))', gap: 12 }}>
                {ordenes.length > 0 ? (
                  <div style={{ marginBottom: 16 }}>
                    <label style={lbl}>Orden de compra *</label>
                    <select
                      value={rec.id_orden_compra}
                      onChange={(e) => setRec({ ...rec, id_orden_compra: e.target.value })}
                      style={selectStyle}
                      required
                    >
                      <option value="">— Elegir orden —</option>
                      {ordenes.map((o) => (
                        <option key={o.id_orden_compra} value={o.id_orden_compra}>
                          Orden #{o.id_orden_compra} · {nombreAlmacen(o.id_almacen_destino)} ({o.estado})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <Input
                    label="ID Orden de compra *"
                    type="number"
                    accent={ACCENT}
                    value={rec.id_orden_compra}
                    onChange={(e) => setRec({ ...rec, id_orden_compra: e.target.value })}
                    required
                  />
                )}

                <div style={{ marginBottom: 16 }}>
                  <label style={lbl}>Estado de recepción</label>
                  <select
                    value={rec.estado}
                    onChange={(e) => setRec({ ...rec, estado: e.target.value })}
                    style={selectStyle}
                  >
                    <option value="COMPLETA">COMPLETA</option>
                    <option value="PARCIAL">PARCIAL</option>
                  </select>
                </div>
              </div>

              {/* Productos recibidos */}
              <div style={{ marginBottom: 16 }}>
                <label style={lbl}>Productos recibidos</label>
                {rec.items.map((it, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: 10, marginBottom: 10, alignItems: 'center' }}>
                    {productos.length > 0 ? (
                      <select
                        value={it.id_producto}
                        onChange={(e) => actualizarItemRec(idx, 'id_producto', e.target.value)}
                        style={selectStyle}
                        required
                      >
                        <option value="">— Producto —</option>
                        {productos.map((p) => (
                          <option key={p.id_producto} value={p.id_producto}>{p.nombre}</option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        placeholder="ID Producto"
                        type="number"
                        accent={ACCENT}
                        style={{ marginBottom: 0 }}
                        value={it.id_producto}
                        onChange={(e) => actualizarItemRec(idx, 'id_producto', e.target.value)}
                        required
                      />
                    )}
                    <Input
                      placeholder="Cantidad"
                      type="number"
                      min="1"
                      accent={ACCENT}
                      style={{ marginBottom: 0 }}
                      value={it.cantidad_recibida}
                      onChange={(e) => actualizarItemRec(idx, 'cantidad_recibida', e.target.value)}
                      required
                    />
                    {rec.items.length > 1 && (
                      <Button
                        type="button"
                        variant="outline"
                        accent={colors.error}
                        onClick={() => setRec((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }))}
                        style={{ padding: '10px 14px' }}
                      >
                        −
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  accent={ACCENT}
                  onClick={() => setRec((p) => ({ ...p, items: [...p.items, { id_producto: '', cantidad_recibida: '' }] }))}
                  style={{ padding: '8px 16px', fontSize: 13 }}
                >
                  + Agregar producto
                </Button>
              </div>

              <Button type="submit" accent={ACCENT} disabled={guardandoRec}>
                {guardandoRec ? 'Registrando…' : 'Registrar recepción'}
              </Button>
            </form>
          </Card>

          <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 12 }}>Órdenes de compra disponibles</h3>
          {ordenes.length ? <Table columns={colOrdenes} data={ordenes} accent={ACCENT} />
            : <Card><p style={{ color: colors.textSecondary }}>No hay órdenes de compra registradas.</p></Card>}
        </>
      ) : (
        <>
          <Card style={{ marginBottom: 24 }}>
            <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 6 }}>🔁 Crear transferencia entre almacenes</h3>
            <p style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 18 }}>
              Luego de crearla podrás recibirla en la tabla inferior para descontar del origen y sumar en destino.
            </p>
            <form onSubmit={crearTransferencia}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px,1fr))', gap: 12 }}>
                {almacenes.length > 0 ? (
                  <>
                    <div style={{ marginBottom: 16 }}>
                      <label style={lbl}>Almacén origen *</label>
                      <select
                        value={transf.id_almacen_origen}
                        onChange={(e) => {
                          const nuevoOrigen = e.target.value;
                          setTransf((prev) => ({
                            ...prev,
                            id_almacen_origen: nuevoOrigen,
                            id_almacen_destino:
                              String(prev.id_almacen_destino) === String(nuevoOrigen)
                                ? ''
                                : prev.id_almacen_destino,
                            items: [{ id_producto: '', cantidad_enviada: '' }],
                          }));
                        }}
                        style={selectStyle}
                        required
                      >
                        <option value="">— Seleccionar origen —</option>
                        {almacenes.map((a) => (
                          <option key={a.id_almacen} value={a.id_almacen}>
                            {a.nombre} ({nombreSede(a.id_sede)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ marginBottom: 16 }}>
                      <label style={lbl}>Almacén destino *</label>
                      <select
                        value={transf.id_almacen_destino}
                        onChange={(e) => setTransf({ ...transf, id_almacen_destino: e.target.value })}
                        style={selectStyle}
                        required
                      >
                        <option value="">— Seleccionar destino —</option>
                        {almacenes
                          .filter((a) => String(a.id_almacen) !== String(transf.id_almacen_origen))
                          .map((a) => (
                            <option key={a.id_almacen} value={a.id_almacen}>
                              {a.nombre} ({nombreSede(a.id_sede)})
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <Input label="ID Almacén origen *" type="number" accent={ACCENT} value={transf.id_almacen_origen} onChange={(e) => setTransf({ ...transf, id_almacen_origen: e.target.value })} required />
                    <Input label="ID Almacén destino *" type="number" accent={ACCENT} value={transf.id_almacen_destino} onChange={(e) => setTransf({ ...transf, id_almacen_destino: e.target.value })} required />
                  </>
                )}
              </div>

              {/* Comparativa en vivo de stock en Origen vs Destino */}
              {(transf.id_almacen_origen || transf.id_almacen_destino) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginBottom: 18 }}>
                  {[
                    { titulo: '📤 Disponible en Origen', idAlm: transf.id_almacen_origen, esOrigen: true },
                    { titulo: '📥 Existencias en Destino', idAlm: transf.id_almacen_destino, esOrigen: false },
                  ].map((panel) => {
                    const rows = panel.idAlm
                      ? inventario.filter((i) => Number(i.id_almacen) === Number(panel.idAlm))
                      : [];
                    return (
                      <div
                        key={panel.titulo}
                        style={{
                          background: colors.bg,
                          border: `1.5px solid ${colors.border}`,
                          borderRadius: 14,
                          padding: '14px 16px',
                        }}
                      >
                        <div style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: 14, color: colors.textPrimary, marginBottom: 4 }}>
                          {panel.titulo}
                        </div>
                        <div style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                          {panel.idAlm
                            ? `${nombreAlmacen(panel.idAlm)} · ${nombreSede(sedeIdDeAlmacen(panel.idAlm))}`
                            : 'Selecciona un almacén para ver su inventario'}
                        </div>
                        {panel.idAlm && (
                          rows.length === 0 ? (
                            <p style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary }}>Sin productos registrados aquí.</p>
                          ) : (
                            <div style={{ maxHeight: 170, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {rows.map((r) => {
                                const bajo = Number(r.existencia_actual) < Number(r.stock_minimo);
                                return (
                                  <div
                                    key={`${r.id_almacen}-${r.id_producto}`}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      background: colors.card,
                                      padding: '6px 10px',
                                      borderRadius: 10,
                                      fontSize: 13,
                                      fontFamily: fonts.body,
                                    }}
                                  >
                                    <span style={{ color: colors.textPrimary, fontWeight: 600 }}>
                                      {nombreProducto(r.id_producto)}
                                    </span>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      {bajo && <Badge color={colors.error} style={{ fontSize: 10, padding: '2px 7px' }}>Bajo mín.</Badge>}
                                      <strong style={{ fontFamily: fonts.heading, color: Number(r.existencia_actual) > 0 ? ACCENT : colors.error }}>
                                        {Number(r.existencia_actual)}
                                      </strong>
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ marginBottom: 16 }}>
                <label style={lbl}>Productos a transferir</label>
                {(() => {
                  const invOrigen = transf.id_almacen_origen
                    ? inventario.filter(
                        (i) =>
                          Number(i.id_almacen) === Number(transf.id_almacen_origen) &&
                          Number(i.existencia_actual) > 0
                      )
                    : [];
                  const productosDisponibles = transf.id_almacen_origen
                    ? invOrigen.map((i) => ({
                        id_producto: i.id_producto,
                        nombre: nombreProducto(i.id_producto),
                        disp: Number(i.existencia_actual),
                      }))
                    : [];

                  return transf.items.map((it, idx) => {
                    const selProd = productosDisponibles.find(
                      (p) => Number(p.id_producto) === Number(it.id_producto)
                    );
                    return (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: 10, marginBottom: 10, alignItems: 'center' }}>
                        {productos.length > 0 ? (
                          <select
                            value={it.id_producto}
                            disabled={!transf.id_almacen_origen || productosDisponibles.length === 0}
                            onChange={(e) => actualizarItemTransf(idx, 'id_producto', e.target.value)}
                            style={selectStyle}
                            required
                          >
                            <option value="">
                              {!transf.id_almacen_origen
                                ? '— Selecciona almacén origen primero —'
                                : productosDisponibles.length === 0
                                  ? '— Sin productos con stock en origen —'
                                  : '— Producto disponible —'}
                            </option>
                            {productosDisponibles.map((p) => (
                              <option key={p.id_producto} value={p.id_producto}>
                                {p.nombre} (Disp: {p.disp})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Input
                            placeholder="ID Producto"
                            type="number"
                            accent={ACCENT}
                            style={{ marginBottom: 0 }}
                            value={it.id_producto}
                            onChange={(e) => actualizarItemTransf(idx, 'id_producto', e.target.value)}
                            required
                          />
                        )}
                        <Input
                          placeholder="Cantidad"
                          type="number"
                          min="1"
                          max={selProd ? selProd.disp : undefined}
                          accent={ACCENT}
                          style={{ marginBottom: 0 }}
                          value={it.cantidad_enviada}
                          onChange={(e) => actualizarItemTransf(idx, 'cantidad_enviada', e.target.value)}
                          required
                        />
                        {transf.items.length > 1 && (
                          <Button
                            type="button"
                            variant="outline"
                            accent={colors.error}
                            onClick={() => setTransf((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }))}
                            style={{ padding: '10px 14px' }}
                          >
                            −
                          </Button>
                        )}
                      </div>
                    );
                  });
                })()}
                <Button
                  type="button"
                  variant="outline"
                  accent={ACCENT}
                  onClick={() => setTransf((p) => ({ ...p, items: [...p.items, { id_producto: '', cantidad_enviada: '' }] }))}
                  style={{ padding: '8px 16px', fontSize: 13 }}
                >
                  + Agregar producto
                </Button>
              </div>

              <Button type="submit" accent={ACCENT} disabled={guardandoTransf}>
                {guardandoTransf ? 'Creando…' : 'Crear transferencia'}
              </Button>
            </form>
          </Card>

          <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 12 }}>Transferencias registradas</h3>
          {transferencias.length ? <Table columns={colTransferencias} data={transferencias} accent={ACCENT} />
            : <Card><p style={{ color: colors.textSecondary }}>No hay transferencias registradas.</p></Card>}
        </>
      )}

      <Toast {...toast} />
    </PanelLayout>
  );
}

const iconBox = { width: 52, height: 52, borderRadius: 14, background: `${ACCENT}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 };
const lbl = { fontFamily: fonts.body, fontWeight: 700, fontSize: 13, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6, display: 'block' };
const selectStyle = { width: '100%', padding: '14px 16px', fontFamily: fonts.body, fontSize: 15, color: colors.textPrimary, background: colors.card, border: `2px solid ${colors.border}`, borderRadius: radius.input, outline: 'none', cursor: 'pointer' };
