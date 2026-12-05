/* ─── COMPONENTES DE GRÁFICAS (SVG + CSS, sin dependencias externas) ─── */
import React from 'react';
import { colors, fonts, radius, shadow } from '../theme';

const PALETTE = ['#4C6EF5', '#2FB67C', '#FF7A59', '#E08A00', '#0FA3B1', '#6C5CE7', '#E5484D', '#845EF7'];

export function BarChartCard({ title, subtitle, items = [], isMoney = false, accent = '#4C6EF5', maxItems = 8 }) {
  const sorted = [...items]
    .filter((i) => Number(i.value) > 0)
    .sort((a, b) => Number(b.value) - Number(a.value))
    .slice(0, maxItems);

  const maxVal = sorted.length ? Math.max(...sorted.map((i) => Number(i.value))) : 1;
  const total = sorted.reduce((s, i) => s + Number(i.value), 0);

  const fmt = (v) =>
    isMoney ? `$${Number(v).toLocaleString('es-CO')}` : Number(v).toLocaleString('es-CO');

  return (
    <div
      style={{
        background: colors.card,
        borderRadius: radius.card,
        boxShadow: shadow.card,
        padding: '22px 24px',
        border: `1px solid ${colors.border}`,
      }}
    >
      <div style={{ marginBottom: '16px' }}>
        <h3 style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: '17px', color: colors.textPrimary, marginBottom: '2px' }}>
          {title}
        </h3>
        {subtitle && (
          <p style={{ fontFamily: fonts.body, fontSize: '12px', color: colors.textSecondary, margin: 0 }}>
            {subtitle}
          </p>
        )}
      </div>

      {sorted.length === 0 ? (
        <p style={{ fontFamily: fonts.body, fontSize: '13px', color: colors.textSecondary, padding: '20px 0', textAlign: 'center' }}>
          Sin datos numéricos para graficar.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {sorted.map((item, idx) => {
            const val = Number(item.value);
            const pctWidth = Math.max(4, Math.round((val / maxVal) * 100));
            const pctTotal = total > 0 ? Math.round((val / total) * 100) : 0;
            const barColor = item.color || PALETTE[idx % PALETTE.length] || accent;

            return (
              <div key={`${item.label}-${idx}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', marginBottom: '4px' }}>
                  <span
                    title={item.label}
                    style={{
                      fontFamily: fonts.body,
                      fontWeight: 700,
                      fontSize: '13px',
                      color: colors.textPrimary,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: '62%',
                    }}
                  >
                    {item.label}
                  </span>
                  <span style={{ fontFamily: fonts.body, fontSize: '12px', color: colors.textSecondary, whiteSpace: 'nowrap' }}>
                    <strong style={{ fontFamily: fonts.heading, color: barColor, fontSize: '14px' }}>{fmt(val)}</strong>
                    {' '}({pctTotal}%)
                  </span>
                </div>
                <div
                  style={{
                    height: '10px',
                    width: '100%',
                    borderRadius: '999px',
                    background: `${barColor}18`,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${pctWidth}%`,
                      borderRadius: '999px',
                      background: barColor,
                      transition: 'width 0.5s ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DonutChartCard({ title, subtitle, items = [], totalLabel = 'Total' }) {
  const validos = items.filter((i) => Number(i.value) > 0);
  const total = validos.reduce((s, i) => s + Number(i.value), 0);

  const size = 140;
  const stroke = 22;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  let offset = 0;

  return (
    <div
      style={{
        background: colors.card,
        borderRadius: radius.card,
        boxShadow: shadow.card,
        padding: '22px 24px',
        border: `1px solid ${colors.border}`,
      }}
    >
      <div style={{ marginBottom: '16px' }}>
        <h3 style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: '17px', color: colors.textPrimary, marginBottom: '2px' }}>
          {title}
        </h3>
        {subtitle && (
          <p style={{ fontFamily: fonts.body, fontSize: '12px', color: colors.textSecondary, margin: 0 }}>
            {subtitle}
          </p>
        )}
      </div>

      {total === 0 ? (
        <p style={{ fontFamily: fonts.body, fontSize: '13px', color: colors.textSecondary, padding: '20px 0', textAlign: 'center' }}>
          Sin datos suficientes para graficar.
        </p>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
          {/* SVG Donut */}
          <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={colors.border}
                strokeWidth={stroke}
              />
              {validos.map((item, idx) => {
                const segLen = (Number(item.value) / total) * circ;
                const dashOffset = -offset;
                offset += segLen;
                const segColor = item.color || PALETTE[idx % PALETTE.length];
                return (
                  <circle
                    key={`${item.label}-${idx}`}
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke={segColor}
                    strokeWidth={stroke}
                    strokeDasharray={`${segLen} ${circ - segLen}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                  />
                );
              })}
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
              }}
            >
              <span style={{ fontFamily: fonts.heading, fontWeight: 600, fontSize: '22px', color: colors.textPrimary, lineHeight: 1.1 }}>
                {total.toLocaleString('es-CO')}
              </span>
              <span style={{ fontFamily: fonts.body, fontSize: '11px', color: colors.textSecondary, fontWeight: 700 }}>
                {totalLabel}
              </span>
            </div>
          </div>

          {/* Leyenda */}
          <div style={{ flex: 1, minWidth: '160px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {validos.map((item, idx) => {
              const pct = Math.round((Number(item.value) / total) * 100);
              const segColor = item.color || PALETTE[idx % PALETTE.length];
              return (
                <div key={`${item.label}-${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: segColor, flexShrink: 0 }} />
                    <span style={{ fontFamily: fonts.body, fontSize: '13px', fontWeight: 700, color: colors.textPrimary }}>
                      {item.label}
                    </span>
                  </div>
                  <span style={{ fontFamily: fonts.body, fontSize: '13px', color: colors.textSecondary }}>
                    <strong style={{ color: segColor }}>{Number(item.value).toLocaleString('es-CO')}</strong> ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
