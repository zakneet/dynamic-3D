import { useState, useRef } from 'react';

// ── Same SVG logo as App.jsx (self-contained for sidebar) ────────────────────
function SidebarLogo() {
  return (
    <svg width="36" height="36" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="slg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6366f1"/>
          <stop offset="100%" stopColor="#22d3ee"/>
        </linearGradient>
        <linearGradient id="slg2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#22d3a0"/>
          <stop offset="100%" stopColor="#6366f1"/>
        </linearGradient>
      </defs>
      <rect width="34" height="34" rx="9" fill="url(#slg1)" opacity="0.18"/>
      <rect width="34" height="34" rx="9" fill="none" stroke="url(#slg1)" strokeWidth="1"/>
      <circle cx="7" cy="10" r="1.5" fill="#6366f1"/>
      <circle cx="10" cy="7" r="1.2" fill="#6366f1" opacity="0.7"/>
      <circle cx="10" cy="13" r="1.2" fill="#6366f1" opacity="0.7"/>
      <circle cx="7" cy="16" r="1" fill="#6366f1" opacity="0.5"/>
      <circle cx="27" cy="10" r="1.5" fill="#22d3ee"/>
      <circle cx="24" cy="7" r="1.2" fill="#22d3ee" opacity="0.7"/>
      <circle cx="24" cy="13" r="1.2" fill="#22d3ee" opacity="0.7"/>
      <circle cx="27" cy="16" r="1" fill="#22d3ee" opacity="0.5"/>
      <path d="M13 11.5 L21 11.5" stroke="url(#slg2)" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M18.5 9 L21.5 11.5 L18.5 14" stroke="url(#slg2)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M6 25 Q11 20 17 22 Q23 24 28 19" stroke="url(#slg1)" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.8"/>
      <circle cx="28" cy="19" r="1.5" fill="#22d3a0"/>
    </svg>
  );
}

const SliderControl = ({ label, name, min, max, step, value, onChange, unit = '', hint }) => {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ fontSize: 12, fontWeight: 500, color: '#94a3b8' }}>{label}</label>
        <span style={{
          fontSize: 12, fontWeight: 600, fontFamily: "'JetBrains Mono', monospace",
          background: 'linear-gradient(135deg, #6366f1, #22d3ee)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          padding: '2px 8px', border: '1px solid #2d2d5a', borderRadius: 6
        }}>
          {value}{unit}
        </span>
      </div>
      <input
        type="range" name={name} min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(name, parseFloat(e.target.value))}
        style={{
          WebkitAppearance: 'none', appearance: 'none', width: '100%', height: 4, borderRadius: 9999,
          background: `linear-gradient(90deg, #6366f1 ${pct}%, #1e1e3a ${pct}%)`,
          outline: 'none', cursor: 'pointer',
        }}
      />
      {hint && <p style={{ margin: 0, fontSize: 11, color: '#475569' }}>{hint}</p>}
    </div>
  );
};

const RadioGroup = ({ label, name, value, options, onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <label style={{ fontSize: 12, fontWeight: 500, color: '#94a3b8' }}>{label}</label>
    <div style={{ display: 'flex', gap: 8 }}>
      {options.map(opt => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(name, opt.value)}
            style={{
              flex: 1, padding: '8px 6px', borderRadius: 10, border: `1px solid ${active ? '#6366f1' : '#1e1e3a'}`,
              background: active ? 'rgba(99,102,241,0.15)' : 'rgba(13,13,31,0.5)',
              color: active ? '#818cf8' : '#64748b', fontSize: 11, fontWeight: 600, cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: active ? '0 0 12px rgba(99,102,241,0.25), inset 0 1px 0 rgba(255,255,255,0.05)' : 'none',
              fontFamily: "'Inter', sans-serif",
            }}
          >
            <div style={{ fontSize: 16, marginBottom: 2 }}>{opt.icon}</div>
            {opt.label}
          </button>
        );
      })}
    </div>
    {options.find(o => o.value === value)?.hint && (
      <p style={{ margin: 0, fontSize: 11, color: '#475569' }}>{options.find(o => o.value === value).hint}</p>
    )}
  </div>
);

const Toggle = ({ label, name, checked, onChange, icon, sublabel }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
    <div
      onClick={() => onChange(name, !checked)}
      style={{
        width: 40, height: 22, borderRadius: 99, flexShrink: 0,
        background: checked ? 'linear-gradient(90deg, #6366f1, #22d3ee)' : '#1e1e3a',
        transition: 'all 0.25s ease', cursor: 'pointer',
        border: `1px solid ${checked ? '#6366f1' : '#2d2d5a'}`,
        boxShadow: checked ? '0 0 12px rgba(99,102,241,0.4)' : 'none',
        display: 'flex', alignItems: 'center', padding: '0 3px',
        justifyContent: checked ? 'flex-end' : 'flex-start',
      }}
    >
      <div style={{ width: 14, height: 14, borderRadius: '50%', background: 'white', boxShadow: '0 1px 4px rgba(0,0,0,0.4)', transition: 'all 0.2s' }}></div>
    </div>
    <div>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: '#cbd5e1' }}>{icon} {label}</p>
      {sublabel && <p style={{ margin: 0, fontSize: 11, color: '#475569', marginTop: 2 }}>{sublabel}</p>}
    </div>
  </label>
);

export function Sidebar({ params, setParams, runICP, isLoading, onUpload, status }) {
  const fileInputRef = useRef();
  const [isDragging, setIsDragging] = useState(false);

  const handleChange = (name, value) => setParams(prev => ({ ...prev, [name]: value }));

  const handleDrop = (e) => {
    e.preventDefault(); setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onUpload(file);
  };

  return (
    <aside style={{
      width: 300, height: '100vh',
      background: 'linear-gradient(180deg, #0d0d1f 0%, #080814 100%)',
      borderRight: '1px solid #1e1e3a',
      display: 'flex', flexDirection: 'column', flexShrink: 0, overflow: 'hidden', position: 'relative',
    }}>
      {/* Top ambient glow */}
      <div style={{ position: 'absolute', top: -80, left: '50%', transform: 'translateX(-50%)', width: 250, height: 250, borderRadius: '50%', background: 'radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />

      {/* Header */}
      <div style={{ padding: '20px 20px 16px', borderBottom: '1px solid #1e1e3a', flexShrink: 0, position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <SidebarLogo />
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#f1f5f9', lineHeight: 1.2, letterSpacing: '-0.01em' }}>ICP Lab</h2>
            <p style={{ margin: 0, fontSize: 10, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.1em' }}>3D Registration</p>
          </div>
        </div>
      </div>

      {/* Upload zone */}
      <div style={{ padding: '14px 20px', borderBottom: '1px solid #1e1e3a', flexShrink: 0, position: 'relative', zIndex: 1 }}>
        <input type="file" accept=".obj,.pcd,.ply" ref={fileInputRef} style={{ display: 'none' }} onChange={e => e.target.files[0] && onUpload(e.target.files[0])} />
        <div
          onClick={() => fileInputRef.current.click()}
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          style={{
            border: `1px dashed ${isDragging ? '#6366f1' : '#2d2d5a'}`,
            borderRadius: 12, padding: '12px', textAlign: 'center', cursor: 'pointer',
            background: isDragging ? 'rgba(99,102,241,0.08)' : 'rgba(13,13,31,0.5)',
            transition: 'all 0.2s ease',
            boxShadow: isDragging ? '0 0 20px rgba(99,102,241,0.2), inset 0 0 20px rgba(99,102,241,0.05)' : 'none',
          }}
        >
          <span style={{ fontSize: 20 }}>📂</span>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: isDragging ? '#6366f1' : '#64748b', fontWeight: 500 }}>Drop .obj / .pcd / .ply</p>
        </div>
      </div>

      {/* Scrollable controls */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 22, position: 'relative', zIndex: 1 }}>

        {/* — Transform — */}
        <section>
          <p style={{ margin: '0 0 14px', fontSize: 10, fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.12em', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 20, height: 1, background: '#1e1e3a', display: 'inline-block' }} /> Transform <span style={{ flex: 1, height: 1, background: '#1e1e3a', display: 'inline-block' }} />
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <SliderControl label="Rotation Angle" name="rotation_angle" min={0} max={180} step={5} value={params.rotation_angle} onChange={handleChange} unit="°" hint="Z-axis rotation applied to target" />
            <SliderControl label="Translation (X = Y)" name="translation_val" min={0} max={2.0} step={0.1} value={params.translation_val} onChange={handleChange} hint="XY offset applied to target" />
          </div>
        </section>

        {/* — Algorithm — */}
        <section>
          <p style={{ margin: '0 0 14px', fontSize: 10, fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.12em', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 20, height: 1, background: '#1e1e3a', display: 'inline-block' }} /> Algorithm <span style={{ flex: 1, height: 1, background: '#1e1e3a', display: 'inline-block' }} />
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <RadioGroup
              label="ICP Method"
              name="icp_method"
              value={params.icp_method}
              onChange={handleChange}
              options={[
                { value: 'point_to_point', label: 'P2Point', icon: '◎', hint: 'Classic SVD. Fast, works on any cloud.' },
                { value: 'point_to_plane', label: 'P2Plane', icon: '▣', hint: 'Uses surface normals. Faster convergence on smooth surfaces.' },
              ]}
            />
            <SliderControl label="Max Iterations" name="max_iterations" min={10} max={200} step={10} value={params.max_iterations} onChange={handleChange} />
            <SliderControl label="Max Correspondence Dist" name="max_correspondence_dist" min={0.1} max={10.0} step={0.1} value={params.max_correspondence_dist} onChange={handleChange} hint="Points farther than this are ignored" />
          </div>
        </section>

        {/* — Preprocessing — */}
        <section>
          <p style={{ margin: '0 0 14px', fontSize: 10, fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.12em', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 20, height: 1, background: '#1e1e3a', display: 'inline-block' }} /> Preprocessing <span style={{ flex: 1, height: 1, background: '#1e1e3a', display: 'inline-block' }} />
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <SliderControl
              label="Voxel Downsampling"
              name="voxel_size"
              min={0.0} max={1.0} step={0.05}
              value={params.voxel_size}
              onChange={handleChange}
              hint={params.voxel_size === 0 ? 'Disabled — using all points' : `Voxel size ${params.voxel_size} → fewer points, faster ICP`}
            />
            <Toggle
              label="Use Open3D Engine"
              name="use_open3d"
              checked={params.use_open3d}
              onChange={handleChange}
              icon="🔷"
              sublabel={params.use_open3d ? 'C++ optimized — Point-to-Plane ready' : 'Manual Python SVD implementation'}
            />
          </div>
        </section>
      </div>

      {/* Run button */}
      <div style={{ padding: '16px 20px', borderTop: '1px solid #1e1e3a', flexShrink: 0, position: 'relative', zIndex: 1 }}>
        {/* Method badge */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 6, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)', color: '#818cf8', fontWeight: 600 }}>
            {params.icp_method === 'point_to_plane' ? '▣ P2Plane' : '◎ P2Point'}
          </span>
          {params.voxel_size > 0 && (
            <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 6, background: 'rgba(34,211,160,0.08)', border: '1px solid rgba(34,211,160,0.2)', color: '#22d3a0', fontWeight: 600 }}>
              ⬡ VS {params.voxel_size}
            </span>
          )}
          {params.use_open3d && (
            <span style={{ fontSize: 10, padding: '3px 8px', borderRadius: 6, background: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.2)', color: '#22d3ee', fontWeight: 600 }}>
              🔷 O3D
            </span>
          )}
        </div>

        <button
          onClick={runICP} disabled={isLoading}
          style={{
            width: '100%', padding: '14px', border: 'none', borderRadius: 14, cursor: isLoading ? 'not-allowed' : 'pointer',
            background: isLoading ? '#1e1e3a' : 'linear-gradient(135deg, #6366f1 0%, #22d3ee 100%)',
            color: isLoading ? '#64748b' : 'white', fontWeight: 700, fontSize: 14,
            fontFamily: "'Inter', sans-serif",
            boxShadow: isLoading ? 'none' : '0 4px 30px rgba(99,102,241,0.45), 0 0 0 1px rgba(99,102,241,0.25)',
            transition: 'all 0.25s ease', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            letterSpacing: '0.02em', transform: isLoading ? 'scale(0.98)' : 'scale(1)',
          }}
        >
          {isLoading
            ? <><Spinner /><span>Running…</span></>
            : <><span style={{ fontSize: 16 }}>▶</span><span>Run Registration</span></>
          }
        </button>
      </div>
    </aside>
  );
}

function Spinner() {
  return (
    <div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid white', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
