import { useMemo, useRef, Suspense, useEffect } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { OrbitControls, Stars, Grid, Environment, Html, useProgress } from '@react-three/drei';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import * as THREE from 'three';

// ── Loading indicator inside canvas ──────────────────────────────────────────
function Loader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div style={{ color: '#6366f1', fontSize: 12, fontFamily: 'Inter, sans-serif', textAlign: 'center', userSelect: 'none' }}>
        <div style={{ width: 36, height: 36, border: '2px solid rgba(99,102,241,0.2)', borderTop: '2px solid #6366f1', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 8px' }} />
        <span style={{ fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Loading mesh {progress.toFixed(0)}%</span>
      </div>
    </Html>
  );
}

// ── Point Cloud for Live Iterations ──────────────────────────────────────────
function PointCloud({ points, color, size = 0.05, opacity = 0.9 }) {
  const geo = useMemo(() => {
    if (!points?.length) return null;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(points.length * 3);
    for (let i = 0; i < points.length; i++) {
      pos[i * 3]     = points[i][0];
      pos[i * 3 + 1] = points[i][1];
      pos[i * 3 + 2] = points[i][2];
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    
    // Scale and center dynamically so it matches CatInstance
    g.computeBoundingBox();
    const box = g.boundingBox;
    const center = new THREE.Vector3();
    box.getCenter(center);
    const boxSize = new THREE.Vector3();
    box.getSize(boxSize);
    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z, 0.1);
    const scale = 6.0 / maxDim;

    g.translate(-center.x, -center.y, -center.z);
    g.scale(scale, scale, scale);

    return g;
  }, [points]);

  if (!geo) return null;
  return (
    <points>
      <primitive object={geo} attach="geometry" />
      <pointsMaterial
        color={color}
        size={size}
        sizeAttenuation
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </points>
  );
}

// ── Single Cat instance (Triangulation + Points) ─────────────────────────────
// The mesh is normalized once, then transformed according to ICP
function CatInstance({ color, opacity, visible = true, transformation = null, isPointsOnly = false }) {
  const obj = useLoader(OBJLoader, '/cat1_un4.obj');
  const groupRef = useRef();

  const { wireframeMesh, pointsMesh } = useMemo(() => {
    let baseGeo = null;
    obj.traverse(child => {
      if (child.isMesh && !baseGeo) {
        baseGeo = child.geometry.clone();
      }
    });

    if (!baseGeo) return { wireframeMesh: null, pointsMesh: null };

    // Normalize geometry to fit in a 6-unit box and center it
    baseGeo.computeBoundingBox();
    const box = baseGeo.boundingBox;
    const center = new THREE.Vector3();
    box.getCenter(center);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 6.0 / maxDim;

    baseGeo.translate(-center.x, -center.y, -center.z);
    baseGeo.scale(scale, scale, scale);

    // Create wireframe mesh (Triangulation)
    const matWire = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      wireframe: true,
      transparent: true,
      opacity: opacity * 0.5, // slightly more transparent for the wireframe
      depthWrite: false,
    });
    const wMesh = new THREE.Mesh(baseGeo, matWire);

    // Create points (Vertices)
    const matPoints = new THREE.PointsMaterial({
      color: new THREE.Color(color),
      size: 0.05,
      sizeAttenuation: true,
      transparent: true,
      opacity: opacity,
      depthWrite: false,
    });
    const pMesh = new THREE.Points(baseGeo, matPoints);

    return { wireframeMesh: wMesh, pointsMesh: pMesh };
  }, [obj, color, opacity]);

  // Apply ICP transform
  useEffect(() => {
    if (!groupRef.current || !transformation) return;
    const m = transformation;
    const mat = new THREE.Matrix4().set(
      m[0][0], m[0][1], m[0][2], m[0][3],
      m[1][0], m[1][1], m[1][2], m[1][3],
      m[2][0], m[2][1], m[2][2], m[2][3],
      m[3][0], m[3][1], m[3][2], m[3][3],
    );
    // Since our mesh is normalized (centered and scaled), we cannot directly apply the raw transform 
    // from the unscaled space. BUT wait! The user's backend calculates the transform on the UNSCALED points.
    // If we want to visualize the exact transform on the SCALED mesh, we need to adapt the translation vector.
    // Actually, in the backend, the transform T is:  dst = T * src.
    // Here we have scaled_src = scale * (src - center).
    // So src = scaled_src / scale + center.
    // dst = T * (scaled_src / scale + center) = T_rot * scaled_src / scale + T_rot * center + T_trans
    // scaled_dst = scale * (dst - center) = scale * (T_rot * scaled_src / scale + T_rot * center + T_trans - center)
    // scaled_dst = T_rot * scaled_src + scale * (T_rot * center + T_trans - center).
    // So the rotation remains exactly the same, but translation is scaled.
    // Wait, the easiest way is to apply the transform to the raw points first, THEN normalize!
    // But since `transformation` changes dynamically, let's just apply it mathematically to the group.

    // Calculate scale and center of original mesh (re-computing for exactness)
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    obj.traverse(child => {
      if (child.isMesh) {
        const pos = child.geometry.attributes.position.array;
        for (let i = 0; i < pos.length; i += 3) {
          if (pos[i] < minX) minX = pos[i]; if (pos[i] > maxX) maxX = pos[i];
          if (pos[i+1] < minY) minY = pos[i+1]; if (pos[i+1] > maxY) maxY = pos[i+1];
          if (pos[i+2] < minZ) minZ = pos[i+2]; if (pos[i+2] > maxZ) maxZ = pos[i+2];
        }
      }
    });
    const cx = (minX + maxX) / 2; const cy = (minY + maxY) / 2; const cz = (minZ + maxZ) / 2;
    const maxDim = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.1);
    const scale = 6.0 / maxDim;

    const rotMat = new THREE.Matrix4().extractRotation(mat);
    const transVec = new THREE.Vector3().setFromMatrixPosition(mat);
    
    // T_rot * center
    const centerVec = new THREE.Vector3(cx, cy, cz);
    const rotCenter = centerVec.clone().applyMatrix4(rotMat);
    
    // final translation = scale * (T_rot * center + T_trans - center)
    const finalTrans = rotCenter.clone().add(transVec).sub(centerVec).multiplyScalar(scale);

    const finalMat = rotMat.clone().setPosition(finalTrans);
    groupRef.current.matrix = finalMat;
    groupRef.current.matrixAutoUpdate = false;
  }, [transformation, obj]);

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {!isPointsOnly && wireframeMesh && <primitive object={wireframeMesh} />}
      {pointsMesh && <primitive object={pointsMesh} />}
    </group>
  );
}

// ── 3D Axis Labels via Html ───────────────────────────────────────────────────
function AxisLabels() {
  const style = (color) => ({
    fontSize: 14, fontWeight: 700, color,
    fontFamily: 'JetBrains Mono, monospace',
    background: 'rgba(6,6,18,0.7)',
    padding: '2px 8px', borderRadius: 6,
    pointerEvents: 'none', userSelect: 'none',
    border: `1px solid ${color}40`,
  });
  return (
    <>
      <Html position={[7.5, 0, 0]} center><span style={style('#f87171')}>X</span></Html>
      <Html position={[0, 7.5, 0]} center><span style={style('#22d3a0')}>Y</span></Html>
      <Html position={[0, 0, 7.5]} center><span style={style('#3b82f6')}>Z</span></Html>
    </>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export function ThreeScene({ results, isLoading, livePoints }) {
  const hasResult = !!results?.transformation;
  const isRunning = isLoading;
  const gtTrans = results?.gt_transformation; // passed in init message
  const estTrans = results?.transformation;

  // We show 3 superimposed models:
  // 1. Source (Blue)
  // 2. Target (Red) -> displaced by Ground Truth
  // 3. Aligned (Green) -> displaced by Estimated ICP transform

  return (
    <div style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }}>
      <Canvas
        camera={{ position: [9, 7, 16], fov: 40 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#060612']} />
        <fog attach="fog" args={['#060612', 25, 60]} />

        <Stars radius={120} depth={60} count={1600} factor={3} saturation={0} fade speed={0.2} />

        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 14, 8]} intensity={1.0} color="#ffffff" />

        <Suspense fallback={<Loader />}>
          {/* Source — Blue */}
          <CatInstance color="#3b82f6" opacity={0.6} />

          {/* Target — Red (displaced by ground truth) */}
          {gtTrans && (
            <CatInstance color="#ef4444" opacity={0.6} transformation={gtTrans} />
          )}

          {/* Live Animation — Green PointCloud (solid color, no heatmap) */}
          {livePoints && (
            <PointCloud points={livePoints} color="#22d3a0" size={0.06} opacity={0.9} />
          )}

          {/* Aligned — Green (displaced by ICP estimate, after convergence) */}
          {estTrans && !livePoints && (
            <CatInstance color="#22d3a0" opacity={0.9} transformation={estTrans} />
          )}
        </Suspense>

        <Grid
          position={[0, -4.5, 0]}
          args={[40, 40]}
          cellSize={1}
          cellThickness={0.3}
          cellColor="#1e1e3a"
          sectionSize={4.0}
          sectionThickness={0.8}
          sectionColor="#2d2d5a"
          fadeDistance={30}
          fadeStrength={3}
          infiniteGrid
        />

        <axesHelper args={[7.0]} position={[0, 0, 0]} />
        <AxisLabels />

        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.05}
          minPolarAngle={0}
          maxPolarAngle={Math.PI * 0.88}
          minDistance={3}
          maxDistance={40}
        />

        <Environment preset="night" />
      </Canvas>

      {/* ── Legend overlay ── */}
      <div style={{
        position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)',
        display: 'flex', gap: 16, pointerEvents: 'none',
      }}>
        {[
          { color: '#3b82f6', label: 'Source' },
          { color: '#ef4444', label: 'Target', show: !!gtTrans },
          { color: '#22d3a0', label: 'Aligned (ICP)', show: !!estTrans },
        ].filter(i => i.show !== false).map(({ color, label }) => (
          <div key={label} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '4px 11px', borderRadius: 20,
            background: 'rgba(6,6,18,0.78)', backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: color,
              boxShadow: `0 0 7px ${color}`,
              flexShrink: 0,
            }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.03em' }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
