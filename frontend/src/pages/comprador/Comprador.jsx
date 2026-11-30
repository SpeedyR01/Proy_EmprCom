/* ─── PANEL COMPRADOR (funcional, conectado al back) ─── */
import React, { useEffect, useState, useCallback } from 'react';
import { apiCatalogo, apiCompras } from '../../api';
import { colors, roles, fonts, radius } from '../../theme';
import PanelLayout from '../../components/PanelLayout';
import { Card, Table, Button, Input, Badge, Toast, Skeleton } from '../../components/ui';

const ACCENT = roles.COMPRADOR.accent;
const ESTADOS_ORDEN = ['BORRADOR', 'ENVIADA', 'RECIBIDA', 'ANULADA'];
const COLOR_ESTADO = {
  BORRADOR: colors.textSecondary,
  ENVIADA: ACCENT,
  RECIBIDA: colors.success,
  ANULADA: colors.error,
};

export default function Comprador() {
  const [vista, setVista] = useState('ordenes'); // 'ordenes' | 'proveedores'
  const [ordenes, setOrdenes] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });

  // Form proveedor (crear / editar)
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmEliminarId, setConfirmEliminarId] = useState(null);
  const [eliminandoId, setEliminandoId] = useState(null);
  const [prov, setProv] = useState({ identificacion: '', razon_social: '', ciudad: '', correo: '', telefono: '' });

  // Cambio de estado en órdenes
  const [estadoSel, setEstadoSel] = useState({});
  const [actualizandoOrdenId, setActualizandoOrdenId] = useState(null);

  const notify = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast({ visible: false, message: '', type }), 3000);
  };

  const cargar = useCallback(() => {
    setLoading(true);
    Promise.all([
      apiCompras.get('/compras/ordenes').then((r) => r.data).catch(() => []),
      apiCatalogo.get('/catalogo/proveedores').then((r) => r.data).catch(() => []),
    ]).then(([o, p]) => {
      setOrdenes(o);
      setProveedores(p);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const abrirNuevoProv = () => {
    setEditandoId(null);
    setProv({ identificacion: '', razon_social: '', ciudad: '', correo: '', telefono: '' });
    setMostrarForm(true);
  };

  const abrirEditarProv = (row) => {
    setEditandoId(row.id_proveedor);
    setProv({
      identificacion: row.identificacion || '',
      razon_social: row.razon_social || '',
      ciudad: row.ciudad || '',
      correo: row.correo || '',
      telefono: row.telefono || '',
    });
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelarForm = () => {
    setMostrarForm(false);
    setEditandoId(null);
    setProv({ identificacion: '', razon_social: '', ciudad: '', correo: '', telefono: '' });
  };

  const guardarProveedor = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      if (editandoId) {
        await apiCatalogo.put(`/catalogo/proveedores/${editandoId}`, prov);
        notify('✅ Proveedor actualizado');
      } else {
        await apiCatalogo.post('/catalogo/proveedores', prov);
        notify('✅ Proveedor creado');
      }
      cancelarForm();
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al guardar proveedor'), 'error');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarProveedor = async (id) => {
    setEliminandoId(id);
    try {
      await apiCatalogo.delete(`/catalogo/proveedores/${id}`);
      notify('🗑️ Proveedor eliminado');
      setConfirmEliminarId(null);
      if (editandoId === id) cancelarForm();
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al eliminar proveedor'), 'error');
    } finally {
      setEliminandoId(null);
    }
  };

  const cambiarEstadoOrden = async (idOrden, estadoActual) => {
    const nuevoEstado = estadoSel[idOrden] || estadoActual;
    if (nuevoEstado === estadoActual) {
      notify('Selecciona un estado diferente para actualizar', 'error');
      return;
    }
    setActualizandoOrdenId(idOrden);
    try {
      await apiCompras.patch(`/compras/ordenes/${idOrden}/estado`, { estado: nuevoEstado });
      notify(`✅ Orden #${idOrden} actualizada a ${nuevoEstado}`);
      cargar();
    } catch (err) {
      notify('❌ ' + (err.response?.data?.error || 'Error al cambiar estado'), 'error');
    } finally {
      setActualizandoOrdenId(null);
    }
  };

  const colOrdenes = [
    { key: 'id_orden_compra', label: '# Orden', bold: true },
    { key: 'id_proveedor', label: 'Proveedor' },
    { key: 'id_almacen_destino', label: 'Almacén destino' },
    {
      key: 'fecha_orden',
      label: 'Fecha',
      render: (r) => r.fecha_orden ? new Date(r.fecha_orden).toLocaleDateString('es-CO') : '—',
    },
    {
      key: 'estado',
      label: 'Estado',
      render: (r) => <Badge color={COLOR_ESTADO[r.estado] || ACCENT}>{r.estado}</Badge>,
    },
    {
      key: 'acciones',
      label: 'Cambiar estado',
      render: (r) => (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={estadoSel[r.id_orden_compra] || r.estado}
            onChange={(e) => setEstadoSel((prev) => ({ ...prev, [r.id_orden_compra]: e.target.value }))}
            style={selectStyle}
          >
            {ESTADOS_ORDEN.map((est) => (
              <option key={est} value={est}>{est}</option>
            ))}
          </select>
          <Button
            variant="small"
            accent={ACCENT}
            disabled={actualizandoOrdenId === r.id_orden_compra}
            onClick={() => cambiarEstadoOrden(r.id_orden_compra, r.estado)}
            style={{ padding: '7px 14px', fontSize: '12px' }}
          >
            {actualizandoOrdenId === r.id_orden_compra ? '…' : 'Actualizar'}
          </Button>
        </div>
      ),
    },
  ];

  const colProv = [
    { key: 'id_proveedor', label: 'ID', bold: true },
    { key: 'identificacion', label: 'NIT' },
    { key: 'razon_social', label: 'Razón social', bold: true },
    { key: 'ciudad', label: 'Ciudad' },
    { key: 'correo', label: 'Correo' },
    { key: 'telefono', label: 'Teléfono' },
    {
      key: 'acciones',
      label: 'Acciones',
      render: (row) => (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            accent={ACCENT}
            onClick={() => abrirEditarProv(row)}
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            ✏️ Editar
          </Button>
          {confirmEliminarId === row.id_proveedor ? (
            <>
              <Button
                variant="small"
                accent={colors.error}
                disabled={eliminandoId === row.id_proveedor}
                onClick={() => eliminarProveedor(row.id_proveedor)}
                style={{ padding: '6px 12px', fontSize: '12px' }}
              >
                {eliminandoId === row.id_proveedor ? '…' : 'Confirmar'}
              </Button>
              <Button
                variant="outline"
                accent={colors.textSecondary}
                onClick={() => setConfirmEliminarId(null)}
                style={{ padding: '6px 10px', fontSize: '12px' }}
              >
                Cancelar
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              accent={colors.error}
              onClick={() => setConfirmEliminarId(row.id_proveedor)}
              style={{ padding: '6px 12px', fontSize: '12px' }}
            >
              🗑️ Eliminar
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PanelLayout rol="COMPRADOR">
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <Button variant={vista === 'ordenes' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('ordenes')}>
          📝 Órdenes de compra
        </Button>
        <Button variant={vista === 'proveedores' ? 'primary' : 'outline'} accent={ACCENT} onClick={() => setVista('proveedores')}>
          🤝 Proveedores
        </Button>
      </div>

      {loading ? (
        <Skeleton height="200px" />
      ) : vista === 'ordenes' ? (
        <>
          <Card style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={iconBox}>📝</div>
            <div>
              <div style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: 28, color: ACCENT }}>{ordenes.length}</div>
              <div style={{ color: colors.textSecondary, fontFamily: fonts.body, fontSize: 14 }}>órdenes de compra</div>
            </div>
          </Card>
          {ordenes.length ? <Table columns={colOrdenes} data={ordenes} accent={ACCENT} />
            : <Card><p style={{ color: colors.textSecondary }}>No hay órdenes registradas.</p></Card>}
        </>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: 20, color: colors.textPrimary, marginBottom: 2 }}>
                🤝 Proveedores
              </h2>
              <p style={{ fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary }}>
                {proveedores.length} proveedor{proveedores.length !== 1 ? 'es' : ''} activo{proveedores.length !== 1 ? 's' : ''}
              </p>
            </div>
            <Button accent={ACCENT} onClick={() => (mostrarForm ? cancelarForm() : abrirNuevoProv())}>
              {mostrarForm ? 'Cancelar' : '+ Nuevo proveedor'}
            </Button>
          </div>

          {mostrarForm && (
            <Card style={{ marginBottom: 24 }} className="animate-fadeInUp">
              <h3 style={{ fontFamily: fonts.heading, color: colors.textPrimary, marginBottom: 16 }}>
                {editandoId ? '✏️ Editar proveedor' : 'Nuevo proveedor'}
              </h3>
              <form onSubmit={guardarProveedor}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px,1fr))', gap: 12 }}>
                  <Input label="NIT *" accent={ACCENT} value={prov.identificacion} onChange={(e) => setProv({ ...prov, identificacion: e.target.value })} required />
                  <Input label="Razón social *" accent={ACCENT} value={prov.razon_social} onChange={(e) => setProv({ ...prov, razon_social: e.target.value })} required />
                  <Input label="Ciudad" accent={ACCENT} value={prov.ciudad} onChange={(e) => setProv({ ...prov, ciudad: e.target.value })} />
                  <Input label="Correo" accent={ACCENT} value={prov.correo} onChange={(e) => setProv({ ...prov, correo: e.target.value })} />
                  <Input label="Teléfono" accent={ACCENT} value={prov.telefono} onChange={(e) => setProv({ ...prov, telefono: e.target.value })} />
                </div>
                <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                  <Button type="submit" accent={ACCENT} disabled={guardando}>
                    {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Guardar proveedor'}
                  </Button>
                  {editandoId && (
                    <Button type="button" variant="outline" accent={colors.textSecondary} onClick={cancelarForm}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </Card>
          )}

          {proveedores.length ? <Table columns={colProv} data={proveedores} accent={ACCENT} />
            : <Card><p style={{ color: colors.textSecondary }}>No hay proveedores.</p></Card>}
        </>
      )}

      <Toast {...toast} />
    </PanelLayout>
  );
}

const iconBox = {
  width: 52, height: 52, borderRadius: 14, background: `${ACCENT}15`,
  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24,
};

const selectStyle = {
  padding: '8px 12px',
  fontFamily: fonts.body,
  fontSize: '13px',
  fontWeight: 700,
  color: colors.textPrimary,
  background: colors.card,
  border: `2px solid ${colors.border}`,
  borderRadius: radius.input,
  outline: 'none',
  cursor: 'pointer',
};
