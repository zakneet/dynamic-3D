import { useState, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { ThreeScene } from './components/ThreeScene';
import { MetricsBar } from './components/MetricsBar';
import { ChartsGrid } from './components/ChartsGrid';

// ── Professional SVG logo: point cloud + convergence arrow ───────────────────
function ICPLogo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6366f1"/>
          <stop offset="100%" stopColor="#22d3ee"/>
        </linearGradient>
        <linearGradient id="lg2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#22d3a0"/>
          <stop offset="100%" stopColor="#6366f1"/>
        </linearGradient>
      </defs>
      {/* Rounded square bg */}
      <rect width="34" height="34" rx="9" fill="url(#lg1)" opacity="0.15"/>
      <rect width="34" height="34" rx="9" fill="none" stroke="url(#lg1)" strokeWidth="1"/>
      {/* Source cloud dots (left cluster, blue) */}
      <circle cx="7" cy="10" r="1.5" fill="#6366f1"/>
      <circle cx="10" cy="7" r="1.2" fill="#6366f1" opacity="0.7"/>
      <circle cx="10" cy="13" r="1.2" fill="#6366f1" opacity="0.7"/>
      <circle cx="7" cy="16" r="1" fill="#6366f1" opacity="0.5"/>
      {/* Target cloud dots (right cluster, cyan) */}
      <circle cx="27" cy="10" r="1.5" fill="#22d3ee"/>
      <circle cx="24" cy="7" r="1.2" fill="#22d3ee" opacity="0.7"/>
      <circle cx="24" cy="13" r="1.2" fill="#22d3ee" opacity="0.7"/>
      <circle cx="27" cy="16" r="1" fill="#22d3ee" opacity="0.5"/>
      {/* Convergence arrow */}
      <path d="M13 11.5 L21 11.5" stroke="url(#lg2)" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M18.5 9 L21.5 11.5 L18.5 14" stroke="url(#lg2)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      {/* RMSE curve */}
      <path d="M6 25 Q11 20 17 22 Q23 24 28 19" stroke="url(#lg1)" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.8"/>
      <circle cx="28" cy="19" r="1.5" fill="#22d3a0"/>
    </svg>
  );
}

function App() {
  const [params, setParams] = useState({
    rotation_angle: 45.0,
    translation_val: 0.3,
    max_iterations: 50,
    max_correspondence_dist: 5.0,
    use_open3d: false,
    icp_method: 'point_to_point',
    voxel_size: 0.0
  });

  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [livePoints, setLivePoints] = useState(null);
  const [liveDistances, setLiveDistances] = useState(null);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState({ error: [], inlier_ratio: [], fitness: [], rmse: [] });
  const [status, setStatus] = useState('idle'); // idle | running | converged | failed
  const wsRef = useRef(null);

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      setResults(null); setLivePoints(null);
      setHistory({ error: [], inlier_ratio: [], fitness: [], rmse: [] });
      setStatus('idle');
    } catch (err) {
      setError("Upload failed – is the backend running?");
    }
  };

  const runICP = () => {
    if (wsRef.current) wsRef.current.close();
    setIsLoading(true);
    setError(null);
    setStatus('running');
    setHistory({ error: [], inlier_ratio: [], fitness: [], rmse: [] });

    const ws = new WebSocket('ws://127.0.0.1:8000/api/ws/run-icp');
    wsRef.current = ws;

    ws.onopen = () => ws.send(JSON.stringify(params));

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.error) { setError(data.error); setIsLoading(false); setStatus('failed'); return; }

      if (data.type === 'init') {
        setResults({ 
          points: { source: data.source, target: data.target, aligned: null }, 
          metrics: null, 
          converged_at: -1, 
          n_points: data.n_points,
          gt_transformation: data.gt_transformation 
        });
        setLivePoints(data.source);
      } else if (data.type === 'iteration') {
        setLivePoints(data.points);
        if (data.distances) setLiveDistances(data.distances);
        setHistory(prev => ({
          error: [...prev.error, data.metrics.error],
          inlier_ratio: [...prev.inlier_ratio, data.metrics.inliers],
          fitness: [...prev.fitness, data.metrics.fitness],
          rmse: [...prev.rmse, data.metrics.rmse],
        }));
      } else if (data.type === 'final') {
        setLivePoints(null);
        setResults(prev => ({ ...prev, points: { ...prev.points, aligned: data.aligned }, metrics: data.metrics, converged_at: data.converged_at, transformation: data.transformation }));
        if (data.history?.error?.length > 0) setHistory(data.history);
        setIsLoading(false);
        setStatus(data.converged_at > 0 ? 'converged' : 'failed');
      }
    };

    ws.onerror = () => { setError("WebSocket error – is the backend running?"); setIsLoading(false); setStatus('failed'); };
    ws.onclose = () => { if (isLoading) setIsLoading(false); };
  };

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#060612', overflow: 'hidden', fontFamily: "'Inter', sans-serif" }}>
      <Sidebar params={params} setParams={setParams} runICP={runICP} isLoading={isLoading} onUpload={handleUpload} status={status} />
      
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Top Header */}
        <Header status={status} iterCount={history.error.length} />
        
        {/* Error Toast */}
        {error && (
          <div style={{ margin: '0 24px', padding: '12px 16px', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: 10, color: '#f87171', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 16 }}>⚠️</span> {error}
          </div>
        )}

        {/* KPI Bar */}
        <MetricsBar results={results} isLoading={isLoading} />

        {/* Main content */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 380px', gap: 20, padding: '0 24px 24px', overflow: 'hidden', minHeight: 0 }}>
          {/* 3D Scene */}
          <div style={{
            borderRadius: 20,
            overflow: 'hidden',
            background: '#060612',
            border: '1px solid #1e1e3a',
            position: 'relative',
            boxShadow: '0 0 60px rgba(99,102,241,0.08), inset 0 1px 0 rgba(255,255,255,0.05)'
          }}>
            <div style={{ position: 'absolute', top: 16, left: 16, zIndex: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#6366f1', textTransform: 'uppercase', letterSpacing: '0.1em', background: 'rgba(99,102,241,0.1)', padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(99,102,241,0.2)' }}>3D Engine</span>
              <Legend />
            </div>
            <ThreeScene results={results} livePoints={livePoints} liveDistances={liveDistances} isLoading={isLoading} />
          </div>

          {/* Charts Panel */}
          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <ChartsGrid history={history} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Header({ status, iterCount }) {
  const statusMap = {
    idle: { color: '#6b7280', label: 'Idle', dot: '#6b7280' },
    running: { color: '#6366f1', label: `Running · Iter ${iterCount}`, dot: '#6366f1' },
    converged: { color: '#22d3a0', label: 'Converged', dot: '#22d3a0' },
    failed: { color: '#f87171', label: 'Did not converge', dot: '#f87171' },
  };
  const s = statusMap[status] || statusMap.idle;
  return (
    <div style={{ height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', borderBottom: '1px solid #1e1e3a', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <ICPLogo />
        <div>
          <h1 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#f1f5f9', lineHeight: 1.2, letterSpacing: '-0.01em' }}>ICP Algorithm Dashboard</h1>
          <p style={{ margin: 0, fontSize: 10, color: '#475569', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Iterative Closest Point · 3D Medical Imaging</p>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.dot, boxShadow: `0 0 10px ${s.dot}`, position: 'relative' }}></div>
        <span style={{ fontSize: 12, color: s.color, fontWeight: 500, fontFamily: "'JetBrains Mono', monospace" }}>{s.label}</span>
      </div>
    </div>
  );
}

function Legend() {
  const items = [
    { color: '#3b82f6', label: 'Source' },
    { color: '#f87171', label: 'Target' },
    { color: '#22d3a0', label: 'Live Align' },
  ];
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      {items.map(({ color, label }) => (
        <span key={label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#64748b' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block', flexShrink: 0 }}></span>
          {label}
        </span>
      ))}
    </div>
  );
}

export default App;
