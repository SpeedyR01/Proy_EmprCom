/* ─── PANEL AUDITOR — Reportes · Auditoría · Alertas (solo lectura) ─── */
import React, { useEffect, useState, useCallback } from 'react';
import { apiReportes } from '../../api';
import { colors, roles, fonts, radius, shadow } from '../../theme';
import PanelLayout from '../../components/PanelLayout';
import { Card, Button, Badge, Table, Skeleton } from '../../components/ui';
import { BarChartCard, DonutChartCard } from '../../components/Charts';

const ACCENT = roles.AUDITOR.accent;

/* ════════════════════════════════════════════════════════════════
   HELPER: renderizar una celda de forma inteligente
   ════════════════════════════════════════════════════════════════ */
function renderCelda(valor) {
  if (valor === null || valor === undefined) return <span style={{ color: colors.textSecondary }}>—</span>;
  if (typeof valor === 'boolean') return valor ? '✅' : '❌';

  const str = String(valor);

  // Fechas ISO
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    return new Date(str).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return new Date(str + 'T00:00:00').toLocaleDateString('es-CO');
  }

  // Montos (claves comunes)
  return str;
}

/* ════════════════════════════════════════════════════════════════
   COMPONENTE DE TABLA GENÉRICA (autocolumnas desde los datos)
   ════════════════════════════════════════════════════════════════ */
function TablaGenerica({ data, accentColor = ACCENT, moneyKeys = [], badgeKeys = {} }) {
  const [busqueda, setBusqueda] = useState('');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setBusqueda('');
  }, [data]);

  if (!data || data.length === 0) {
    return (
      <Card style={{ textAlign: 'center', padding: '40px' }}>
        <div style={{ fontSize: '36px', marginBottom: '8px' }}>📭</div>
        <p style={{ fontFamily: fonts.body, color: colors.textSecondary }}>No hay datos para este reporte.</p>
      </Card>
    );
  }

  const keys = Object.keys(data[0]);
  const q = busqueda.trim().toLowerCase();
  const filtrados = !q
    ? data
    : data.filter((row) =>
        keys.some((k) => {
          const val = row[k];
          if (val == null) return false;
          return String(val).toLowerCase().includes(q);
        })
      );

  return (
    <div>
      {/* Barra de búsqueda */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '420px' }}>
          <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '14px', pointerEvents: 'none' }}>
            🔍
          </span>
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Buscar en el reporte..."
            style={{
              width: '100%',
              padding: '10px 36px 10px 38px',
              fontFamily: fonts.body,
              fontSize: '14px',
              color: colors.textPrimary,
              background: colors.card,
              border: `2px solid ${focused ? accentColor : colors.border}`,
              borderRadius: radius.input,
              outline: 'none',
              transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
              boxShadow: focused ? `0 0 0 4px ${accentColor}18` : 'none',
            }}
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda('')}
              aria-label="Limpiar búsqueda"
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'transparent',
                color: colors.textSecondary,
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 700,
                padding: '2px 6px',
              }}
            >
              ✕
            </button>
          )}
        </div>
        {q && (
          <span style={{ fontFamily: fonts.body, fontSize: '13px', color: colors.textSecondary, fontWeight: 700 }}>
            {filtrados.length} de {data.length} resultado{filtrados.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      <div style={{ overflowX: 'auto', borderRadius: radius.card, border: `1px solid ${colors.border}` }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: fonts.body, fontSize: '13px' }}>
          <thead>
            <tr>
              {keys.map(k => (
                <th key={k} style={{
                  textAlign: 'left', padding: '12px 14px',
                  fontWeight: 700, fontSize: '11px', textTransform: 'uppercase',
                  letterSpacing: '0.6px', color: colors.textSecondary,
                  borderBottom: `2px solid ${colors.border}`, background: `${accentColor}08`,
                  whiteSpace: 'nowrap',
                }}>
                  {k.replace(/_/g, ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 ? (
              <tr>
                <td colSpan={keys.length} style={{ padding: '28px 16px', textAlign: 'center', color: colors.textSecondary }}>
                  No se encontraron resultados para "{busqueda}".
                </td>
              </tr>
            ) : (
              filtrados.map((row, i) => (
                <tr key={i}
                  style={{ borderBottom: i < filtrados.length - 1 ? `1px solid ${colors.border}` : 'none' }}
                  onMouseEnter={e => e.currentTarget.style.background = `${accentColor}06`}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  {keys.map(k => {
                    const v = row[k];
                    const esMoney = moneyKeys.includes(k);
                    const badgeCfg = badgeKeys[k];
                    const esAnomalia = k === 'veredicto' || k === 'veredicto_auditoria' || k === 'categoria_riesgo';

                    let contenido;
                    if (esMoney && v != null) {
                      contenido = (
                        <span style={{ fontFamily: fonts.heading, fontWeight: 600, color: accentColor }}>
                          ${Number(v).toLocaleString('es-CO')}
                        </span>
                      );
                    } else if (badgeCfg && v) {
                      const color = badgeCfg[v] || colors.textSecondary;
                      contenido = <Badge color={color}>{v}</Badge>;
                    } else if (esAnomalia && v) {
                      const isAnomaly = String(v).startsWith('ANOMALIA') || String(v) === 'Riesgo Alto';
                      contenido = <Badge color={isAnomaly ? colors.error : colors.success}>{v}</Badge>;
                    } else {
                      contenido = renderCelda(v);
                    }

                    return (
                      <td key={k} style={{ padding: '10px 14px', color: colors.textPrimary, verticalAlign: 'middle' }}>
                        {contenido}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   DEFINICIÓN DE REPORTES
   ════════════════════════════════════════════════════════════════ */
const REPORTES = [
  // ── Reportes consolidados ──────────────────────────────────────
  {
    id: 'inventario-consolidado', emoji: '📦', label: 'Inventario consolidado',
    grupo: 'reportes',
    desc: 'Existencias agrupadas por sede y producto (FDW multi-sede)',
    moneyKeys: [],
    chart: { type: 'bar', title: 'Top productos por existencia total', labelKey: 'nombre_producto', valueKey: 'existencia_total_consolidada', isMoney: false },
  },
  {
    id: 'productos-bajo-minimo', emoji: '⚠️', label: 'Productos bajo mínimo',
    grupo: 'reportes',
    desc: 'Productos cuya existencia actual está por debajo del stock mínimo',
    moneyKeys: [],
    chart: { type: 'bar', title: 'Mayor déficit de stock (unidades faltantes)', labelKey: 'nombre_producto', valueKey: 'unidades_faltantes', isMoney: false },
  },
  {
    id: 'ventas-sede-periodo', emoji: '📈', label: 'Ventas por sede y periodo',
    grupo: 'reportes',
    desc: 'Resumen de ventas confirmadas agrupadas por sede y mes',
    moneyKeys: ['total', 'ingreso', 'ingreso_mes', 'ingresos_totales', 'valor_venta', 'total_registrado'],
    chart: { type: 'bar', title: 'Ingresos por sede', labelKey: 'sede', valueKey: 'ingresos_totales', isMoney: true, aggregate: true },
  },
  {
    id: 'compras-por-proveedor', emoji: '🤝', label: 'Compras por proveedor',
    grupo: 'reportes',
    desc: 'Monto comprado por proveedor con participación porcentual',
    moneyKeys: ['monto_comprado', 'monto_total', 'inversion_total'],
    chart: { type: 'bar', title: 'Inversión por proveedor', labelKey: 'nombre_proveedor', valueKey: 'inversion_total', isMoney: true },
  },
  {
    id: 'saldos-por-venta', emoji: '💰', label: 'Saldos pendientes',
    grupo: 'reportes',
    desc: 'Ventas con saldo sin pagar, ranking de deuda y clasificación de riesgo',
    moneyKeys: ['valor_venta', 'total_pagado', 'saldo_pendiente'],
    badgeKeys: { categoria_riesgo: { 'Riesgo Alto': colors.error, 'Pendiente Normal': '#E08A00', 'Pagado': colors.success } },
    chart: { type: 'bar', title: 'Mayores saldos pendientes por cliente', labelKey: 'cliente', valueKey: 'saldo_pendiente', isMoney: true, aggregate: true },
  },
  {
    id: 'devoluciones-por-motivo', emoji: '↩️', label: 'Devoluciones por motivo',
    grupo: 'reportes',
    desc: 'Devoluciones agrupadas por sede, motivo y condición del producto',
    moneyKeys: [],
    badgeKeys: { condicion_producto: { BUENO: colors.success, 'DAÑADO': colors.error } },
    chart: { type: 'bar', title: 'Unidades devueltas por motivo', labelKey: 'motivo', valueKey: 'unidades_devueltas', isMoney: false, aggregate: true },
  },
  {
    id: 'resumen-por-sede', emoji: '🏢', label: 'Resumen por sede',
    grupo: 'reportes',
    desc: 'Vista ejecutiva integral: empleados, ventas, ingresos y devoluciones por sede',
    moneyKeys: ['ingresos', 'ingresos_confirmados'],
    chart: { type: 'bar', title: 'Ingresos confirmados por sede', labelKey: 'sede', valueKey: 'ingresos_confirmados', isMoney: true },
  },
  {
    id: 'transferencias-consolidado', emoji: '🔁', label: 'Reporte de transferencias',
    grupo: 'reportes',
    desc: 'Transferencias entre almacenes: enviado vs recibido e incidencias (FDW)',
    moneyKeys: [],
    badgeKeys: {
      estado: { SOLICITADA: '#E08A00', DESPACHADA: '#4C6EF5', RECIBIDA: colors.success, ANULADA: colors.error },
      estado_item: { INCIDENCIA: colors.error, OK: colors.success },
    },
    chart: { type: 'donut', title: 'Transferencias por estado', groupKey: 'estado', totalLabel: 'Ítems' },
  },
  // ── Alertas ───────────────────────────────────────────────────
  {
    id: 'alertas/productos-bajo-minimo', emoji: '🔴', label: 'Alerta: bajo stock',
    grupo: 'alertas',
    desc: 'Productos cuya existencia cayó por debajo del mínimo → requieren reposición urgente',
    moneyKeys: [],
    chart: { type: 'bar', title: 'Déficit por producto bajo mínimo', labelKey: 'producto', valueKey: 'deficit', isMoney: false },
  },
  {
    id: 'alertas/ventas-sin-pago', emoji: '💸', label: 'Alerta: ventas sin pago',
    grupo: 'alertas',
    desc: 'Ventas confirmadas con saldo pendiente (posibles deudas o pagos incompletos)',
    moneyKeys: ['valor_venta', 'total_pagado', 'saldo_pendiente'],
    badgeKeys: { categoria_riesgo: { 'Riesgo Alto': colors.error, 'Pendiente Normal': '#E08A00' } },
    chart: { type: 'donut', title: 'Distribución por riesgo de deuda', groupKey: 'categoria_riesgo', totalLabel: 'Ventas' },
  },
  {
    id: 'alertas/devoluciones-anomalas', emoji: '🚨', label: 'Alerta: devoluciones anómalas',
    grupo: 'alertas',
    desc: 'Devoluciones que superan lo vendido o de productos que no pertenecen a la venta',
    moneyKeys: [],
  },
  // ── Auditoría ─────────────────────────────────────────────────
  {
    id: 'auditoria/accesos', emoji: '🗂️', label: 'Auditoría de accesos',
    grupo: 'auditoria',
    desc: 'Registro de quién inició sesión, qué consultó y cuándo (últimos 200 registros)',
    moneyKeys: [],
    badgeKeys: { accion: { 'LOGIN': ACCENT, 'CONSULTA': colors.success, 'ERROR': colors.error } },
    chart: { type: 'bar', title: 'Actividad por usuario (últimos 200 eventos)', labelKey: 'nombre_usuario', countRows: true },
  },
];

const GRUPOS = [
  { id: 'estadisticas', label: '📈 Estadísticas', desc: 'Resumen visual del negocio' },
  { id: 'reportes',     label: '📊 Reportes',     desc: 'Vistas consolidadas del FDW' },
  { id: 'alertas',      label: '🚨 Alertas',      desc: 'Anomalías y riesgos detectados' },
  { id: 'auditoria',    label: '🗂️ Auditoría',    desc: 'Registro de accesos al sistema' },
];

/* ════════════════════════════════════════════════════════════════
   HELPER: construir gráfica automática de un reporte
   ════════════════════════════════════════════════════════════════ */
function GraficaReporte({ data, chart }) {
  if (!chart || !data || data.length === 0) return null;

  if (chart.type === 'donut') {
    const counts = {};
    data.forEach((row) => {
      const key = row[chart.groupKey] || 'Sin definir';
      counts[key] = (counts[key] || 0) + 1;
    });
    const colorMap = {
      RECIBIDA: colors.success,
      OK: colors.success,
      Pagado: colors.success,
      SOLICITADA: '#E08A00',
      'Pendiente Normal': '#E08A00',
      DESPACHADA: '#4C6EF5',
      ANULADA: colors.error,
      'Riesgo Alto': colors.error,
      INCIDENCIA: colors.error,
    };
    const items = Object.entries(counts).map(([label, value]) => ({
      label,
      value,
      color: colorMap[label],
    }));
    return (
      <div style={{ marginBottom: '20px' }}>
        <DonutChartCard title={`📊 ${chart.title}`} items={items} totalLabel={chart.totalLabel || 'Total'} />
      </div>
    );
  }

  let items = [];
  if (chart.countRows) {
    const counts = {};
    data.forEach((row) => {
      const k = row[chart.labelKey] || 'Otro';
      counts[k] = (counts[k] || 0) + 1;
    });
    items = Object.entries(counts).map(([label, value]) => ({ label, value }));
  } else if (chart.aggregate) {
    const sums = {};
    data.forEach((row) => {
      const k = row[chart.labelKey] || 'Otro';
      sums[k] = (sums[k] || 0) + Number(row[chart.valueKey] || 0);
    });
    items = Object.entries(sums).map(([label, value]) => ({ label, value }));
  } else {
    items = data.map((row) => ({
      label: String(row[chart.labelKey] || '—'),
      value: Number(row[chart.valueKey] || 0),
    }));
  }

  if (items.every((i) => i.value <= 0)) return null;

  return (
    <div style={{ marginBottom: '20px' }}>
      <BarChartCard title={`📊 ${chart.title}`} items={items} isMoney={chart.isMoney} accent={ACCENT} />
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   SECCIÓN: ESTADÍSTICAS DEL NEGOCIO (Dashboard visual)
   ════════════════════════════════════════════════════════════════ */
function SeccionEstadisticas() {
  const [loading, setLoading] = useState(true);
  const [resumen, setResumen] = useState([]);
  const [compras, setCompras] = useState([]);
  const [saldos, setSaldos] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);

  useEffect(() => {
    setLoading(true);
    Promise.allSettled([
      apiReportes.get('/reportes/resumen-por-sede'),
      apiReportes.get('/reportes/compras-por-proveedor'),
      apiReportes.get('/reportes/saldos-por-venta'),
      apiReportes.get('/reportes/inventario-consolidado'),
      apiReportes.get('/reportes/devoluciones-por-motivo'),
    ])
      .then(([r1, r2, r3, r4, r5]) => {
        if (r1.status === 'fulfilled') setResumen(r1.value.data);
        if (r2.status === 'fulfilled') setCompras(r2.value.data);
        if (r3.status === 'fulfilled') setSaldos(r3.value.data);
        if (r4.status === 'fulfilled') setInventario(r4.value.data);
        if (r5.status === 'fulfilled') setDevoluciones(r5.value.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
        {[1, 2, 3, 4].map((n) => <Skeleton key={n} height="220px" />)}
      </div>
    );
  }

  const totalIngresos = resumen.reduce((s, r) => s + Number(r.ingresos_confirmados || 0), 0);
  const totalPedidos = resumen.reduce((s, r) => s + Number(r.pedidos_totales || 0), 0);
  const totalCompras = compras.reduce((s, r) => s + Number(r.inversion_total || 0), 0);
  const totalPorCobrar = saldos.reduce((s, r) => s + Math.max(0, Number(r.saldo_pendiente || 0)), 0);

  const kpis = [
    { emoji: '💰', label: 'Ingresos confirmados', valor: `$${totalIngresos.toLocaleString('es-CO')}`, color: colors.success },
    { emoji: '🛍️', label: 'Pedidos registrados', valor: totalPedidos.toLocaleString('es-CO'), color: ACCENT },
    { emoji: '🤝', label: 'Inversión en compras', valor: `$${totalCompras.toLocaleString('es-CO')}`, color: '#0FA3B1' },
    { emoji: '⏳', label: 'Cartera por cobrar', valor: `$${totalPorCobrar.toLocaleString('es-CO')}`, color: totalPorCobrar > 0 ? '#E08A00' : colors.success },
  ];

  // Datos dona cartera
  const pagadas = saldos.filter((s) => Number(s.saldo_pendiente || 0) <= 0).length;
  const riesgoAlto = saldos.filter((s) => Number(s.saldo_pendiente || 0) > 500000).length;
  const pendienteNorm = saldos.length - pagadas - riesgoAlto;

  // Datos dona inventario
  const invOk = inventario.filter((i) => i.estado_stock === 'OK').length;
  const invBajo = inventario.filter((i) => i.estado_stock === 'BAJO MINIMO').length;

  // Datos dona devoluciones por condición
  const devBueno = devoluciones
    .filter((d) => d.condicion_producto === 'BUENO')
    .reduce((s, d) => s + Number(d.unidades_devueltas || 0), 0);
  const devDanado = devoluciones
    .filter((d) => d.condicion_producto !== 'BUENO')
    .reduce((s, d) => s + Number(d.unidades_devueltas || 0), 0);

  return (
    <div className="animate-fadeInUp">
      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {kpis.map((k) => (
          <Card key={k.label} style={{ textAlign: 'center', padding: '20px' }}>
            <div style={{ fontSize: '28px', marginBottom: '6px' }}>{k.emoji}</div>
            <div style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: '24px', color: k.color }}>
              {k.valor}
            </div>
            <div style={{ fontFamily: fonts.body, fontSize: '13px', color: colors.textSecondary, marginTop: '4px' }}>
              {k.label}
            </div>
          </Card>
        ))}
      </div>

      {/* Gráficas 2x2 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
        <BarChartCard
          title="🏢 Ingresos por sede"
          subtitle="Ventas confirmadas acumuladas"
          items={resumen.map((r) => ({ label: r.sede, value: Number(r.ingresos_confirmados || 0) }))}
          isMoney
          accent={ACCENT}
        />

        <BarChartCard
          title="🤝 Compras por proveedor"
          subtitle="Inversión total en órdenes no anuladas"
          items={compras.map((c) => ({ label: c.nombre_proveedor, value: Number(c.inversion_total || 0) }))}
          isMoney
          accent="#0FA3B1"
        />

        <DonutChartCard
          title="💳 Estado de cartera"
          subtitle="Distribución de ventas confirmadas"
          totalLabel="Ventas"
          items={[
            { label: 'Pagado', value: pagadas, color: colors.success },
            { label: 'Pendiente normal', value: pendienteNorm, color: '#E08A00' },
            { label: 'Riesgo alto (> $500k)', value: riesgoAlto, color: colors.error },
          ]}
        />

        <DonutChartCard
          title="📦 Salud de inventario y devoluciones"
          subtitle={`Inventario: ${invOk} OK / ${invBajo} bajo mínimo`}
          totalLabel="Referencias"
          items={[
            { label: 'Stock OK', value: invOk, color: colors.success },
            { label: 'Stock bajo mínimo', value: invBajo, color: colors.error },
            ...(devBueno + devDanado > 0
              ? [
                  { label: 'Unid. devueltas (Bueno)', value: devBueno, color: '#4C6EF5' },
                  { label: 'Unid. devueltas (Dañado)', value: devDanado, color: '#E08A00' },
                ]
              : []),
          ]}
        />
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   COMPONENTE PRINCIPAL
   ════════════════════════════════════════════════════════════════ */
export default function Auditor() {
  const [grupo,    setGrupo]    = useState('estadisticas');
  const [reporte,  setReporte]  = useState(null);     // id del reporte activo
  const [data,     setData]     = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const reportesDelGrupo = REPORTES.filter(r => r.grupo === grupo);
  const reporteActivo    = REPORTES.find(r => r.id === reporte);

  const cargar = useCallback((id) => {
    if (!id) return;
    setLoading(true);
    setError('');
    setData([]);
    apiReportes.get(`/reportes/${id}`)
      .then(r => setData(r.data))
      .catch(e => {
        const msg = e.response?.data?.error || e.message || 'Error al cargar el reporte';
        setError(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  /* Al cambiar de reporte */
  const seleccionar = (id) => {
    setReporte(id);
    cargar(id);
  };

  /* Al cambiar de grupo, limpiar selección */
  const cambiarGrupo = (g) => {
    setGrupo(g);
    setReporte(null);
    setData([]);
    setError('');
  };

  return (
    <PanelLayout rol="AUDITOR">
      {/* Banner solo lectura */}
      <div style={{
        background: `${ACCENT}0d`, border: `1px solid ${ACCENT}30`,
        borderRadius: radius.card, padding: '12px 20px',
        marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px',
      }}>
        <span style={{ fontSize: '20px' }}>🔍</span>
        <p style={{ fontFamily: fonts.body, fontSize: '14px', color: colors.textSecondary, margin: 0 }}>
          Vista de <strong>solo lectura</strong>. El auditor consulta sin modificar ningún dato.
        </p>
      </div>

      {/* ─── Tabs de grupo ─── */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '24px', flexWrap: 'wrap' }}>
        {GRUPOS.map(g => (
          <button
            key={g.id}
            onClick={() => cambiarGrupo(g.id)}
            style={{
              fontFamily: fonts.body, fontWeight: 700, fontSize: '14px',
              padding: '10px 22px', borderRadius: radius.button,
              border: `2px solid ${grupo === g.id ? ACCENT : colors.border}`,
              background: grupo === g.id ? ACCENT : 'transparent',
              color: grupo === g.id ? '#fff' : colors.textSecondary,
              cursor: 'pointer', transition: 'all 0.2s ease',
            }}
          >
            {g.label}
          </button>
        ))}
      </div>

      {/* ─── Contenido: Estadísticas o Reportes ─── */}
      {grupo === 'estadisticas' ? (
        <SeccionEstadisticas />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '20px', alignItems: 'start' }}>

          {/* Sidebar con lista de reportes del grupo */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {reportesDelGrupo.map(r => (
              <button
                key={r.id}
                onClick={() => seleccionar(r.id)}
                style={{
                  fontFamily: fonts.body, fontWeight: reporte === r.id ? 700 : 400,
                  fontSize: '13px', textAlign: 'left',
                  padding: '12px 16px', borderRadius: '14px', cursor: 'pointer',
                  border: `2px solid ${reporte === r.id ? ACCENT : 'transparent'}`,
                  background: reporte === r.id ? `${ACCENT}10` : colors.card,
                  color: reporte === r.id ? ACCENT : colors.textPrimary,
                  boxShadow: shadow.card,
                  transition: 'all 0.2s ease',
                  display: 'flex', alignItems: 'flex-start', gap: '8px',
                }}
              >
                <span style={{ fontSize: '18px', flexShrink: 0 }}>{r.emoji}</span>
                <span>{r.label}</span>
              </button>
            ))}
          </div>

          {/* Área de contenido */}
          <div>
            {!reporte ? (
              /* Estado vacío: elegir reporte */
              <Card style={{ textAlign: 'center', padding: '64px 40px' }}>
                <div style={{ fontSize: '56px', marginBottom: '16px' }}>👈</div>
                <h3 style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: '20px', color: colors.textPrimary, marginBottom: '8px' }}>
                  Selecciona un reporte
                </h3>
                <p style={{ fontFamily: fonts.body, fontSize: '14px', color: colors.textSecondary }}>
                  Elige uno del panel izquierdo para visualizar los datos.
                </p>
              </Card>
            ) : loading ? (
              /* Cargando */
              <Card>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <Skeleton height="20px" width="40%" />
                  <Skeleton height="40px" />
                  {[1,2,3,4,5].map(n => <Skeleton key={n} height="36px" />)}
                </div>
              </Card>
            ) : error ? (
              /* Error */
              <Card style={{ textAlign: 'center', padding: '48px' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>🌐</div>
                <h3 style={{ fontFamily: fonts.heading, fontWeight: 600, color: colors.error, marginBottom: '8px' }}>
                  No se pudo cargar el reporte
                </h3>
                <p style={{ fontFamily: fonts.body, fontSize: '13px', color: colors.textSecondary, marginBottom: '16px' }}>
                  {error}
                </p>
                <Button accent={ACCENT} variant="outline" onClick={() => cargar(reporte)}>
                  Reintentar
                </Button>
              </Card>
            ) : (
              /* Datos */
              <div>
                {/* Cabecera del reporte */}
                <div style={{ marginBottom: '16px' }}>
                  <h2 style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: '20px', color: colors.textPrimary, marginBottom: '4px' }}>
                    {reporteActivo?.emoji} {reporteActivo?.label}
                  </h2>
                  <p style={{ fontFamily: fonts.body, fontSize: '13px', color: colors.textSecondary }}>
                    {reporteActivo?.desc} · <strong style={{ color: ACCENT }}>{data.length}</strong> registro{data.length !== 1 ? 's' : ''}
                  </p>
                </div>

                {/* Gráfica automática del reporte */}
                <GraficaReporte data={data} chart={reporteActivo?.chart} />

                <TablaGenerica
                  data={data}
                  accentColor={ACCENT}
                  moneyKeys={reporteActivo?.moneyKeys || []}
                  badgeKeys={reporteActivo?.badgeKeys || {}}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </PanelLayout>
  );
}
