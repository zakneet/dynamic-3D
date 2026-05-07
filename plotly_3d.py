"""
plotly_3d.py
============
Standalone Plotly 3D scatter plot — real cat mesh (cat1_un4.obj).

Three traces
  🔵 Source    — original point cloud          (#89b4fa, opacity 0.60)
  🔴 Target    — after ground-truth rigid Tgt  (#f38ba8, opacity 0.60)
  🟢 ICP Aligned — source after ICP transform  (#a6e3a1, opacity 0.85)

Run:
    python plotly_3d.py

Requirements (all pure-Python / numpy):
    pip install plotly numpy scikit-learn
"""

import os
import sys
import numpy as np
import plotly.graph_objects as go

# ─── Colour palette (Catppuccin Mocha) ────────────────────────────────────────
BG_SCENE  = '#181825'   # scene background
BG_PAPER  = '#1e1e2e'   # paper / card
GRID_COL  = '#313244'   # grid lines
TEXT_COL  = '#cdd6f4'   # primary text
AXIS_COL  = '#a6adc8'   # muted axis labels / ticks

BLUE      = '#89b4fa'   # Source — Original
RED       = '#f38ba8'   # Target — Displaced
GREEN     = '#a6e3a1'   # ICP Aligned


# ═══════════════════════════════════════════════════════════════════════════════
#  1.  Pure-Python OBJ parser  (no open3d needed)
# ═══════════════════════════════════════════════════════════════════════════════
def load_obj_vertices(path: str) -> np.ndarray:
    """Return (N, 3) array of vertex positions from an OBJ file."""
    vertices = []
    with open(path, 'r', encoding='utf-8', errors='ignore') as fh:
        for line in fh:
            line = line.strip()
            if line.startswith('v '):
                parts = line.split()
                vertices.append([float(parts[1]), float(parts[2]), float(parts[3])])
    if not vertices:
        raise RuntimeError(f"No vertices found in {path}")
    return np.array(vertices, dtype=np.float64)


# ═══════════════════════════════════════════════════════════════════════════════
#  2.  ICP helpers  (manual, SVD-based — no open3d)
# ═══════════════════════════════════════════════════════════════════════════════
def make_ground_truth_transform(angle_deg: float, translation) -> np.ndarray:
    """4×4 rigid transform: Z-axis rotation + XY translation."""
    a = np.deg2rad(angle_deg)
    R = np.array([
        [np.cos(a), -np.sin(a), 0.0],
        [np.sin(a),  np.cos(a), 0.0],
        [0.0,        0.0,       1.0],
    ])
    T = np.eye(4)
    T[:3, :3] = R
    T[:3,  3] = translation
    return T


def best_fit_transform(A: np.ndarray, B: np.ndarray) -> np.ndarray:
    """SVD-based optimal rigid transform: maps A → B. Returns 4×4 matrix."""
    ca = np.mean(A, axis=0)
    cb = np.mean(B, axis=0)
    H  = (A - ca).T @ (B - cb)
    U, _, Vt = np.linalg.svd(H)
    R = Vt.T @ U.T
    if np.linalg.det(R) < 0:
        Vt[2, :] *= -1
        R = Vt.T @ U.T
    T = np.eye(4)
    T[:3, :3] = R
    T[:3,  3] = cb - R @ ca
    return T


def run_icp(src: np.ndarray, dst: np.ndarray,
            max_iter: int = 50,
            max_dist: float = 5.0,
            tol: float = 1e-6) -> np.ndarray:
    """
    Manual ICP — returns estimated 4×4 transform T_est such that
    T_est @ src ≈ dst  (in homogeneous coordinates).
    """
    try:
        from sklearn.neighbors import NearestNeighbors
    except ImportError:
        raise ImportError("Install scikit-learn:  pip install scikit-learn")

    src_cur = src.copy()
    T_total = np.eye(4)
    prev_err = float('inf')

    for _ in range(max_iter):
        nn = NearestNeighbors(n_neighbors=1, algorithm='kd_tree')
        nn.fit(dst)
        dists, idxs = nn.kneighbors(src_cur)
        dists = dists.ravel()
        idxs  = idxs.ravel()

        mask = dists < max_dist
        if mask.sum() < 10:
            break

        T_step  = best_fit_transform(src_cur[mask], dst[idxs[mask]])
        src_h   = np.hstack([src_cur, np.ones((len(src_cur), 1))])
        src_cur = (T_step @ src_h.T).T[:, :3]
        T_total = T_step @ T_total

        mean_err = float(np.mean(dists[mask]))
        if abs(prev_err - mean_err) < tol:
            break
        prev_err = mean_err

    # Recover the overall transform: T_est maps original src → aligned
    T_est = best_fit_transform(src, src_cur)
    return T_est


# ═══════════════════════════════════════════════════════════════════════════════
#  3.  Build Plotly figure
# ═══════════════════════════════════════════════════════════════════════════════
def build_figure(src: np.ndarray,
                 dst: np.ndarray,
                 aligned: np.ndarray) -> go.Figure:
    """Create the Plotly 3D scatter with exact dark-theme spec."""
    # Downsample: every N-th point, N = max(1, len // 1000)
    N = max(1, len(src) // 1000)

    def ds(pts):
        return pts[::N]

    s   = ds(src)
    d   = ds(dst)
    al  = ds(aligned)

    # Shared axis styling
    axis_style = dict(
        backgroundcolor=BG_SCENE,
        gridcolor=GRID_COL,
        color=AXIS_COL,
        showbackground=True,
        zerolinecolor=GRID_COL,
    )

    fig = go.Figure()

    # ── Trace 1: Source ──────────────────────────────────────────────────────
    fig.add_trace(go.Scatter3d(
        x=s[:, 0], y=s[:, 1], z=s[:, 2],
        mode='markers',
        name='Source \u2014 Original',
        marker=dict(size=1.8, color=BLUE, opacity=0.6),
    ))

    # ── Trace 2: Target ──────────────────────────────────────────────────────
    fig.add_trace(go.Scatter3d(
        x=d[:, 0], y=d[:, 1], z=d[:, 2],
        mode='markers',
        name='Target \u2014 Displaced',
        marker=dict(size=1.8, color=RED, opacity=0.6),
    ))

    # ── Trace 3: ICP Aligned ─────────────────────────────────────────────────
    fig.add_trace(go.Scatter3d(
        x=al[:, 0], y=al[:, 1], z=al[:, 2],
        mode='markers',
        name='ICP Aligned',
        marker=dict(size=1.8, color=GREEN, opacity=0.85),
    ))

    fig.update_layout(
        paper_bgcolor=BG_PAPER,
        font=dict(color=TEXT_COL),
        height=540,
        margin=dict(t=10, b=10, l=10, r=10),
        scene=dict(
            bgcolor=BG_SCENE,
            xaxis=dict(**axis_style, title='X'),
            yaxis=dict(**axis_style, title='Y'),
            zaxis=dict(**axis_style, title='Z'),
            # No aspectratio override — Plotly auto-scales
        ),
        legend=dict(
            x=0.01, y=0.99,
            bgcolor=BG_PAPER,
            bordercolor=GRID_COL,
            borderwidth=1,
            font=dict(size=12, color=TEXT_COL),
        ),
    )
    return fig


# ═══════════════════════════════════════════════════════════════════════════════
#  4.  Entry point
# ═══════════════════════════════════════════════════════════════════════════════
def main():
    # Locate cat1_un4.obj (same folder as this script)
    here    = os.path.dirname(os.path.abspath(__file__))
    obj_path = os.path.join(here, 'cat1_un4.obj')

    if not os.path.exists(obj_path):
        sys.exit(f"[ERROR] cat1_un4.obj not found at {obj_path}")

    print(f"[plotly_3d] Loading {obj_path} …")
    src = load_obj_vertices(obj_path)
    print(f"[plotly_3d] {len(src)} vertices loaded.")

    # Ground-truth transform (45° Z-rotation + 0.3 XY translation)
    ROTATION_DEG    = 45.0
    TRANSLATION     = [0.3, 0.3, 0.0]
    MAX_DIST        = 5.0
    MAX_ITER        = 50

    T_gt = make_ground_truth_transform(ROTATION_DEG, TRANSLATION)
    src_h = np.hstack([src, np.ones((len(src), 1))])
    dst   = (T_gt @ src_h.T).T[:, :3]

    print(f"[plotly_3d] Running manual ICP (max {MAX_ITER} iters, max_dist={MAX_DIST}) …")
    T_est   = run_icp(src, dst, max_iter=MAX_ITER, max_dist=MAX_DIST)
    aligned = (T_est @ src_h.T).T[:, :3]
    print("[plotly_3d] ICP done.")

    fig = build_figure(src, dst, aligned)
    fig.show(config={'displayModeBar': True})


if __name__ == '__main__':
    main()
