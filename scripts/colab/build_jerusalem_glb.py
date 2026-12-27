"""
1st-Century Jerusalem 3D Diorama Builder (Blender 4.2 Headless on Colab T4)
---------------------------------------------------------------------------
Produces:
  - /content/jerusalem_1c.glb        (Draco-compressed GLB, Y-up, <= 130k tris, ~3-6MB)
  - /content/jerusalem_1c_meta.json  (Exact Three.js Y-up coordinates for every landmark)
  - /content/preview_temple.png      (Herod's Temple & Temple Mount close 3/4 view)
  - /content/preview_olives.png      (Mount of Olives gaze across Kidron Valley)
  - /content/preview_golgotha.png    (Golgotha hill & 3 crosses outside west wall)
  - /content/preview_siloam.png      (Pool of Siloam & City of David ridge)

Coordinate contract:
  - Origin (0,0,0) in Blender XY = Temple Mount center (31.7780 N, 35.2355 E)
  - 1 unit = 1 meter, baseElevation = 600 m (so Blender Z = elevMeters - 600)
  - glTF export (export_yup=True) maps Blender (x, y, z) -> Three.js (x, z, -y)
    Therefore: Three.js +X = East, +Y = Up, +Z = South (Blender -Y).
"""

import io
import json
import math
import os
import random
import sys
import urllib.request

import bpy
import bmesh
from mathutils import Vector, Matrix

import numpy as np
from PIL import Image, ImageFilter

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
ORIGIN_LAT = 31.7780
ORIGIN_LNG = 35.2355
BASE_ELEV = 600.0
EXTENT_M = 2600.0  # 2.6 km x 2.6 km
HALF_EXT = EXTENT_M / 2.0
GRID_N = 180  # 180x180 -> ~64,082 terrain tris (leaves ample room for architecture)
TEX_SIZE = 2048

M_PER_DEG_LAT = 111132.0
M_PER_DEG_LNG = 111320.0 * math.cos(math.radians(ORIGIN_LAT))

OUT_DIR = "/content/jerusalem_build"
os.makedirs(OUT_DIR, exist_ok=True)

GLB_PATH = "/content/jerusalem_1c.glb"
META_PATH = "/content/jerusalem_1c_meta.json"

RNG = random.Random(70)  # deterministic layout


def b2t(x: float, y: float, z: float):
    """Convert Blender Z-up (x, y, z) to Three.js glTF Y-up (x, z, -y)."""
    return [round(float(x), 2), round(float(z), 2), round(float(-y), 2)]


def t2b_xy(tx: float, tz: float):
    """Convert Three.js (X=East, Z=South) to Blender XY (X=East, Y=North)."""
    return float(tx), float(-tz)


# ---------------------------------------------------------------------------
# 1. Fetch Real AWS Terrarium DEM Tiles (Zoom 14) & Resample
# ---------------------------------------------------------------------------
def latlng_to_tile(lat: float, lng: float, z: int):
    lat_rad = math.radians(lat)
    n = 2.0 ** z
    xtile = (lng + 180.0) / 360.0 * n
    ytile = (1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n
    return xtile, ytile


def fetch_terrarium_dem(z: int = 14) -> np.ndarray:
    dlat = (HALF_EXT * 1.15) / M_PER_DEG_LAT
    dlng = (HALF_EXT * 1.15) / M_PER_DEG_LNG
    x0, y0 = latlng_to_tile(ORIGIN_LAT + dlat, ORIGIN_LNG - dlng, z)
    x1, y1 = latlng_to_tile(ORIGIN_LAT - dlat, ORIGIN_LNG + dlng, z)

    tx_min, tx_max = int(math.floor(x0)), int(math.floor(x1))
    ty_min, ty_max = int(math.floor(y0)), int(math.floor(y1))
    cols = tx_max - tx_min + 1
    rows = ty_max - ty_min + 1

    print(f"[DEM] Fetching z={z} tiles x=[{tx_min}..{tx_max}] y=[{ty_min}..{ty_max}] ({cols}x{rows})")
    mosaic = np.zeros((rows * 256, cols * 256), dtype=np.float32)

    for ty in range(ty_min, ty_max + 1):
        for tx in range(tx_min, tx_max + 1):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png"
            req = urllib.request.Request(url, headers={"User-Agent": "Bible3DMap-Diorama/1.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
            img = Image.open(io.BytesIO(data)).convert("RGB")
            arr = np.asarray(img, dtype=np.float32)
            elev = (arr[:, :, 0] * 256.0 + arr[:, :, 1] + arr[:, :, 2] / 256.0) - 32768.0
            ry = (ty - ty_min) * 256
            rx = (tx - tx_min) * 256
            mosaic[ry : ry + 256, rx : rx + 256] = elev

    # Sample exact physical meters grid (row 0 = North/+HALF_EXT, row N-1 = South/-HALF_EXT)
    grid = np.zeros((GRID_N, GRID_N), dtype=np.float32)
    ys_m = np.linspace(HALF_EXT, -HALF_EXT, GRID_N)
    xs_m = np.linspace(-HALF_EXT, HALF_EXT, GRID_N)
    for j, ym in enumerate(ys_m):
        lat = ORIGIN_LAT + ym / M_PER_DEG_LAT
        for i, xm in enumerate(xs_m):
            lng = ORIGIN_LNG + xm / M_PER_DEG_LNG
            fx, fy = latlng_to_tile(lat, lng, z)
            px = np.clip((fx - tx_min) * 256.0, 0.0, mosaic.shape[1] - 1.001)
            py = np.clip((fy - ty_min) * 256.0, 0.0, mosaic.shape[0] - 1.001)
            ix, iy = int(px), int(py)
            dx, dy = px - ix, py - iy
            v00 = mosaic[iy, ix]
            v10 = mosaic[iy, ix + 1]
            v01 = mosaic[iy + 1, ix]
            v11 = mosaic[iy + 1, ix + 1]
            grid[j, i] = (
                v00 * (1 - dx) * (1 - dy)
                + v10 * dx * (1 - dy)
                + v01 * (1 - dx) * dy
                + v11 * dx * dy
            )
    print(f"[DEM] Real DEM loaded: min={grid.min():.1f}m, max={grid.max():.1f}m, mean={grid.mean():.1f}m")
    return grid


def synthetic_jerusalem_dem() -> np.ndarray:
    """Fallback realistic ridge-and-valley approximation if S3 is unreachable."""
    print("[DEM] WARNING: using synthetic fallback Jerusalem topography")
    ys_m = np.linspace(HALF_EXT, -HALF_EXT, GRID_N)
    xs_m = np.linspace(-HALF_EXT, HALF_EXT, GRID_N)
    X, Y = np.meshgrid(xs_m, ys_m)
    # Kidron valley around X=+260..320 curving slightly SW
    kidron_x = 270.0 - 0.14 * Y
    kidron = -78.0 * np.exp(-((X - kidron_x) / 145.0) ** 2)
    # Central (Tyropoeon) valley around X=-180
    central = -32.0 * np.exp(-((X + 185.0 - 0.04 * Y) / 120.0) ** 2)
    # Mount of Olives ridge on east (X > 520)
    olives = 75.0 * np.exp(-((X - 880.0) / 360.0) ** 2)
    # Temple Mount / City of David ridge dropping south
    south_drop = -0.065 * np.maximum(0.0, -Y)
    # Upper City / Western Hill rise
    west_hill = 38.0 * np.exp(-((X + 430.0) / 340.0) ** 2 - ((Y + 260.0) / 500.0) ** 2)
    # Hinnom valley south-west
    hinnom = -58.0 * np.exp(-((Y + 860.0 + 0.12 * X) / 155.0) ** 2) * (X < 350.0)
    return (742.0 + kidron + central + olives + west_hill + south_drop + hinnom).astype(np.float32)


def enhance_terrain_for_drama(dem: np.ndarray) -> np.ndarray:
    """Subtly deepen valley readability and sculpt Golgotha bluff & Siloam basin terrace."""
    ys_m = np.linspace(HALF_EXT, -HALF_EXT, GRID_N)
    xs_m = np.linspace(-HALF_EXT, HALF_EXT, GRID_N)
    X, Y = np.meshgrid(xs_m, ys_m)

    # Gentle vertical exaggeration (1.32x around 720m) so Kidron/Hinnom feel monumental
    elev = 720.0 + (dem - 720.0) * 1.32

    # Smooth micro-noise (deterministic fractal limestone ridges)
    noise = (
        2.2 * np.sin(X * 0.017 + 0.5) * np.cos(Y * 0.019 - 0.3)
        + 1.1 * np.sin(X * 0.043 - Y * 0.031)
        + 0.55 * np.cos(X * 0.089 + Y * 0.077)
    )
    elev = elev + noise

    # Flatten Temple Mount core subtly (0,0) rotated -8 deg for clean foundation embedding
    ang = math.radians(8.0)
    xr = X * math.cos(ang) - Y * math.sin(ang)
    yr = X * math.sin(ang) + Y * math.cos(ang)
    tm_mask = np.clip(1.0 - np.maximum(np.abs(xr) - 135.0, np.abs(yr) - 220.0) / 65.0, 0.0, 1.0)
    tm_target = float(elev[GRID_N // 2, GRID_N // 2]) + 4.0
    elev = elev * (1.0 - tm_mask * 0.55) + tm_target * (tm_mask * 0.55)

    # Golgotha rocky limestone quarry bluff outside west wall: Three.js (-545, -55) -> Blender (-545, +55)
    gx, gy = t2b_xy(-545.0, -55.0)
    gdist2 = (X - gx) ** 2 + (Y - gy) ** 2
    golgotha_mound = 26.0 * np.exp(-gdist2 / (95.0 ** 2))
    # Subtle stepped limestone quarry cliff on its south/east flank
    golgotha_step = 4.0 * np.tanh((np.sqrt(gdist2) - 42.0) * -0.18) * np.exp(-gdist2 / (115.0 ** 2))
    elev = elev + golgotha_mound + np.maximum(0.0, golgotha_step)

    # Pool of Siloam gentle depression terrace: Three.js (-40, +815) -> Blender (-40, -815)
    sx, sy = t2b_xy(-40.0, 815.0)
    sdist = np.sqrt((X - sx) ** 2 + (Y - sy) ** 2)
    siloam_mask = np.clip(1.0 - (sdist - 42.0) / 55.0, 0.0, 1.0)
    s_center_j = int(np.clip(round((HALF_EXT - sy) / EXTENT_M * (GRID_N - 1)), 0, GRID_N - 1))
    s_center_i = int(np.clip(round((sx + HALF_EXT) / EXTENT_M * (GRID_N - 1)), 0, GRID_N - 1))
    s_target = float(elev[s_center_j, s_center_i]) - 4.0
    elev = elev * (1.0 - siloam_mask * 0.85) + s_target * (siloam_mask * 0.85)

    return elev.astype(np.float32)


def sample_elev(elev_grid: np.ndarray, bx: float, by: float) -> float:
    """Bilinear sample terrain Z (in Blender units: elevMeters - BASE_ELEV)."""
    fx = (bx + HALF_EXT) / EXTENT_M * (GRID_N - 1)
    fy = (HALF_EXT - by) / EXTENT_M * (GRID_N - 1)
    fx = max(0.0, min(GRID_N - 1.001, fx))
    fy = max(0.0, min(GRID_N - 1.001, fy))
    ix, iy = int(fx), int(fy)
    dx, dy = fx - ix, fy - iy
    v00 = float(elev_grid[iy, ix])
    v10 = float(elev_grid[iy, ix + 1])
    v01 = float(elev_grid[iy + 1, ix])
    v11 = float(elev_grid[iy + 1, ix + 1])
    e = v00 * (1 - dx) * (1 - dy) + v10 * dx * (1 - dy) + v01 * (1 - dx) * dy + v11 * dx * dy
    return e - BASE_ELEV


# ---------------------------------------------------------------------------
# 2. Generate 2K Procedural PBR Maps (Albedo, Normal, Roughness)
# ---------------------------------------------------------------------------
def generate_pbr_maps(elev_grid: np.ndarray):
    print("[TEX] Generating 2048x2048 ancient Judean limestone PBR textures...")
    # Upsample elevation to TEX_SIZE with bicubic smoothing
    e_img = Image.fromarray(elev_grid, mode="F").resize((TEX_SIZE, TEX_SIZE), Image.BICUBIC)
    E = np.asarray(e_img, dtype=np.float32)

    cell = EXTENT_M / (TEX_SIZE - 1)
    dEy, dEx = np.gradient(E, cell)
    slope = np.sqrt(dEx * dEx + dEy * dEy)
    slope_norm = np.clip(slope / 0.58, 0.0, 1.0)

    # Laplacian-like curvature for valley crevices / ridge dust (fast separable numpy blur)
    k = 18
    kernel = np.ones(2 * k + 1, dtype=np.float32) / (2 * k + 1)
    pad = np.pad(E, k, mode="edge")
    blur_x = np.apply_along_axis(lambda m: np.convolve(m, kernel, mode="valid"), axis=1, arr=pad[k:-k, :])
    blur = np.apply_along_axis(lambda m: np.convolve(m, kernel, mode="valid"), axis=0, arr=np.pad(blur_x, ((k, k), (0, 0)), mode="edge"))
    ao = np.clip(0.84 + (E - blur) * 0.018, 0.52, 1.05)

    # World coordinates
    xs = np.linspace(-HALF_EXT, HALF_EXT, TEX_SIZE, dtype=np.float32)
    ys = np.linspace(HALF_EXT, -HALF_EXT, TEX_SIZE, dtype=np.float32)
    X, Y = np.meshgrid(xs, ys)

    # Layered rock & soil noise (completely deterministic, zero modern roads!)
    n1 = np.sin(X * 0.013 + Y * 0.009) * np.cos(X * 0.007 - Y * 0.015)
    n2 = np.sin(X * 0.051 - Y * 0.038 + 1.2) * np.cos(Y * 0.062)
    n3 = np.sin(E * 0.58 + n1 * 2.1)  # horizontal Judean limestone strata!
    fine = np.sin(X * 0.23 + n2 * 2.0) * np.sin(Y * 0.27 - n1 * 2.0)

    # Base palette (warm Jerusalem limestone, dusty ochre earth, olive scrubland)
    soil = np.array([0.74, 0.63, 0.47], dtype=np.float32)
    rock = np.array([0.62, 0.54, 0.43], dtype=np.float32)
    pale_stone = np.array([0.84, 0.77, 0.65], dtype=np.float32)
    olive_grass = np.array([0.42, 0.46, 0.29], dtype=np.float32)
    dry_valley = np.array([0.52, 0.45, 0.34], dtype=np.float32)

    albedo = np.broadcast_to(soil, (TEX_SIZE, TEX_SIZE, 3)).copy()

    # Mix pale limestone rock on steep slopes with strata banding
    rock_mask = np.clip(slope_norm * 1.25 - 0.12, 0.0, 1.0)[..., None]
    strata_val = (0.5 + 0.5 * n3)[..., None]
    cliff_col = rock * (1.0 - strata_val * 0.45) + pale_stone * (strata_val * 0.45)
    albedo = albedo * (1.0 - rock_mask) + cliff_col * rock_mask

    # Gentle olive scrub & terraced greenery on Mount of Olives & gentle valley floors
    olives_zone = np.clip((X - 240.0) / 360.0, 0.0, 1.0) * np.clip(1.0 - slope_norm * 1.35, 0.0, 1.0)
    scrub_noise = np.clip(0.35 + 0.45 * n1 + 0.25 * n2, 0.0, 1.0)
    veg_mask = np.clip(olives_zone * scrub_noise * 0.72 + (1.0 - slope_norm) * np.clip(-0.1 + 0.3 * n1, 0.0, 0.25), 0.0, 0.75)[..., None]
    albedo = albedo * (1.0 - veg_mask) + olive_grass * veg_mask

    # Kidron valley wadi bed slightly darker earth
    kidron_x = 270.0 - 0.14 * Y
    wadi_mask = np.exp(-((X - kidron_x) / 48.0) ** 2)[..., None] * 0.45
    albedo = albedo * (1.0 - wadi_mask) + dry_valley * wadi_mask

    # Golgotha pale quarry rock exposure
    gx, gy = t2b_xy(-545.0, -55.0)
    g_mask = np.exp(-(((X - gx) ** 2 + (Y - gy) ** 2) / (92.0 ** 2)))[..., None] * 0.65
    albedo = albedo * (1.0 - g_mask) + pale_stone * g_mask

    # Subtle dusty city-ground brightening under Old City & City of David
    city_mask = np.clip(
        np.exp(-(((X + 200.0) / 260.0) ** 2 + ((Y + 250.0) / 380.0) ** 2))
        + np.exp(-(((X + 20.0) / 110.0) ** 2 + ((Y + 490.0) / 240.0) ** 2)),
        0.0,
        0.6,
    )[..., None]
    albedo = albedo * (1.0 - city_mask * 0.32) + np.array([0.78, 0.69, 0.56], dtype=np.float32) * (city_mask * 0.32)

    # Fine grain & crevice AO
    grain = (1.0 + fine * 0.045 + n2 * 0.03)[..., None]
    albedo = np.clip(albedo * grain * ao[..., None], 0.0, 1.0)

    albedo_path = os.path.join(OUT_DIR, "terrain_albedo.png")
    Image.fromarray((albedo * 255).astype(np.uint8), mode="RGB").save(albedo_path, optimize=True)

    # Normal map from elevation + rock strata + fine grain
    bump = E + n3 * 1.45 * slope_norm + fine * 0.85
    db_y, db_x = np.gradient(bump, cell)
    nx = -db_x * 2.2
    ny = db_y * 2.2  # OpenGL normal (+Y up in UV space)
    nz = np.ones_like(nx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    normal_rgb = np.stack([(nx / nlen) * 0.5 + 0.5, (ny / nlen) * 0.5 + 0.5, (nz / nlen) * 0.5 + 0.5], axis=-1)
    normal_path = os.path.join(OUT_DIR, "terrain_normal.png")
    Image.fromarray(np.clip(normal_rgb * 255, 0, 255).astype(np.uint8), mode="RGB").save(normal_path, optimize=True)

    # Roughness map (rock slightly smoother than loose dust)
    rough = np.clip(0.88 - slope_norm * 0.16 + fine * 0.04, 0.62, 0.96)
    rough_path = os.path.join(OUT_DIR, "terrain_rough.png")
    Image.fromarray((rough * 255).astype(np.uint8), mode="L").save(rough_path, optimize=True)

    print("[TEX] Saved Albedo / Normal / Roughness PNGs.")
    return albedo_path, normal_path, rough_path


# ---------------------------------------------------------------------------
# 3. Blender Helpers & Materials
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name: str, color, roughness: float = 0.72, metallic: float = 0.0, emission=None, emission_strength: float = 0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_terrain_mat(albedo_path: str, normal_path: str, rough_path: str):
    mat = bpy.data.materials.new("JerusalemTerrain")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = bpy.data.images.load(albedo_path)
    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    tex_rgh = nt.nodes.new("ShaderNodeTexImage")
    tex_rgh.image = bpy.data.images.load(rough_path)
    tex_rgh.image.colorspace_settings.name = "Non-Color"
    nt.links.new(tex_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.image = bpy.data.images.load(normal_path)
    tex_nrm.image.colorspace_settings.name = "Non-Color"
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 1.25
    nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


class MeshBatcher:
    """Collects boxes, cylinders, domes, cones per material to keep draw calls tiny."""

    def __init__(self, name: str, mat):
        self.name = name
        self.mat = mat
        self.bm = bmesh.new()

    def _transform(self, loc, rot_z=0.0, rot_y=0.0, rot_x=0.0, scale=(1, 1, 1)):
        m = Matrix.Translation(Vector(loc))
        m = m @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Rotation(rot_y, 4, "Y") @ Matrix.Rotation(rot_x, 4, "X")
        m = m @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        return m

    def add_box(self, center, size, rot_z=0.0, rot_x=0.0, rot_y=0.0):
        m = self._transform(center, rot_z=rot_z, rot_x=rot_x, rot_y=rot_y, scale=size)
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)

    def add_cylinder(self, center, radius, height, segments=8, rot_z=0.0):
        m = self._transform(center, rot_z=rot_z)
        bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=radius,
            radius2=radius,
            depth=height,
            matrix=m,
        )

    def add_cone(self, center, r1, r2, height, segments=8, rot_z=0.0):
        m = self._transform(center, rot_z=rot_z)
        bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=r1,
            radius2=r2,
            depth=height,
            matrix=m,
        )

    def add_dome(self, center, radius, z_scale=0.65, segments=10, rings=5):
        m = self._transform(center, scale=(radius, radius, radius * z_scale))
        bmesh.ops.create_uvsphere(self.bm, u_segments=segments, v_segments=rings, radius=1.0, matrix=m)

    def add_icosphere(self, center, rx, ry, rz, subdivisions=1, rot_z=0.0):
        m = self._transform(center, rot_z=rot_z, scale=(rx, ry, rz))
        bmesh.ops.create_icosphere(self.bm, subdivisions=subdivisions, radius=1.0, matrix=m)

    def build(self, smooth=False):
        if len(self.bm.verts) == 0:
            self.bm.free()
            return None
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        if smooth:
            for p in mesh.polygons:
                p.use_smooth = True
        obj = bpy.data.objects.new(self.name, mesh)
        obj.data.materials.append(self.mat)
        bpy.context.collection.objects.link(obj)
        return obj


# ---------------------------------------------------------------------------
# 4. Build Terrain Mesh
# ---------------------------------------------------------------------------
def build_terrain_mesh(elev_grid: np.ndarray, terrain_mat):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    xs = np.linspace(-HALF_EXT, HALF_EXT, GRID_N)
    ys = np.linspace(HALF_EXT, -HALF_EXT, GRID_N)

    verts = []
    for j in range(GRID_N):
        row = []
        for i in range(GRID_N):
            v = bm.verts.new((float(xs[i]), float(ys[j]), float(elev_grid[j, i] - BASE_ELEV)))
            row.append(v)
        verts.append(row)

    for j in range(GRID_N - 1):
        for i in range(GRID_N - 1):
            v00 = verts[j][i]
            v10 = verts[j][i + 1]
            v11 = verts[j + 1][i + 1]
            v01 = verts[j + 1][i]
            f = bm.faces.new((v00, v01, v11, v10))
            f.smooth = True
            uvs = [
                (i / (GRID_N - 1), 1.0 - j / (GRID_N - 1)),
                (i / (GRID_N - 1), 1.0 - (j + 1) / (GRID_N - 1)),
                ((i + 1) / (GRID_N - 1), 1.0 - (j + 1) / (GRID_N - 1)),
                ((i + 1) / (GRID_N - 1), 1.0 - j / (GRID_N - 1)),
            ]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv

    # Skirt walls along perimeter so diorama has a crisp geological edge
    skirt_z = float(elev_grid.min() - BASE_ELEV - 35.0)
    def add_skirt_edge(edge_verts):
        prev_b = bm.verts.new((edge_verts[0].co.x, edge_verts[0].co.y, skirt_z))
        for k in range(len(edge_verts) - 1):
            t0, t1 = edge_verts[k], edge_verts[k + 1]
            b1 = bm.verts.new((t1.co.x, t1.co.y, skirt_z))
            f = bm.faces.new((t0, b1, t1))
            f2 = bm.faces.new((t0, prev_b, b1))
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.5)
            for loop in f2.loops:
                loop[uv_layer].uv = (0.5, 0.5)
            prev_b = b1

    add_skirt_edge([verts[0][i] for i in range(GRID_N)])
    add_skirt_edge([verts[j][GRID_N - 1] for j in range(GRID_N)])
    add_skirt_edge([verts[GRID_N - 1][i] for i in range(GRID_N - 1, -1, -1)])
    add_skirt_edge([verts[j][0] for j in range(GRID_N - 1, -1, -1)])

    mesh = bpy.data.meshes.new("JerusalemTerrainMesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("JerusalemTerrain", mesh)
    obj.data.materials.append(terrain_mat)
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 5. Build 1st-Century Jerusalem Architecture & Landscape
# ---------------------------------------------------------------------------
def build_jerusalem_landmarks(elev_grid: np.ndarray):
    # Shared dignified 1st-century materials
    m_ashlar = make_mat("HerodianAshlar", (0.85, 0.78, 0.65), roughness=0.72)
    m_marble = make_mat("TempleWhiteLimestone", (0.94, 0.91, 0.84), roughness=0.45)
    m_gold = make_mat("TempleGold", (0.95, 0.73, 0.22), roughness=0.22, metallic=0.92)
    m_roof = make_mat("TerracottaRoof", (0.64, 0.36, 0.24), roughness=0.82)
    m_house = make_mat("JudeanHouseStone", (0.79, 0.71, 0.58), roughness=0.82)
    m_wall = make_mat("CityWallStone", (0.69, 0.62, 0.51), roughness=0.86)
    m_rock = make_mat("GolgothaRock", (0.70, 0.61, 0.49), roughness=0.92)
    m_wood = make_mat("CrossTimber", (0.28, 0.17, 0.10), roughness=0.9)
    m_trunk = make_mat("OliveTrunk", (0.30, 0.23, 0.16), roughness=0.92)
    m_leaf = make_mat("OliveFoliage", (0.33, 0.41, 0.24), roughness=0.86)
    m_water = make_mat("SiloamWater", (0.14, 0.46, 0.54), roughness=0.12, metallic=0.15)
    m_altar = make_mat("BronzeAltar", (0.42, 0.30, 0.18), roughness=0.48, metallic=0.7)
    m_fire = make_mat("AltarEmber", (1.0, 0.52, 0.12), roughness=0.5, emission=(1.0, 0.45, 0.08), emission_strength=4.5)

    B = {
        "ashlar": MeshBatcher("HerodianAshlar", m_ashlar),
        "marble": MeshBatcher("TempleWhiteLimestone", m_marble),
        "gold": MeshBatcher("TempleGold", m_gold),
        "roof": MeshBatcher("TerracottaRoof", m_roof),
        "house": MeshBatcher("JudeanHouses", m_house),
        "wall": MeshBatcher("CityWalls", m_wall),
        "rock": MeshBatcher("GolgothaQuarry", m_rock),
        "wood": MeshBatcher("TimberCrosses", m_wood),
        "trunk": MeshBatcher("OliveTrunks", m_trunk),
        "leaf": MeshBatcher("OliveFoliage", m_leaf),
        "water": MeshBatcher("SiloamPoolWater", m_water),
        "altar": MeshBatcher("BronzeAltar", m_altar),
        "fire": MeshBatcher("AltarFire", m_fire),
    }

    rot = math.radians(-8.0)  # historical Temple Mount skew
    cos_r, sin_r = math.cos(rot), math.sin(rot)

    def tm_local(lx, ly, lz_offset=0.0, platform_z=0.0):
        wx = lx * cos_r - ly * sin_r
        wy = lx * sin_r + ly * cos_r
        return (wx, wy, platform_z + lz_offset)

    # ---- A. Temple Mount & Herod's Temple (center 0, 0) ----
    tm_ground = sample_elev(elev_grid, 0.0, 0.0)
    tm_top = tm_ground + 22.0  # towering retaining wall esplanade
    tm_base = tm_ground - 46.0
    tm_h = tm_top - tm_base
    tm_w, tm_l = 278.0, 446.0

    # Massive Herodian platform block
    B["ashlar"].add_box((0.0, 0.0, (tm_top + tm_base) * 0.5), (tm_w, tm_l, tm_h), rot_z=rot)
    # Recessed upper esplanade courtyard slab
    B["marble"].add_box((0.0, 0.0, tm_top + 0.6), (tm_w - 6, tm_l - 6, 1.2), rot_z=rot)

    # Retaining wall corner pilasters & buttresses along east/south wall (monumental relief!)
    for ly in range(-210, 215, 28):
        B["ashlar"].add_box(tm_local(tm_w * 0.5 + 1.4, ly, -tm_h * 0.5, tm_top), (3.2, 4.2, tm_h), rot_z=rot)
        B["ashlar"].add_box(tm_local(-tm_w * 0.5 - 1.4, ly, -tm_h * 0.5, tm_top), (3.2, 4.2, tm_h), rot_z=rot)
    for lx in range(-125, 130, 28):
        B["ashlar"].add_box(tm_local(lx, -tm_l * 0.5 - 1.4, -tm_h * 0.5, tm_top), (4.2, 3.2, tm_h), rot_z=rot)

    # Parapet battlements around outer esplanade
    B["ashlar"].add_box(tm_local(tm_w * 0.5 - 1.5, 0, 2.2, tm_top), (3.0, tm_l, 4.4), rot_z=rot)
    B["ashlar"].add_box(tm_local(-tm_w * 0.5 + 1.5, 0, 2.2, tm_top), (3.0, tm_l, 4.4), rot_z=rot)
    B["ashlar"].add_box(tm_local(0, tm_l * 0.5 - 1.5, 2.2, tm_top), (tm_w, 3.0, 4.4), rot_z=rot)

    # Southern Royal Stoa (grand basilica with terracotta roof & double colonnade)
    stoa_h = 20.0
    stoa_y = -tm_l * 0.5 + 22.0
    B["ashlar"].add_box(tm_local(0, stoa_y, stoa_h * 0.5, tm_top), (tm_w - 8, 34.0, stoa_h), rot_z=rot)
    B["roof"].add_box(tm_local(0, stoa_y, stoa_h + 2.8, tm_top), (tm_w - 4, 38.0, 5.6), rot_z=rot)
    B["marble"].add_box(tm_local(0, stoa_y, stoa_h + 7.2, tm_top), (tm_w * 0.68, 16.0, 4.6), rot_z=rot)
    B["roof"].add_box(tm_local(0, stoa_y, stoa_h + 11.2, tm_top), (tm_w * 0.70, 18.0, 3.4), rot_z=rot)
    for lx in range(-124, 128, 14):
        B["marble"].add_cylinder(tm_local(lx, stoa_y + 18.0, stoa_h * 0.5, tm_top), 1.45, stoa_h, segments=8)

    # Solomon's Portico (East Colonnade)
    for ly in range(-165, 200, 16):
        B["marble"].add_cylinder(tm_local(tm_w * 0.5 - 18.0, ly, 7.5, tm_top), 1.25, 15.0, segments=8)
    B["ashlar"].add_box(tm_local(tm_w * 0.5 - 11.0, 15.0, 15.6, tm_top), (19.0, 380.0, 2.2), rot_z=rot)
    B["roof"].add_box(tm_local(tm_w * 0.5 - 11.0, 15.0, 17.5, tm_top), (20.0, 382.0, 1.8), rot_z=rot)

    # North & West Porticoes
    for ly in range(-165, 200, 18):
        B["marble"].add_cylinder(tm_local(-tm_w * 0.5 + 16.0, ly, 6.8, tm_top), 1.15, 13.6, segments=8)
    B["ashlar"].add_box(tm_local(-tm_w * 0.5 + 10.0, 15.0, 14.2, tm_top), (16.0, 380.0, 2.0), rot_z=rot)
    B["roof"].add_box(tm_local(-tm_w * 0.5 + 10.0, 15.0, 16.0, tm_top), (17.0, 382.0, 1.8), rot_z=rot)
    B["ashlar"].add_box(tm_local(0, tm_l * 0.5 - 12.0, 14.0, tm_top), (tm_w - 10, 16.0, 2.2), rot_z=rot)
    B["roof"].add_box(tm_local(0, tm_l * 0.5 - 12.0, 15.8, tm_top), (tm_w - 8, 17.0, 1.8), rot_z=rot)

    # Southern Hulda Steps (broad monumental pilgrim staircase!)
    for step in range(10):
        sz = tm_top - 22.0 + step * 1.9
        B["ashlar"].add_box(tm_local(-32.0, -tm_l * 0.5 - 24.0 + step * 2.3, sz - tm_top, tm_top), (74.0, 4.0, 22.0 + step * 1.9), rot_z=rot)
        B["ashlar"].add_box(tm_local(68.0, -tm_l * 0.5 - 20.0 + step * 2.0, sz - tm_top, tm_top), (46.0, 3.8, 22.0 + step * 1.9), rot_z=rot)

    # Inner Sacred Precinct (Soreg + Court of Women + Inner Court)
    court_x, court_y = -6.0, 22.0
    court_z = tm_top + 6.0
    B["marble"].add_box(tm_local(court_x, court_y, 3.2, tm_top), (138.0, 96.0, 6.4), rot_z=rot)
    # Inner court perimeter walls
    for dy in (-47.0, 47.0):
        B["marble"].add_box(tm_local(court_x, court_y + dy, 12.0, tm_top), (140.0, 4.0, 18.0), rot_z=rot)
    B["marble"].add_box(tm_local(court_x - 68.0, court_y, 12.0, tm_top), (4.0, 96.0, 18.0), rot_z=rot)
    B["marble"].add_box(tm_local(court_x + 68.0, court_y, 12.0, tm_top), (4.0, 96.0, 18.0), rot_z=rot)
    # Nicanor / Beautiful Gate golden eastern gatehouse
    B["marble"].add_box(tm_local(court_x + 68.0, court_y, 15.0, tm_top), (12.0, 22.0, 24.0), rot_z=rot)
    B["gold"].add_box(tm_local(court_x + 74.2, court_y, 13.0, tm_top), (1.2, 10.0, 14.0), rot_z=rot)

    # Hero Landmark: Herod's Temple Sanctuary (white limestone + gleaming gold!)
    sanct_x, sanct_y = court_x - 24.0, court_y
    # Main Nave / Holy Place & Holy of Holies
    B["marble"].add_box(tm_local(sanct_x, sanct_y, 24.0, court_z), (54.0, 34.0, 48.0), rot_z=rot)
    # Towering wider Ulam (Porch / Facade facing East)
    B["marble"].add_box(tm_local(sanct_x + 28.0, sanct_y, 27.0, court_z), (16.0, 56.0, 54.0), rot_z=rot)
    # Gleaming Gold Façade Trim, Cornice, Portal & Roof Crown!
    B["gold"].add_box(tm_local(sanct_x + 36.4, sanct_y, 22.0, court_z), (1.5, 22.0, 34.0), rot_z=rot)
    B["gold"].add_box(tm_local(sanct_x + 28.0, sanct_y, 55.2, court_z), (17.2, 57.5, 3.0), rot_z=rot)
    B["gold"].add_box(tm_local(sanct_x, sanct_y, 49.0, court_z), (55.0, 35.0, 2.2), rot_z=rot)
    # 4 golden roof trim finials / cornice crown
    for dy in (-25.0, -10.0, 10.0, 25.0):
        B["gold"].add_cone(tm_local(sanct_x + 28.0, sanct_y + dy, 59.0, court_z), 1.2, 0.25, 5.2, segments=6)

    # Monumental Bronze Altar & glowing ember in front of Sanctuary
    altar_pos = tm_local(sanct_x + 56.0, sanct_y, 4.5, court_z)
    B["altar"].add_box(altar_pos, (16.0, 16.0, 9.0), rot_z=rot)
    B["fire"].add_icosphere(tm_local(sanct_x + 56.0, sanct_y, 10.5, court_z), 4.0, 4.0, 3.0, subdivisions=1)

    temple_meta = b2t(*tm_local(sanct_x + 12.0, sanct_y, 28.0, court_z))

    # ---- B. Antonia Fortress (NW corner of Temple Mount) ----
    af_x, af_y = -115.0, 245.0
    af_z = max(tm_top - 4.0, sample_elev(elev_grid, af_x, af_y))
    B["ashlar"].add_box((af_x, af_y, af_z - 6.0), (88.0, 56.0, 48.0), rot_z=rot)
    for dx, dy, h in [(-38, -22, 34), (38, -22, 34), (-38, 22, 34), (38, 22, 46)]:
        B["ashlar"].add_box((af_x + dx, af_y + dy, af_z + 18.0 + (h - 34) * 0.5), (16.0, 16.0, h), rot_z=rot)
        B["roof"].add_box((af_x + dx, af_y + dy, af_z + 18.0 + h * 0.5 + 1.0), (17.5, 17.5, 2.2), rot_z=rot)
    antonia_meta = b2t(af_x, af_y, af_z + 24.0)

    # ---- C. 1st-Century City Walls (keeping Golgotha OUTSIDE western wall!) ----
    def add_wall_segment(p1, p2, height=16.0, thickness=6.5):
        x1, y1 = p1
        x2, y2 = p2
        dist = math.hypot(x2 - x1, y2 - y1)
        steps = max(2, int(dist / 36.0))
        ang = math.atan2(y2 - y1, x2 - x1)
        for s in range(steps):
            t0 = s / steps
            t1 = (s + 1) / steps
            mx = x1 + (x2 - x1) * (t0 + t1) * 0.5
            my = y1 + (y2 - y1) * (t0 + t1) * 0.5
            seg_len = dist / steps + 1.2
            gz = sample_elev(elev_grid, mx, my)
            B["wall"].add_box((mx, my, gz + height * 0.5 - 12.0), (seg_len, thickness, height + 24.0), rot_z=ang)
            if s % 2 == 0:
                B["wall"].add_box((mx, my, gz + height * 0.5 - 8.0), (10.5, 10.5, height + 28.0), rot_z=ang)

    # Western wall intentionally curves east of Golgotha (-545, +55)
    wall_pts = [
        (-138, 222),   # Antonia link
        (-285, 210),   # North-central wall
        (-395, 95),    # Runs EAST of Golgotha! (Golgotha outside the wall)
        (-455, -80),
        (-495, -280),
        (-465, -520),  # SW Mount Zion corner
        (-245, -750),  # South wall toward Siloam
        (-85, -860),   # Enclosing Pool of Siloam tip
        (35, -830),
        (105, -590),   # East ridge of City of David above Kidron
        (142, -230),   # Link up to Temple Mount SE corner
    ]
    for i in range(len(wall_pts) - 1):
        add_wall_segment(wall_pts[i], wall_pts[i + 1], height=15.0, thickness=6.2)

    # ---- D. HERO LANDMARK: Golgotha Hill (Calvary) — Outside West Wall ----
    gx, gy = t2b_xy(-545.0, -55.0)
    gz = sample_elev(elev_grid, gx, gy)
    # Sculpted stratified limestone quarry outcrop
    B["rock"].add_icosphere((gx, gy, gz - 4.0), 46.0, 38.0, 17.0, subdivisions=2, rot_z=0.3)
    B["rock"].add_icosphere((gx - 18.0, gy + 12.0, gz - 6.0), 30.0, 26.0, 13.0, subdivisions=2, rot_z=-0.5)
    B["rock"].add_icosphere((gx + 22.0, gy - 10.0, gz - 7.0), 26.0, 22.0, 12.0, subdivisions=1, rot_z=0.7)
    crest_z = gz + 12.2

    # Solemn Three Timber Crosses on Golgotha crest (tall enough to read clearly from afar!)
    cross_specs = [
        (0.0, 0.0, 19.0, 10.5, 0.18),      # center cross
        (-13.5, -5.0, 14.5, 8.0, -0.15),   # left cross
        (13.0, 6.0, 14.5, 8.0, 0.42),      # right cross
    ]
    for cx_off, cy_off, ch, cw, c_rot in cross_specs:
        cx, cy = gx + cx_off, gy + cy_off
        cz = sample_elev(elev_grid, cx, cy) + 11.2
        B["wood"].add_box((cx, cy, cz + ch * 0.5 - 3.0), (1.35, 1.35, ch + 6.0), rot_z=c_rot)
        B["wood"].add_box((cx, cy, cz + ch * 0.72), (cw, 1.15, 1.35), rot_z=c_rot)

    # Rock-cut Garden Tomb alcove at northern cliff side of Golgotha
    tomb_x, tomb_y = gx - 42.0, gy + 36.0
    tomb_z = sample_elev(elev_grid, tomb_x, tomb_y)
    B["rock"].add_box((tomb_x, tomb_y, tomb_z + 4.5), (16.0, 14.0, 11.0), rot_z=-0.4)
    B["wood"].add_box((tomb_x + 7.4, tomb_y - 2.6, tomb_z + 2.8), (2.2, 4.6, 5.6), rot_z=-0.4)  # dark doorway
    B["ashlar"].add_cylinder((tomb_x + 9.0, tomb_y + 1.0, tomb_z + 2.2), 2.8, 1.4, segments=12, rot_z=0.4)  # rolling stone silhouette

    golgotha_meta = b2t(gx, gy, crest_z + 8.0)

    # ---- E. HERO LANDMARK: Pool of Siloam (Southern Tip of City of David) ----
    sx, sy = t2b_xy(-40.0, 815.0)
    sz = sample_elev(elev_grid, sx, sy)
    p_rot = math.radians(12.0)
    pw, pl = 66.0, 48.0

    # Deep limestone basin plinth
    B["ashlar"].add_box((sx, sy, sz - 6.0), (pw + 20.0, pl + 20.0, 14.0), rot_z=p_rot)
    # Stepped terraces descending toward water on all 4 sides
    for step in range(4):
        s_off = step * 3.8
        B["marble"].add_box((sx, sy, sz + 3.2 - step * 1.15), (pw + 14.0 - s_off * 2, 6.0, 1.4), rot_z=p_rot)
        # Side steps (offset along rotated Y)
        ny_top = sy + (pl * 0.5 - s_off) * math.cos(p_rot)
        nx_top = sx - (pl * 0.5 - s_off) * math.sin(p_rot)
        ny_bot = sy - (pl * 0.5 - s_off) * math.cos(p_rot)
        nx_bot = sx + (pl * 0.5 - s_off) * math.sin(p_rot)
        B["marble"].add_box((nx_top, ny_top, sz + 2.9 - step * 1.1), (pw + 10.0 - s_off * 1.6, 4.4, 1.4), rot_z=p_rot)
        B["marble"].add_box((nx_bot, ny_bot, sz + 2.9 - step * 1.1), (pw + 10.0 - s_off * 1.6, 4.4, 1.4), rot_z=p_rot)

    # Shimmering teal-blue pool water plane
    B["water"].add_box((sx, sy, sz + 1.15), (pw - 12.0, pl - 12.0, 0.8), rot_z=p_rot)

    # North colonnade portico bordering Pool of Siloam
    for lx in range(-28, 32, 11):
        cx = sx + lx * math.cos(p_rot) - (pl * 0.5 + 4.5) * math.sin(p_rot)
        cy = sy + lx * math.sin(p_rot) + (pl * 0.5 + 4.5) * math.cos(p_rot)
        B["marble"].add_cylinder((cx, cy, sz + 6.5), 0.95, 11.0, segments=8)
    l_cx = sx - (pl * 0.5 + 4.5) * math.sin(p_rot)
    l_cy = sy + (pl * 0.5 + 4.5) * math.cos(p_rot)
    B["ashlar"].add_box((l_cx, l_cy, sz + 12.5), (pw + 4.0, 7.0, 1.6), rot_z=p_rot)
    B["roof"].add_box((l_cx, l_cy, sz + 14.0), (pw + 5.0, 7.5, 1.4), rot_z=p_rot)

    siloam_meta = b2t(sx, sy, sz + 4.0)

    # ---- F. 1st-Century Houses: City of David & Upper City ----
    def scatter_houses(xmin, xmax, ymin, ymax, count, scale_mult=1.0, dome_chance=0.22):
        placed = 0
        attempts = 0
        while placed < count and attempts < count * 5:
            attempts += 1
            hx = RNG.uniform(xmin, xmax)
            hy = RNG.uniform(ymin, ymax)
            # Keep clear of Temple Mount
            if -165 < hx < 165 and -245 < hy < 265:
                continue
            # Keep clear of Pool of Siloam
            if math.hypot(hx - sx, hy - sy) < 62:
                continue
            # Keep clear of Golgotha
            if math.hypot(hx - gx, hy - gy) < 110:
                continue
            gz = sample_elev(elev_grid, hx, hy)
            w = RNG.uniform(9.5, 17.5) * scale_mult
            d = RNG.uniform(9.5, 17.5) * scale_mult
            h = RNG.uniform(6.5, 12.5) * scale_mult
            h_rot = RNG.uniform(-0.22, 0.22) + rot
            B["house"].add_box((hx, hy, gz + h * 0.5 - 5.0), (w, d, h + 10.0), rot_z=h_rot)
            if RNG.random() < dome_chance:
                B["marble"].add_dome((hx, hy, gz + h - 0.6), min(w, d) * 0.34, z_scale=0.62, segments=8, rings=4)
            elif RNG.random() < 0.25:
                B["roof"].add_box((hx, hy, gz + h + 0.8), (w * 0.96, d * 0.96, 1.5), rot_z=h_rot)
            placed += 1

    # City of David terraced ridge (dense descending to Siloam!)
    scatter_houses(-95, 92, -730, -255, count=145, scale_mult=0.92, dome_chance=0.14)
    # Upper City / Mount Zion (slightly grander stone houses & villas)
    scatter_houses(-440, -145, -620, 140, count=210, scale_mult=1.08, dome_chance=0.28)
    # Suburb north of Antonia
    scatter_houses(-280, -30, 260, 480, count=55, scale_mult=0.95, dome_chance=0.18)

    david_z = sample_elev(elev_grid, -15.0, -480.0)
    david_meta = b2t(-15.0, -480.0, david_z + 10.0)

    # ---- G. Olive Groves: Gethsemane & Mount of Olives ----
    def add_olive_tree(tx, ty, s=1.0):
        tz = sample_elev(elev_grid, tx, ty)
        th = RNG.uniform(4.8, 7.2) * s
        B["trunk"].add_cylinder((tx, ty, tz + th * 0.45 - 1.2), 0.72 * s, th + 2.4, segments=6)
        # Multi-lobe gnarled silver-green canopy
        r = RNG.uniform(4.6, 7.0) * s
        B["leaf"].add_icosphere((tx, ty, tz + th + r * 0.25), r, r * 0.92, r * 0.62, subdivisions=1, rot_z=RNG.uniform(0, 6.28))
        B["leaf"].add_icosphere((tx + r * 0.42, ty - r * 0.2, tz + th + r * 0.15), r * 0.68, r * 0.62, r * 0.48, subdivisions=1)

    # Gethsemane garden grove (East of Kidron, NE of Temple Mount)
    geth_x, geth_y = t2b_xy(395.0, -150.0)
    geth_z = sample_elev(elev_grid, geth_x, geth_y)
    # Low stone garden terrace wall
    B["wall"].add_box((geth_x, geth_y + 42, geth_z + 1.8), (88.0, 2.5, 6.0), rot_z=0.15)
    B["wall"].add_box((geth_x - 42, geth_y, geth_z + 1.8), (2.5, 84.0, 6.0), rot_z=0.15)
    for _ in range(38):
        add_olive_tree(geth_x + RNG.uniform(-55, 55), geth_y + RNG.uniform(-60, 60), s=RNG.uniform(1.05, 1.4))
    geth_meta = b2t(geth_x, geth_y, geth_z + 8.0)

    # Scattered olive trees along Mount of Olives ridge
    for _ in range(155):
        ox = RNG.uniform(350, 1080)
        oy = RNG.uniform(-820, 760)
        if math.hypot(ox - geth_x, oy - geth_y) < 55:
            continue
        add_olive_tree(ox, oy, s=RNG.uniform(0.95, 1.45))

    # A few cypress/olive clusters near Garden Tomb / Golgotha garden
    for _ in range(18):
        tx = gx + RNG.uniform(-95, -25)
        ty = gy + RNG.uniform(22, 95)
        add_olive_tree(tx, ty, s=RNG.uniform(0.95, 1.25))

    kidron_x, kidron_y = t2b_xy(255.0, 120.0)
    kidron_z = sample_elev(elev_grid, kidron_x, kidron_y)
    kidron_meta = b2t(kidron_x, kidron_y, kidron_z + 6.0)

    olives_x, olives_y = t2b_xy(860.0, 0.0)
    olives_z = sample_elev(elev_grid, olives_x, olives_y)
    olives_meta = b2t(olives_x, olives_y, olives_z + 12.0)

    # Build final merged Blender objects
    total_tris = 0
    for key, batcher in B.items():
        obj = batcher.build(smooth=(key in ("leaf", "water")))
        if obj:
            obj.data.calc_loop_triangles()
            total_tris += len(obj.data.loop_triangles)

    landmarks = {
        "temple": temple_meta,
        "golgotha": golgotha_meta,
        "siloam": siloam_meta,
        "gethsemane": geth_meta,
        "kidron": kidron_meta,
        "david": david_meta,
        "antonia": antonia_meta,
        "olives": olives_meta,
    }
    return landmarks, total_tris


# ---------------------------------------------------------------------------
# 6. Lighting, Cycles Preview Renders & Draco GLB Export
# ---------------------------------------------------------------------------
def setup_preview_lighting():
    world = bpy.data.worlds.new("JerusalemSky")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_elevation = math.radians(19.0)  # golden late-afternoon Judean sun!
    sky.sun_rotation = math.radians(108.0)
    sky.air_density = 1.4
    sky.dust_density = 2.0
    bg.inputs["Strength"].default_value = 0.35
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def point_camera(cam_obj, loc, target, lens=28.0):
    cam_obj.location = Vector(loc)
    direction = Vector(target) - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()
    cam_obj.data.lens = lens
    cam_obj.data.clip_start = 2.0
    cam_obj.data.clip_end = 10000.0


def render_previews(elev_grid: np.ndarray):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.render.resolution_x = 640
    scene.render.resolution_y = 360
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    # Try GPU CUDA if available (Colab T4)
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "CUDA"
        prefs.get_devices()
        cuda_found = False
        for d in prefs.devices:
            if d.type == "CUDA":
                d.use = True
                cuda_found = True
        if cuda_found:
            scene.cycles.device = "GPU"
            print("[RENDER] Using Cycles CUDA GPU")
        else:
            scene.cycles.device = "CPU"
            print("[RENDER] Using Cycles CPU")
    except Exception as e:
        scene.cycles.device = "CPU"
        print(f"[RENDER] GPU check fallback to CPU: {e}")

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    tm_z = sample_elev(elev_grid, 0.0, 0.0) + 32.0
    gx, gy = t2b_xy(-545.0, -55.0)
    gz = sample_elev(elev_grid, gx, gy) + 18.0
    sx, sy = t2b_xy(-40.0, 815.0)
    sz = sample_elev(elev_grid, sx, sy) + 6.0

    shots = [
        ("/content/preview_temple.png", (330.0, -140.0, tm_z + 120.0), (0.0, 15.0, tm_z + 10.0), 30.0),
        ("/content/preview_olives.png", (760.0, 20.0, sample_elev(elev_grid, 760.0, 20.0) + 85.0), (-20.0, 0.0, tm_z + 6.0), 28.0),
        ("/content/preview_golgotha.png", (gx - 155.0, gy - 110.0, gz + 38.0), (gx + 15.0, gy, gz + 4.0), 32.0),
        ("/content/preview_siloam.png", (sx + 105.0, sy - 95.0, sz + 52.0), (sx, sy + 20.0, sz + 2.0), 30.0),
    ]
    for path, loc, target, lens in shots:
        point_camera(cam_obj, loc, target, lens=lens)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[RENDER] Saved {path}")

    bpy.data.objects.remove(cam_obj, do_unlink=True)


def export_draco_glb():
    print(f"[EXPORT] Exporting Draco-compressed GLB -> {GLB_PATH}")
    # Ensure only mesh objects are exported
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_image_format="JPEG",
        export_jpeg_quality=85,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    size_mb = os.path.getsize(GLB_PATH) / (1024 * 1024)
    print(f"[EXPORT] Done! Size = {size_mb:.2f} MB")
    return size_mb


def main():
    clear_scene()
    try:
        raw_dem = fetch_terrarium_dem(z=14)
    except Exception as err:
        print(f"[DEM] Fetch failed ({err}), falling back to synthetic DEM")
        raw_dem = synthetic_jerusalem_dem()

    elev_grid = enhance_terrain_for_drama(raw_dem)
    albedo_path, normal_path, rough_path = generate_pbr_maps(elev_grid)

    terrain_mat = make_terrain_mat(albedo_path, normal_path, rough_path)
    terrain_obj = build_terrain_mesh(elev_grid, terrain_mat)
    terrain_obj.data.calc_loop_triangles()
    terrain_tris = len(terrain_obj.data.loop_triangles)

    landmarks, arch_tris = build_jerusalem_landmarks(elev_grid)
    total_tris = terrain_tris + arch_tris
    print(f"[MESH] Terrain tris={terrain_tris:,}, Architecture/Trees tris={arch_tris:,}, Total={total_tris:,}")

    setup_preview_lighting()
    render_previews(elev_grid)

    size_mb = export_draco_glb()

    meta = {
        "sceneId": "jerusalem",
        "originLat": ORIGIN_LAT,
        "originLng": ORIGIN_LNG,
        "baseElevationMeters": BASE_ELEV,
        "extentMeters": EXTENT_M,
        "terrainTriangles": terrain_tris,
        "architectureTriangles": arch_tris,
        "totalTriangles": total_tris,
        "glbSizeMB": round(size_mb, 2),
        "landmarksThreeJS": landmarks,
        "demMinMeters": round(float(elev_grid.min()), 1),
        "demMaxMeters": round(float(elev_grid.max()), 1),
    }
    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    print(f"[META] Wrote {META_PATH}")
    print(json.dumps(meta, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
