const kpiDefs = [
  { key: 'final_fitness', label: 'Fitness', unit: '', decimals: 4, icon: '🎯', goodThreshold: 0.85, invert: false, color: '#6366f1' },
  { key: 'final_rmse', label: 'RMSE', unit: '', decimals: 5, icon: '📐', goodThreshold: 0.5, invert: true, color: '#22d3ee' },
  { key: 'rotation_error', label: 'Rot. Error', unit: '°', decimals: 2, icon: '🔄', goodThreshold: 2.0, invert: true, color: '#a78bfa' },
  { key: 'translation_error', label: 'Trans. Error', unit: '', decimals: 4, icon: '↗', goodThreshold: 0.1, invert: true, color: '#22d3a0' },
];

function getQualityColor(val, threshold, invert) {
  if (invert) return val <= threshold ? '#22d3a0' : val <= threshold * 5 ? '#fbbf24' : '#f87171';
  return val >= threshold ? '#22d3a0' : val >= threshold * 0.5 ? '#fbbf24' : '#f87171';
}

function KPICard({ def, value, isLoading }) {
  const quality = value != null ? getQualityColor(value, def.goodThreshold, def.invert) : def.color;
  return (
    <div style={{
      flex: 1,
      background: 'linear-gradient(135deg, rgba(13,13,31,0.8) 0%, rgba(6,6,18,0.9) 100%)',
      border: `1px solid #1e1e3a`,
      borderRadius: 14,
      padding: '14px 16px',
      position: 'relative',
      overflow: 'hidden',
      transition: 'all 0.3s ease',
    }}>
      {/* Accent line */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, transparent, ${def.color}, transparent)` }} />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
        <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{def.label}</span>
        <span style={{ fontSize: 16 }}>{def.icon}</span>
      </div>

      <div style={{ minHeight: 36, display: 'flex', alignItems: 'flex-end' }}>
        {isLoading && value == null ? (
          <div style={{ width: '70%', height: 28, borderRadius: 6, background: 'linear-gradient(90deg, #1e1e3a, #2d2d5a, #1e1e3a)', backgroundSize: '200% 100%', animation: 'shimmer 1.5s infinite' }} />
        ) : value != null ? (
          <span style={{ fontSize: 26, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", color: quality, lineHeight: 1, letterSpacing: '-0.02em' }}>
            {value.toFixed(def.decimals)}<span style={{ fontSize: 13, fontWeight: 500, color: '#64748b', marginLeft: 2 }}>{def.unit}</span>
          </span>
        ) : (
          <span style={{ fontSize: 22, fontWeight: 700, color: '#1e1e3a' }}>—</span>
        )}
      </div>
    </div>
  );
}

export function MetricsBar({ results, isLoading }) {
  const metrics = results?.metrics;
  const convAt = results?.converged_at;

  return (
    <div style={{ padding: '12px 24px', flexShrink: 0, display: 'flex', gap: 12 }}>
      {kpiDefs.map(def => (
        <KPICard key={def.key} def={def} value={metrics ? metrics[def.key] : null} isLoading={isLoading} />
      ))}
      {/* Convergence card */}
      <div style={{
        flex: 1, background: 'linear-gradient(135deg, rgba(13,13,31,0.8) 0%, rgba(6,6,18,0.9) 100%)',
        border: '1px solid #1e1e3a', borderRadius: 14, padding: '14px 16px', position: 'relative', overflow: 'hidden'
      }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: 'linear-gradient(90deg, transparent, #fbbf24, transparent)' }} />
        <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>Status</span>
        {convAt == null ? (
          <span style={{ fontSize: 22, fontWeight: 700, color: '#1e1e3a' }}>—</span>
        ) : convAt > 0 ? (
          <span style={{ fontSize: 18, fontWeight: 700, color: '#22d3a0', fontFamily: "'JetBrains Mono', monospace" }}>✓ iter {convAt}</span>
        ) : (
          <span style={{ fontSize: 14, fontWeight: 700, color: '#fbbf24', fontFamily: "'JetBrains Mono', monospace" }}>⚡ max reached</span>
        )}
      </div>
    </div>
  );
}
