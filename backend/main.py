import os
import sys
import numpy as np
import asyncio
from fastapi import FastAPI, HTTPException, WebSocket, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import json
from sklearn.neighbors import NearestNeighbors

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ── open3d is OPTIONAL — only needed for use_open3d=True requests ─────────────
try:
    import open3d as o3d
    _O3D_AVAILABLE = True
except ImportError:
    _O3D_AVAILABLE = False
    print("[backend] open3d not installed — manual ICP only (use_open3d will be ignored).")

# ── Import core helpers from Dynamic.py (open3d-free versions below) ──────────
from Dynamic import (
    make_ground_truth_transform,
    extract_rotation_translation,
    rotation_matrix_to_angle_z,
    compute_fitness_rmse,
    best_fit_transform,
)


# ── Pure-Python OBJ loader (no open3d required) ───────────────────────────────
def load_obj_vertices(path: str) -> np.ndarray:
    """Read vertices directly from OBJ — works without open3d/ASSIMP."""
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


def sample_points_from_obj(path: str, num_points: int = 3000) -> np.ndarray:
    """
    Load OBJ and return up to num_points evenly sampled vertex positions.
    Falls back to open3d surface-sampling when available for better coverage.
    """
    if _O3D_AVAILABLE:
        mesh = o3d.io.read_triangle_mesh(path)
        if len(mesh.vertices) == 0:
            # ASSIMP failed — use manual vertex loader
            verts = load_obj_vertices(path)
        else:
            mesh.compute_vertex_normals()
            pcd = mesh.sample_points_uniformly(number_of_points=num_points)
            pts = np.asarray(pcd.points).copy()
            print(f"[backend] Loaded {len(pts)} points (open3d surface sampling).")
            return pts

    verts = load_obj_vertices(path)
    if len(verts) > num_points:
        idx = np.linspace(0, len(verts) - 1, num_points, dtype=int)
        verts = verts[idx]
    print(f"[backend] Loaded {len(verts)} points (manual OBJ parser).")
    return verts


# ─────────────────────────────────────────────────────────────────────────────
app = FastAPI(title="ICP Algorithm API v2")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Global state ──────────────────────────────────────────────────────────────
global_src_pts:    Optional[np.ndarray] = None
MESH_PATH_GLOBAL:  Optional[str]        = None

MESH_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "cat1_un4.obj")


@app.on_event("startup")
def startup_event():
    global global_src_pts, MESH_PATH_GLOBAL
    try:
        print(f"[backend] Loading {MESH_PATH} …")
        pts = sample_points_from_obj(MESH_PATH, num_points=3000)
        global_src_pts   = pts
        MESH_PATH_GLOBAL = MESH_PATH
        print(f"[backend] Ready — {len(global_src_pts)} source points.")
    except Exception as exc:
        print(f"[backend] Error loading mesh: {exc}")


class ICPRequest(BaseModel):
    rotation_angle:           float = 45.0
    translation_val:          float = 0.3
    max_iterations:           int   = 50
    max_correspondence_dist:  float = 5.0
    use_open3d:               bool  = False
    icp_method:               str   = "point_to_point"
    voxel_size:               float = 0.0


# ── Manual ICP streaming generator ───────────────────────────────────────────
def run_icp_manual_streaming(src_pts, dst_pts, max_iter, max_dist, threshold=1e-6):
    src_current = np.copy(src_pts)
    T_total     = np.eye(4)
    prev_error  = float('inf')

    for i in range(max_iter):
        nn = NearestNeighbors(n_neighbors=1)
        nn.fit(dst_pts)
        distances, indices = nn.kneighbors(src_current)
        distances = distances.ravel()
        indices   = indices.ravel()

        mask         = distances < max_dist
        inlier_ratio = mask.sum() / max(len(mask), 1)

        if mask.sum() < 10:
            break

        T_step       = best_fit_transform(src_current[mask], dst_pts[indices[mask]])
        src_h        = np.hstack([src_current, np.ones((len(src_current), 1))])
        src_current  = (T_step @ src_h.T).T[:, :3]
        T_total      = T_step @ T_total

        mean_error        = float(np.mean(distances[mask]))
        fitness, rmse     = compute_fitness_rmse(src_current, dst_pts, max_dist)
        conv              = abs(prev_error - mean_error) < threshold

        yield {
            "iteration":   i + 1,
            "src_current": src_current,
            "distances":   distances,
            "metrics":     {"error": mean_error, "inliers": inlier_ratio,
                            "fitness": fitness, "rmse": rmse},
            "converged":   conv,
        }

        if conv:
            break
        prev_error = mean_error

    return T_total


# ── Upload endpoint ───────────────────────────────────────────────────────────
@app.post("/api/upload")
async def upload_model(file: UploadFile = File(...)):
    global global_src_pts, MESH_PATH_GLOBAL
    try:
        content = await file.read()
        path    = os.path.join(os.path.dirname(__file__), "uploaded_model.obj")
        with open(path, "wb") as fh:
            fh.write(content)
        pts              = sample_points_from_obj(path, num_points=3000)
        global_src_pts   = pts
        MESH_PATH_GLOBAL = path
        return {"status": "success", "message": f"Loaded {len(pts)} points from {file.filename}"}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


# ── WebSocket ICP ─────────────────────────────────────────────────────────────
@app.websocket("/api/ws/run-icp")
async def run_icp_ws(websocket: WebSocket):
    await websocket.accept()
    if global_src_pts is None:
        await websocket.send_json({"error": "No model loaded"})
        await websocket.close()
        return

    try:
        data = await websocket.receive_text()
        req  = ICPRequest(**json.loads(data))

        # ── Build source + target ────────────────────────────────────────────
        src  = global_src_pts.copy()

        # Optional voxel downsampling (open3d only)
        if req.voxel_size > 0 and _O3D_AVAILABLE:
            pcd = o3d.geometry.PointCloud()
            pcd.points = o3d.utility.Vector3dVector(src)
            pcd = pcd.voxel_down_sample(req.voxel_size)
            src = np.asarray(pcd.points)

        T_gt     = make_ground_truth_transform(
            req.rotation_angle,
            [req.translation_val, req.translation_val, 0.0]
        )
        src_h    = np.hstack([src, np.ones((len(src), 1))])
        dst      = (T_gt @ src_h.T).T[:, :3]

        await websocket.send_json({
            "type":             "init",
            "source":           src.tolist(),
            "target":           dst.tolist(),
            "n_points":         len(src),
            "gt_transformation": T_gt.tolist(),
        })

        T_est  = np.eye(4)
        err_h, inl_h, fit_h, rms_h = [], [], [], []
        conv_at = -1

        use_o3d = req.use_open3d and _O3D_AVAILABLE

        if use_o3d:
            # ── Open3D path ─────────────────────────────────────────────────
            src_pcd = o3d.geometry.PointCloud()
            src_pcd.points = o3d.utility.Vector3dVector(src)
            tgt_pcd = o3d.geometry.PointCloud()
            tgt_pcd.points = o3d.utility.Vector3dVector(dst)

            if req.icp_method == "point_to_plane":
                for pcd in (src_pcd, tgt_pcd):
                    pcd.estimate_normals(
                        o3d.geometry.KDTreeSearchParamHybrid(radius=0.5, max_nn=30)
                    )
                    pcd.orient_normals_consistent_tangent_plane(k=15)
                estimation = o3d.pipelines.registration.TransformationEstimationPointToPlane()
            else:
                estimation = o3d.pipelines.registration.TransformationEstimationPointToPoint()

            result = o3d.pipelines.registration.registration_icp(
                src_pcd, tgt_pcd,
                max_correspondence_distance=req.max_correspondence_dist,
                init=np.eye(4),
                estimation_method=estimation,
                criteria=o3d.pipelines.registration.ICPConvergenceCriteria(
                    max_iteration=req.max_iterations,
                    relative_fitness=1e-6,
                    relative_rmse=1e-6,
                ),
            )
            T_est       = result.transformation
            src_aligned = (T_est @ src_h.T).T[:, :3]

            nn = NearestNeighbors(n_neighbors=1)
            nn.fit(dst)
            distances, _ = nn.kneighbors(src_aligned)

            await websocket.send_json({
                "type":           "final",
                "aligned":        src_aligned.tolist(),
                "distances":      distances.ravel().tolist(),
                "metrics": {
                    "rotation_error":    0.0,
                    "translation_error": 0.0,
                    "final_fitness":     result.fitness,
                    "final_rmse":        result.inlier_rmse,
                },
                "converged_at":   -1,
                "history":        {"error": [], "inlier_ratio": [], "fitness": [], "rmse": []},
                "transformation": T_est.tolist(),
            })

        else:
            # ── Manual streaming ICP path ────────────────────────────────────
            src_current = src.copy()
            T_total     = np.eye(4)

            for frame in run_icp_manual_streaming(
                src, dst, req.max_iterations, req.max_correspondence_dist
            ):
                src_current = frame["src_current"]
                T_total     = frame.get("T_total", T_total)
                m           = frame["metrics"]

                err_h.append(m["error"])
                inl_h.append(m["inliers"])
                fit_h.append(m["fitness"])
                rms_h.append(m["rmse"])

                await websocket.send_json({
                    "type":      "iteration",
                    "iteration": frame["iteration"],
                    "points":    src_current.tolist(),
                    "distances": frame["distances"].tolist(),
                    "metrics":   m,
                })
                await asyncio.sleep(0.04)

                if frame["converged"]:
                    conv_at = frame["iteration"]
                    break

            T_est       = best_fit_transform(src, src_current)
            angle_gt    = rotation_matrix_to_angle_z(extract_rotation_translation(T_gt)[0])
            angle_est   = rotation_matrix_to_angle_z(extract_rotation_translation(T_est)[0])
            t_gt        = extract_rotation_translation(T_gt)[1]
            t_est       = extract_rotation_translation(T_est)[1]

            nn = NearestNeighbors(n_neighbors=1)
            nn.fit(dst)
            final_dists, _ = nn.kneighbors(src_current)

            await websocket.send_json({
                "type":      "final",
                "aligned":   src_current.tolist(),
                "distances": final_dists.ravel().tolist(),
                "metrics": {
                    "rotation_error":    float(abs(angle_gt - angle_est)),
                    "translation_error": float(np.linalg.norm(t_gt - t_est)),
                    "final_fitness":     fit_h[-1] if fit_h else 0.0,
                    "final_rmse":        rms_h[-1] if rms_h else 0.0,
                },
                "converged_at": conv_at,
                "history": {
                    "error":        err_h,
                    "inlier_ratio": inl_h,
                    "fitness":      fit_h,
                    "rmse":         rms_h,
                },
                "transformation": T_est.tolist(),
            })

    except Exception as exc:
        import traceback
        print(traceback.format_exc())
        try:
            await websocket.send_json({"error": str(exc)})
        except Exception:
            pass
    finally:
        await websocket.close()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
