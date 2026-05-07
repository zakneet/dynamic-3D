import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const charts = [
  { key: 'error',        label: 'Mean Distance Error', color: '#f87171', goal: '→ 0',    icon: '📉', transform: null },
  { key: 'fitness',      label: 'Fitness Score',       color: '#22d3a0', goal: '→ 1.0',  icon: '🎯', transform: null },
  { key: 'rmse',         label: 'RMSE',                color: '#22d3ee', goal: '→ 0',    icon: '📐', transform: null },
  { key: 'inlier_ratio', label: 'Inliers %',           color: '#a78bfa', goal: '→ 100%', icon: '✦', transform: v => v * 100 },
];

// ── Custom tooltip ─────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label, color }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#0d0d1f', border: '1px solid #2d2d5a',
      borderRadius: 8, padding: '8px 12px', fontSize: 12, fontFamily: 'Inter, sans-serif',
    }}>
      <p style={{ margin: '0 0 4px', color: '#64748b' }}>Iteration {label}</p>
      <p style={{ margin: 0, color, fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }}>
        {typeof payload[0].value === 'number' ? payload[0].value.toFixed(5) : payload[0].value}
      </p>
    </div>
  );
};

// ── Single chart (mini or expanded) ──────────────────────────────────────────
function ChartContent({ def, data, expanded = false }) {
  const hasData = data.length > 0;
  const height  = expanded ? '100%' : 90;

  return (
    <>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: expanded ? 16 : 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: expanded ? 18 : 13 }}>{def.icon}</span>
          <span style={{ fontSize: expanded ? 15 : 12, fontWeight: 600, color: '#94a3b8' }}>{def.label}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {hasData && (
            <span style={{
              fontSize: expanded ? 20 : 11, fontWeight: 700,
              fontFamily: 'JetBrains Mono, monospace', color: def.color,
            }}>
              {(def.transform
                ? def.transform(data[data.length - 1].v)
                : data[data.length - 1].v
              ).toFixed(4)}
            </span>
          )}
          <span style={{ fontSize: 10, color: '#334155', fontFamily: 'JetBrains Mono, monospace' }}>{def.goal}</span>
        </div>
      </div>

      {/* Chart */}
      <div style={{ height, minHeight: expanded ? 0 : 90, flex: expanded ? 1 : undefined }}>
        {!hasData ? (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: 11, color: '#334155' }}>Awaiting data…</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: expanded ? -10 : -28 }}>
              <defs>
                <linearGradient id={`grad-${def.key}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={def.color} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={def.color} stopOpacity={1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e3a" vertical={false} />
              <XAxis
                dataKey="i"
                tick={{ fontSize: expanded ? 11 : 9, fill: '#334155' }}
                tickLine={false} axisLine={false}
                label={expanded ? { value: 'Iteration', position: 'insideBottom', fill: '#475569', fontSize: 11, offset: -4 } : undefined}
              />
              <YAxis
                tick={{ fontSize: expanded ? 11 : 9, fill: '#334155' }}
                tickLine={false} axisLine={false}
                domain={['auto', 'auto']}
              />
              <Tooltip content={<CustomTooltip color={def.color} />} />
              {expanded && <Legend wrapperStyle={{ fontSize: 11, color: '#64748b', paddingTop: 12 }} />}
              <Line
                type="monotone"
                dataKey="v"
                name={def.label}
                stroke={`url(#grad-${def.key})`}
                strokeWidth={expanded ? 2.5 : 2}
                dot={expanded ? { r: 2, fill: def.color, stroke: '#060612', strokeWidth: 1 } : false}
                isAnimationActive={false}
                activeDot={{ r: expanded ? 5 : 4, fill: def.color, stroke: '#060612', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </>
  );
}

// ── Modal: expanded chart ─────────────────────────────────────────────────────
function ChartModal({ def, data, onClose }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(6,6,18,0.92)', backdropFilter: 'blur(16px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 40,
        animation: 'fadeIn 0.2s ease',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'linear-gradient(135deg, #0d0d1f 0%, #060612 100%)',
          border: '1px solid #2d2d5a',
          borderRadius: 20, padding: '28px 32px',
          width: '100%', maxWidth: 860, height: 480,
          display: 'flex', flexDirection: 'column',
          boxShadow: `0 0 80px rgba(99,102,241,0.15), 0 40px 80px rgba(0,0,0,0.6)`,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Top accent */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, transparent, ${def.color}, transparent)` }} />

        <ChartContent def={def} data={data} expanded />

        {/* Close hint */}
        <div style={{ position: 'absolute', top: 18, right: 20, display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: '#334155' }}>Click outside or press</span>
          <kbd style={{ fontSize: 11, color: '#64748b', background: '#1e1e3a', border: '1px solid #2d2d5a', borderRadius: 5, padding: '2px 7px', fontFamily: 'JetBrains Mono, monospace' }}>Esc</kbd>
          <span style={{ fontSize: 11, color: '#334155' }}>to close</span>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: scale(0.97); } to { opacity: 1; transform: scale(1); } }
      `}</style>
    </div>
  );
}

// ── Mini chart card ───────────────────────────────────────────────────────────
function MiniChart({ def, history, onExpand }) {
  const raw  = history[def.key] || [];
  const data = raw.map((v, i) => ({ i: i + 1, v: def.transform ? def.transform(v) : v }));

  return (
    <div
      onClick={onExpand}
      title="Click to expand"
      style={{
        background: 'linear-gradient(135deg, rgba(13,13,31,0.92), rgba(6,6,18,0.96))',
        border: '1px solid #1e1e3a',
        borderRadius: 14, padding: '14px 14px 10px',
        position: 'relative', overflow: 'hidden',
        cursor: 'pointer',
        transition: 'border-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = def.color + '60';
        e.currentTarget.style.boxShadow = `0 0 20px ${def.color}18`;
        e.currentTarget.style.transform = 'translateY(-2px)';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = '#1e1e3a';
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.style.transform = 'translateY(0)';
      }}
    >
      {/* Top accent */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, transparent, ${def.color}70, transparent)` }} />

      {/* Expand hint top-right */}
      <div style={{ position: 'absolute', top: 10, right: 10, fontSize: 11, color: '#334155', display: 'flex', alignItems: 'center', gap: 3, opacity: 0.7 }}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M7 1h4v4M5 7L11 1M1 11l4-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>

      <ChartContent def={def} data={data} expanded={false} />
    </div>
  );
}

// ── Grid of 4 charts ─────────────────────────────────────────────────────────
export function ChartsGrid({ history }) {
  const [expanded, setExpanded] = useState(null); // key of expanded chart

  const getModalData = (def) => {
    const raw = history[def.key] || [];
    return raw.map((v, i) => ({ i: i + 1, v: def.transform ? def.transform(v) : v }));
  };

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ padding: '0 2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 10, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Convergence</h3>
          <span style={{ fontSize: 10, color: '#334155' }}>
            Live · {history.error?.length ?? 0} iters
            {history.error?.length > 0 && <span style={{ color: '#475569', marginLeft: 4 }}>· click to zoom</span>}
          </span>
        </div>
        {charts.map(def => (
          <MiniChart
            key={def.key}
            def={def}
            history={history}
            onExpand={() => setExpanded(def.key)}
          />
        ))}
      </div>

      {/* Modal */}
      {expanded && (() => {
        const def = charts.find(c => c.key === expanded);
        return (
          <ChartModal
            def={def}
            data={getModalData(def)}
            onClose={() => setExpanded(null)}
          />
        );
      })()}
    </>
  );
}
