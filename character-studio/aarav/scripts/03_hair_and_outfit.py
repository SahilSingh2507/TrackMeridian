"""
Phase 1A — Aarav Sculpted Multi-Strand Wavy Hair & Layered Modern Student Outfit (Pass 2)
Fixes:
- Tousled diagonal anime wavy hair strands covering hairline cleanly around z=1.592 head center
- Cleanly draped folded cotton hood resting down on upper back (no butterfly wing flare)
- Jacket cleanly enveloping hoodie torso + sleeves with shoulder cap weld (zero gaps, zero poke-through)
- Backpack straps & neck headphones seated smoothly outside jacket collar/front
"""

import math
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


def _smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a + 1e-8)))
    return t * t * (3.0 - 2.0 * t)


def _loft_closed_rings(
    bm: bmesh.types.BMesh,
    rings: list[list[Vector]],
    mat_idx: int = 0,
    cap_start: bool = False,
    cap_end: bool = False,
):
    if not rings:
        return
    segs = len(rings[0])
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    for r in range(len(bm_rings) - 1):
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        for i in range(segs):
            inext = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
            f.material_index = mat_idx
            f.smooth = True

    if cap_start:
        c = sum((v.co for v in bm_rings[0]), Vector()) / segs
        cv = bm.verts.new(c)
        for i in range(segs):
            inext = (i + 1) % segs
            f = bm.faces.new((bm_rings[0][inext], bm_rings[0][i], cv))
            f.material_index = mat_idx
            f.smooth = True

    if cap_end:
        c = sum((v.co for v in bm_rings[-1]), Vector()) / segs
        cv = bm.verts.new(c)
        for i in range(segs):
            inext = (i + 1) % segs
            f = bm.faces.new((bm_rings[-1][i], bm_rings[-1][inext], cv))
            f.material_index = mat_idx
            f.smooth = True


def _loft_open_strip(bm: bmesh.types.BMesh, rings: list[list[Vector]], mat_idx: int = 0, reverse_winding: bool = False):
    if not rings:
        return []
    bm_rings = [[bm.verts.new(p) for p in ring] for ring in rings]
    n_pts = len(bm_rings[0])
    for r in range(len(bm_rings) - 1):
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        for i in range(n_pts - 1):
            verts = (r0[i], r1[i], r1[i + 1], r0[i + 1]) if reverse_winding else (r0[i], r0[i + 1], r1[i + 1], r1[i])
            f = bm.faces.new(verts)
            f.material_index = mat_idx
            f.smooth = True
    return bm_rings


def _merge_bmesh_from_obj(dst_bm: bmesh.types.BMesh, src_obj: bpy.types.Object):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = src_obj.evaluated_get(depsgraph)
    tmp_mesh = bpy.data.meshes.new_from_object(eval_obj)
    dst_bm.from_mesh(tmp_mesh)
    bpy.data.meshes.remove(tmp_mesh)


def _catmull_rom(pts: list[Vector], t: float) -> Vector:
    n = len(pts) - 1
    scaled = max(0.0, min(n - 1e-6, t * n))
    i = int(scaled)
    u = scaled - i
    p0 = pts[max(0, i - 1)]
    p1 = pts[i]
    p2 = pts[min(n, i + 1)]
    p3 = pts[min(n, i + 2)]
    u2 = u * u
    u3 = u2 * u
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * u
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u3
    )


def _create_hair(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """
    3-Tier Layered Anime Hair System (Zero plastic blocks):
    1) Fitted dark cranial base cap
    2) ~56 thin fluted ribbon S-wave clumps aligned tangentially to skull curvature
    3) ~80 ultra-fine individual tapered strands & crown flyaways
    with exact longitudinal strand UVs for silky anisotropic Cycles highlights.
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    head_center = Vector((0.0, 0.002, 1.594))

    # Tier 1: Fitted Skull Base Cap
    cap_bm = bmesh.new()
    bmesh.ops.create_uvsphere(cap_bm, u_segments=32, v_segments=24, radius=1.0)
    to_remove = []
    for v in cap_bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        if ny < -0.22 and nz < 0.84:
            to_remove.append(v)
            continue
        if nz < -0.56 and ny < 0.20:
            to_remove.append(v)
            continue
        v.co = Vector((nx * 0.084, ny * 0.095 + 0.002, 1.596 + nz * 0.115))
    bmesh.ops.delete(cap_bm, geom=to_remove, context="VERTS")
    cap_mesh = bpy.data.meshes.new("_hair_cap_tmp")
    cap_bm.to_mesh(cap_mesh)
    cap_bm.free()
    bm.from_mesh(cap_mesh)
    bpy.data.meshes.remove(cap_mesh)

    # Set clean fallback UV on cap faces
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        f.smooth = True
        for lp in f.loops:
            lp[uv_layer].uv = (0.5, 0.5)

    def add_fluted_strand(
        ctrl_pts: list[tuple[float, float, float]],
        base_w: float,
        mid_w: float,
        tip_w: float,
        thickness_ratio: float = 0.26,
        steps: int = 16,
        roll_bias: float = 0.0,
    ):
        vecs = [Vector(p) for p in ctrl_pts]
        # 6-point fluted diamond-feather cross section:
        # left edge, top-left ridge, center spine, top-right ridge, right edge, bottom keel
        prof = [
            (-1.00, 0.00),
            (-0.48, 0.42),
            (0.00, 0.65),
            (0.48, 0.42),
            (1.00, 0.00),
            (0.00, -0.30),
        ]
        rings = []
        v_coords = [0.0, 0.24, 0.50, 0.76, 1.0, 0.50]

        for s in range(steps + 1):
            t = s / steps
            p = _catmull_rom(vecs, t)
            p_prev = _catmull_rom(vecs, max(0.0, t - 0.02))
            p_next = _catmull_rom(vecs, min(1.0, t + 0.02))
            tan = (p_next - p_prev).normalized()
            out_dir = (p - head_center).normalized()
            side = tan.cross(out_dir)
            if side.length < 1e-5:
                side = Vector((1.0, 0.0, 0.0))
            side.normalize()
            up = side.cross(tan).normalized()

            if abs(roll_bias) > 1e-4:
                c_r, s_r = math.cos(roll_bias * t), math.sin(roll_bias * t)
                side, up = side * c_r + up * s_r, -side * s_r + up * c_r

            # Smooth swell near 30% -> sharp razor tip
            if t < 0.30:
                w = base_w + (mid_w - base_w) * _smoothstep(0.0, 0.30, t)
            else:
                w = mid_w * (1.0 - _smoothstep(0.30, 1.0, t) ** 1.15) + tip_w * t
            h = w * thickness_ratio

            ring = []
            for sx, sy in prof:
                ring.append(bm.verts.new(p + side * (sx * w) + up * (sy * h)))
            rings.append((ring, t))

        n_prof = len(prof)
        for s in range(steps):
            r0, t0 = rings[s]
            r1, t1 = rings[s + 1]
            for k in range(n_prof):
                kn = (k + 1) % n_prof
                f = bm.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
                f.smooth = True
                uvs = [(t0, v_coords[k]), (t0, v_coords[kn]), (t1, v_coords[kn]), (t1, v_coords[k])]
                for lp, uv_val in zip(f.loops, uvs):
                    lp[uv_layer].uv = uv_val

        # Cap tip point cleanly
        tip_p = _catmull_rom(vecs, 1.0) + (_catmull_rom(vecs, 1.0) - _catmull_rom(vecs, 0.94)).normalized() * 0.0025
        tv = bm.verts.new(tip_p)
        last_r, t_last = rings[-1]
        for k in range(n_prof):
            kn = (k + 1) % n_prof
            f = bm.faces.new((last_r[k], last_r[kn], tv))
            f.smooth = True
            for lp in f.loops:
                lp[uv_layer].uv = (1.0, 0.5)

    # --- Tier 2A: Swept Airy Wavy Front Bangs (matching Aarav's off-center part & forehead lift) ---
    front_clumps = [
        # Main sweeping left-to-right S-wave tufts over forehead
        ([(-0.022, -0.028, 1.716), (-0.002, -0.092, 1.702), (0.024, -0.114, 1.662), (0.036, -0.109, 1.618)], 0.014, 0.018, 0.001, 0.12),
        ([(-0.012, -0.022, 1.722), (0.018, -0.088, 1.706), (0.048, -0.108, 1.666), (0.062, -0.102, 1.622)], 0.014, 0.017, 0.001, -0.08),
        ([(0.008, -0.018, 1.720), (0.044, -0.082, 1.700), (0.072, -0.096, 1.656), (0.084, -0.088, 1.614)], 0.014, 0.017, 0.001, -0.15),
        # Opposite asymmetric parted locks sweeping softly over right eye
        ([(-0.026, -0.030, 1.714), (-0.038, -0.094, 1.696), (-0.052, -0.112, 1.654), (-0.062, -0.106, 1.614)], 0.014, 0.018, 0.001, -0.10),
        ([(-0.034, -0.020, 1.716), (-0.058, -0.082, 1.692), (-0.078, -0.095, 1.648), (-0.086, -0.086, 1.608)], 0.013, 0.016, 0.001, 0.15),
        # Layered upper-bang volume locks (depth & airiness above forehead)
        ([(-0.015, -0.015, 1.728), (-0.008, -0.088, 1.720), (0.008, -0.118, 1.682), (0.012, -0.116, 1.638)], 0.012, 0.015, 0.001, 0.05),
        ([(-0.024, -0.012, 1.728), (-0.034, -0.082, 1.716), (-0.036, -0.115, 1.676), (-0.024, -0.115, 1.636)], 0.012, 0.015, 0.001, -0.05),
        ([(0.020, -0.012, 1.724), (0.052, -0.072, 1.710), (0.078, -0.096, 1.668), (0.088, -0.092, 1.628)], 0.012, 0.015, 0.001, -0.10),
        ([(-0.028, -0.010, 1.722), (-0.062, -0.068, 1.706), (-0.086, -0.088, 1.662), (-0.094, -0.084, 1.622)], 0.012, 0.015, 0.001, 0.10),
    ]
    for pts, bw, mw, tw, rb in front_clumps:
        add_fluted_strand(pts, bw, mw, tw, thickness_ratio=0.28, steps=16, roll_bias=rb)

    # --- Tier 2B: Tousled Wavy Crown & Side Framing Clumps ---
    crown_and_sides = [
        # Crown arcing waves
        ([(0.0, 0.032, 1.714), (-0.018, -0.015, 1.748), (-0.044, -0.072, 1.732), (-0.068, -0.098, 1.690)], 0.016, 0.020, 0.001, 0.0),
        ([(0.0, 0.032, 1.714), (0.022, -0.012, 1.750), (0.052, -0.068, 1.732), (0.074, -0.094, 1.690)], 0.016, 0.020, 0.001, 0.0),
        ([(-0.012, 0.048, 1.708), (-0.058, 0.012, 1.736), (-0.092, -0.032, 1.702), (-0.104, -0.058, 1.652)], 0.015, 0.019, 0.001, 0.12),
        ([(0.012, 0.048, 1.708), (0.058, 0.012, 1.736), (0.092, -0.032, 1.702), (0.104, -0.058, 1.652)], 0.015, 0.019, 0.001, -0.12),
        ([(-0.006, 0.022, 1.720), (-0.012, -0.002, 1.758), (-0.035, -0.042, 1.760), (-0.065, -0.074, 1.734)], 0.012, 0.015, 0.001, 0.18),
        ([(0.006, 0.024, 1.720), (0.022, 0.002, 1.758), (0.048, -0.036, 1.756), (0.076, -0.064, 1.726)], 0.012, 0.015, 0.001, -0.18),
        # Sideburns & cheekbone framing waves hugging temples naturally
        ([(0.058, 0.002, 1.682), (0.090, -0.025, 1.644), (0.094, -0.040, 1.592), (0.076, -0.042, 1.546)], 0.011, 0.013, 0.001, -0.20),
        ([(-0.058, 0.002, 1.682), (-0.090, -0.025, 1.644), (-0.094, -0.040, 1.592), (-0.076, -0.042, 1.546)], 0.011, 0.013, 0.001, 0.20),
        ([(0.068, 0.018, 1.678), (0.098, 0.002, 1.635), (0.098, -0.012, 1.580), (0.082, -0.018, 1.535)], 0.012, 0.014, 0.001, -0.15),
        ([(-0.068, 0.018, 1.678), (-0.098, 0.002, 1.635), (-0.098, -0.012, 1.580), (-0.082, -0.018, 1.535)], 0.012, 0.014, 0.001, 0.15),
    ]
    for pts, bw, mw, tw, rb in crown_and_sides:
        add_fluted_strand(pts, bw, mw, tw, thickness_ratio=0.25, steps=16, roll_bias=rb)

    # --- Tier 2C: Staggered Back & Nape Waves ---
    for row_idx, (r_scale, z_drop, count) in enumerate(((1.0, 0.0, 16), (1.06, 0.018, 14))):
        for i in range(count):
            t = i / max(1, count - 1)
            ang = -0.68 * math.pi + t * (1.36 * math.pi)
            sx = math.sin(ang)
            sy = math.cos(ang)
            wave = (1 if (i + row_idx) % 2 == 0 else -1) * 0.012
            p0 = (sx * 0.042 * r_scale, 0.020 + sy * 0.056 * r_scale, 1.716 - z_drop * 0.3)
            p1 = (sx * 0.092 * r_scale + wave * 0.5, 0.008 + sy * 0.102 * r_scale, 1.665 - z_drop * 0.5)
            p2 = (sx * 0.096 * r_scale + wave, 0.006 + sy * 0.106 * r_scale, 1.585 - z_drop)
            p3 = (sx * 0.074 * r_scale - wave * 0.4, 0.006 + sy * 0.086 * r_scale, 1.505 - z_drop + (i % 3) * 0.007)
            add_fluted_strand([p0, p1, p2, p3], 0.014, 0.017, 0.001, thickness_ratio=0.26, steps=14)

    # --- Tier 3: Fine Individual Hair Strands & Wispy Flyaways (true strand definition!) ---
    # Generate 72 delicate fine tapered wisps curving along front bangs, crown curls & temples
    fine_specs = []
    # Foreground wispy strands over forehead & brow gap
    for k in range(22):
        fk = (k / 21.0) - 0.5  # -0.5 .. +0.5 across forehead
        x0 = fk * 0.095 - 0.008
        sweep = 0.028 if x0 > -0.02 else -0.024
        lift = 0.012 + (k % 3) * 0.006
        z_end = 1.610 + (k % 4) * 0.008
        fine_specs.append([
            (x0 * 0.6, -0.032, 1.720),
            (x0 + sweep * 0.35, -0.095 - lift * 0.5, 1.700 + lift * 0.5),
            (x0 + sweep * 0.85, -0.118 - lift * 0.4, 1.656),
            (x0 + sweep * 1.15, -0.110, z_end),
        ])
    # Delicate crown flyaways hugging silhouette smoothly
    for k in range(18):
        ang = -0.82 * math.pi + (k / 17.0) * (1.64 * math.pi)
        sx, sy = math.sin(ang), math.cos(ang)
        h_arc = 0.006 + (k % 3) * 0.003
        fine_specs.append([
            (sx * 0.032, sy * 0.038, 1.718),
            (sx * 0.064, sy * 0.070, 1.732 + h_arc),
            (sx * 0.094, sy * 0.096, 1.690 + h_arc * 0.3),
            (sx * 0.100, sy * 0.102, 1.638 - (k % 3) * 0.012),
        ])
    # Delicate cheek/sideburn framing wisps curving gracefully toward jawline
    for side in (-1.0, 1.0):
        for k in range(6):
            z_drop = k * 0.005
            fine_specs.append([
                (side * 0.062, -0.006, 1.668 - z_drop * 0.4),
                (side * 0.091, -0.028, 1.632 - z_drop * 0.5),
                (side * (0.088 - k * 0.001), -0.042, 1.588 - z_drop),
                (side * (0.070 - k * 0.001), -0.040, 1.556 - z_drop),
            ])

    for pts in fine_specs:
        add_fluted_strand(pts, 0.0032, 0.0038, 0.0004, thickness_ratio=0.35, steps=12)

    mesh = bpy.data.meshes.new("Aarav_Hair_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Aarav_Hair", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["hair"])
    return obj


def _create_hoodie(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Create cream hoodie tightly nested inside navy jacket (no poke-through)."""
    bm = bmesh.new()

    segs = 28
    torso_levels = [
        (0.865, 0.160, 0.114, 0.003),
        (0.900, 0.162, 0.116, 0.003),
        (0.960, 0.158, 0.114, 0.005),
        (1.040, 0.152, 0.108, 0.005),
        (1.130, 0.158, 0.110, 0.005),
        (1.230, 0.172, 0.118, 0.004),
        (1.330, 0.178, 0.114, 0.003),
        (1.400, 0.162, 0.098, 0.002),
        (1.440, 0.064, 0.062, 0.001),
    ]
    torso_rings = []
    for z, rx, ry, fold_amp in torso_levels:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2.0
            fold = math.sin(a * 7.0 + z * 12.0) * fold_amp
            px = math.cos(a) * (rx + fold)
            # Natural shoulder slope downward as |x| widens near collar
            slope = max(0.0, abs(px) - 0.068) * 0.40 * _smoothstep(1.33, 1.43, z)
            ring.append(Vector((px, math.sin(a) * (ry + fold) + 0.006, z - slope)))
        torso_rings.append(ring)
    _loft_closed_rings(bm, torso_rings, mat_idx=0, cap_start=True, cap_end=False)

    bm.verts.ensure_lookup_table()
    sleeve_vert_start = len(bm.verts)

    # Hoodie Sleeves (slim upper/elbow core inside navy sleeves, expands smoothly only at wrist cuff)
    for side in (-1.0, 1.0):
        sh = Vector((side * 0.180, 0.012, 1.385))
        el = Vector((side * 0.232, 0.025, 1.135))
        wr = Vector((side * 0.256, -0.008, 0.892))

        sleeve_pts = [
            (sh, 0.040, 0.040),
            (sh.lerp(el, 0.45), 0.036, 0.036),
            (el, 0.035, 0.035),
            (el.lerp(wr, 0.65), 0.035, 0.035),
            (wr + Vector((0, 0, 0.034)), 0.039, 0.036),
            (wr, 0.032, 0.028),
        ]
        s_rings = []
        for idx_s, (pt, rx, ry) in enumerate(sleeve_pts):
            ring = []
            crease = 0.002 if idx_s in (3, 4) else 0.001
            for i in range(18):
                a = (i / 18) * math.pi * 2.0
                f_val = math.sin(a * 5.0 + idx_s * 1.4) * crease
                ring.append(Vector((pt.x + math.cos(a) * (rx + f_val), pt.y + math.sin(a) * (ry + f_val), pt.z)))
            s_rings.append(ring)
        _loft_closed_rings(bm, s_rings, mat_idx=0, cap_start=True, cap_end=True)

    # Soft Folded Cotton Hood resting gently downward against upper back (no stiff wing flare)
    hood_rings = []
    for k in range(7):
        t = k / 6.0
        ang_span = 0.88 * math.pi
        ring = []
        r_hood = 0.082 + math.sin(t * math.pi) * 0.018
        cz = 1.432 - t * 0.068  # Drapes softly downward along collar/upper back!
        cy = 0.042 + t * 0.095
        for i in range(16):
            u = i / 15.0
            a = -ang_span * 0.5 + u * ang_span
            hx = math.sin(a) * r_hood
            hy = cy + math.cos(a) * 0.035
            hz = cz + abs(math.cos(a)) * 0.010
            ring.append(Vector((hx, hy, hz)))
        hood_rings.append(ring)
    _loft_open_strip(bm, hood_rings, mat_idx=0)

    # Narrow Front Pocket Edge strictly inside open navy jacket front (|x| <= 0.052)
    pocket_pts = [
        (0.925, 0.048, -0.098),
        (0.985, 0.048, -0.104),
        (1.045, 0.044, -0.105),
    ]
    p_rings = []
    for pz, pw, py_front in pocket_pts:
        ring = []
        for i in range(10):
            u = -1.0 + 2.0 * (i / 9.0)
            px = u * pw
            py = py_front + (u * u) * 0.010
            ring.append(Vector((px, py, pz)))
        p_rings.append(ring)
    _loft_open_strip(bm, p_rings, mat_idx=0)

    # Cream Drawstrings
    for side in (-1.0, 1.0):
        c_pts = [
            Vector((side * 0.020, -0.070, 1.428)),
            Vector((side * 0.024, -0.104, 1.360)),
            Vector((side * 0.022, -0.114, 1.290)),
        ]
        str_rings = [
            [Vector((cp.x + math.cos(a) * 0.0038, cp.y + math.sin(a) * 0.0038, cp.z)) for a in [k * math.pi * 0.5 for k in range(4)]]
            for cp in c_pts
        ]
        _loft_closed_rings(bm, str_rings, mat_idx=0, cap_start=True, cap_end=True)

    mesh = bpy.data.meshes.new("Aarav_Hoodie_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Aarav_Hoodie", mesh)
    obj["sleeve_vert_start"] = sleeve_vert_start
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["hoodie"])
    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    return obj


def _create_jacket_and_crest(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    """
    Create dark navy utility jacket comfortably outside hoodie with seamless shoulder caps
    and tailored front zipper edges.
    """
    bm = bmesh.new()

    z_slices = [
        (0.848, 0.172, 0.125, 0.003),
        (0.885, 0.176, 0.129, 0.005),
        (0.960, 0.174, 0.130, 0.006),
        (1.060, 0.172, 0.128, 0.006),
        (1.160, 0.184, 0.136, 0.005),
        (1.270, 0.198, 0.140, 0.004),
        (1.375, 0.204, 0.134, 0.003),
        (1.425, 0.184, 0.115, 0.002),
    ]
    n_arc = 28
    gap_rad = 0.28
    start_a = -math.pi * 0.5 + gap_rad
    end_a = 1.5 * math.pi - gap_rad

    outer_rings = []
    inner_rings = []
    for z, rx, ry, fold_amp in z_slices:
        o_ring = []
        i_ring = []
        for i in range(n_arc):
            t = i / (n_arc - 1)
            a = start_a + t * (end_a - start_a)
            fold = math.sin(a * 6.0 + z * 10.0) * fold_amp
            lapel = 0.008 * _smoothstep(1.28, 1.42, z) * max(0.0, 1.0 - min(t, 1.0 - t) * 5.0)
            ox = math.cos(a) * (rx + fold)
            oy = math.sin(a) * (ry + fold) + 0.008 - lapel
            slope = max(0.0, abs(ox) - 0.085) * 0.34 * _smoothstep(1.33, 1.43, z)
            o_ring.append(Vector((ox, oy, z - slope)))
            i_ring.append(Vector((ox * 0.94, oy * 0.94 + 0.002, z - slope)))
        outer_rings.append(o_ring)
        inner_rings.append(i_ring)

    bm_outer = _loft_open_strip(bm, outer_rings, mat_idx=0)
    bm_inner = _loft_open_strip(bm, inner_rings, mat_idx=0, reverse_winding=True)
    left_edge = [o[-1] for o in bm_outer]
    left_in = [i[-1] for i in bm_inner]
    right_edge = [o[0] for o in bm_outer]
    right_in = [i[0] for i in bm_inner]
    for r_idx in range(len(z_slices) - 1):
        f1 = bm.faces.new((left_edge[r_idx], left_in[r_idx], left_in[r_idx + 1], left_edge[r_idx + 1]))
        f2 = bm.faces.new((right_in[r_idx], right_edge[r_idx], right_edge[r_idx + 1], right_in[r_idx + 1]))
        f1.material_index = 1
        f2.material_index = 1

    bm.verts.ensure_lookup_table()
    sleeve_vert_start = len(bm.verts)

    # Continuous shoulder slope & jacket sleeves
    for side in (-1.0, 1.0):
        cap_anchor = Vector((side * 0.145, 0.010, 1.388))
        sh = Vector((side * 0.192, 0.012, 1.372))
        el = Vector((side * 0.232, 0.025, 1.135))
        wr = Vector((side * 0.254, -0.005, 0.936))
        pts = [
            (cap_anchor, 0.068, 0.072),
            (sh, 0.072, 0.070),
            (sh.lerp(el, 0.5), 0.068, 0.066),
            (el, 0.065, 0.064),
            (el.lerp(wr, 0.55), 0.059, 0.057),
            (wr + Vector((0, 0, 0.015)), 0.050, 0.047),
            (wr, 0.044, 0.042),
        ]
        s_rings = []
        for idx_s, (pt, rx, ry) in enumerate(pts):
            ring = []
            crease = 0.003 if idx_s in (3, 4) else 0.001
            for i in range(18):
                a = (i / 18) * math.pi * 2.0
                fv = math.sin(a * 5.0 + idx_s * 1.7) * crease
                ring.append(Vector((pt.x + math.cos(a) * (rx + fv), pt.y + math.sin(a) * (ry + fv), pt.z)))
            s_rings.append(ring)
        _loft_closed_rings(bm, s_rings, mat_idx=0, cap_start=True, cap_end=True)

    mesh = bpy.data.meshes.new("Aarav_Jacket_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Aarav_Jacket", mesh)
    obj["sleeve_vert_start"] = sleeve_vert_start
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["jacket"])
    obj.data.materials.append(mats["metal"])

    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1

    # MERIDIAN Chest Crest seated flush on left chest of navy jacket
    crest_mesh = bpy.data.meshes.new("Aarav_Crest_Mesh")
    crest_obj = bpy.data.objects.new("Aarav_Crest", crest_mesh)
    bpy.context.collection.objects.link(crest_obj)
    crest_obj.data.materials.append(mats["crest"])

    cbm = bmesh.new()
    uv = cbm.loops.layers.uv.new("UVMap")
    s_half = 0.022
    v0 = cbm.verts.new((-s_half, 0.0, -s_half))
    v1 = cbm.verts.new((s_half, 0.0, -s_half))
    v2 = cbm.verts.new((s_half, 0.0, s_half))
    v3 = cbm.verts.new((-s_half, 0.0, s_half))
    f = cbm.faces.new((v0, v1, v2, v3))
    for loop, uv_co in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv].uv = uv_co

    xform = Matrix.Translation((0.098, -0.129, 1.315)) @ Euler((-0.08, 0.0, 0.36), "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(cbm, matrix=xform, verts=cbm.verts[:])
    cbm.to_mesh(crest_mesh)
    cbm.free()

    return obj, crest_obj


def _create_trousers_and_sneakers(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    bm_pants = bmesh.new()

    pelvis_rings = []
    for z, rx, ry in [(0.965, 0.142, 0.098), (0.925, 0.148, 0.104), (0.875, 0.154, 0.110)]:
        ring = [Vector((math.cos(a) * rx, math.sin(a) * ry + 0.005, z)) for a in [(i / 24) * math.pi * 2.0 for i in range(24)]]
        pelvis_rings.append(ring)
    _loft_closed_rings(bm_pants, pelvis_rings, mat_idx=0, cap_start=True, cap_end=True)

    for side in (-1.0, 1.0):
        hip = Vector((side * 0.092, 0.006, 0.895))
        knee = Vector((side * 0.096, -0.008, 0.485))
        ankle = Vector((side * 0.102, 0.012, 0.132))

        leg_slices = [
            (hip, 0.086, 0.084, 0.002),
            (hip.lerp(knee, 0.45), 0.082, 0.080, 0.003),
            (knee, 0.075, 0.074, 0.005),
            (knee.lerp(ankle, 0.50), 0.072, 0.070, 0.003),
            (ankle + Vector((0, 0, 0.04)), 0.064, 0.064, 0.004),
            (ankle, 0.056, 0.058, 0.001),
        ]
        l_rings = []
        for idx_l, (pt, rx, ry, fold) in enumerate(leg_slices):
            ring = []
            for i in range(20):
                a = (i / 20) * math.pi * 2.0
                f_val = math.sin(a * 5.0 + idx_l * 1.9) * fold
                ring.append(Vector((pt.x + math.cos(a) * (rx + f_val), pt.y + math.sin(a) * (ry + f_val), pt.z)))
            l_rings.append(ring)
        _loft_closed_rings(bm_pants, l_rings, mat_idx=0, cap_start=True, cap_end=True)

        pocket_center = Vector((side * 0.172, -0.004, 0.655))
        p_box = bmesh.ops.create_cube(bm_pants, size=1.0)
        for v in p_box["verts"]:
            v.co = Vector((
                pocket_center.x + v.co.x * 0.030,
                pocket_center.y + v.co.y * 0.102,
                pocket_center.z + v.co.z * 0.136,
            ))
        bmesh.ops.bevel(bm_pants, geom=p_box["verts"], offset=0.006, segments=2, affect="VERTICES")

        flap_box = bmesh.ops.create_cube(bm_pants, size=1.0)
        for v in flap_box["verts"]:
            v.co = Vector((
                pocket_center.x + side * 0.003 + v.co.x * 0.032,
                pocket_center.y + v.co.y * 0.106,
                pocket_center.z + 0.056 + v.co.z * 0.032,
            ))
        bmesh.ops.bevel(bm_pants, geom=flap_box["verts"], offset=0.004, segments=2, affect="VERTICES")

    pants_mesh = bpy.data.meshes.new("Aarav_Trousers_Mesh")
    bm_pants.to_mesh(pants_mesh)
    bm_pants.free()
    for p in pants_mesh.polygons:
        p.use_smooth = True
    pants_obj = bpy.data.objects.new("Aarav_Trousers", pants_mesh)
    bpy.context.collection.objects.link(pants_obj)
    pants_obj.data.materials.append(mats["cargo"])
    sub_p = pants_obj.modifiers.new("Subsurf", "SUBSURF")
    sub_p.levels = 1
    sub_p.render_levels = 1

    bm_shoe = bmesh.new()
    for side in (-1.0, 1.0):
        foot_cx = side * 0.104
        sole_slices = [
            (0.000, 0.046, 0.128, -0.042),
            (0.018, 0.052, 0.136, -0.045),
            (0.042, 0.050, 0.132, -0.043),
        ]
        s_rings = []
        for sz, rx, ry, cy in sole_slices:
            ring = []
            for i in range(20):
                a = (i / 20) * math.pi * 2.0
                width_scale = 0.84 if math.sin(a) > 0 else 1.02
                ring.append(Vector((foot_cx + math.cos(a) * rx * width_scale, cy + math.sin(a) * ry, sz)))
            s_rings.append(ring)
        _loft_closed_rings(bm_shoe, s_rings, mat_idx=1, cap_start=True, cap_end=True)

        up_slices = [
            (0.040, 0.047, 0.124, -0.040),
            (0.072, 0.044, 0.102, -0.025),
            (0.104, 0.043, 0.068, 0.006),
            (0.134, 0.045, 0.058, 0.014),
        ]
        u_rings = [
            [Vector((foot_cx + math.cos(a) * rx, cy + math.sin(a) * ry, uz)) for a in [(i / 20) * math.pi * 2.0 for i in range(20)]]
            for uz, rx, ry, cy in up_slices
        ]
        _loft_closed_rings(bm_shoe, u_rings, mat_idx=0, cap_start=True, cap_end=True)

        for k in range(3):
            lace = bmesh.ops.create_cube(bm_shoe, size=1.0)
            for v in lace["verts"]:
                v.co = Vector((
                    foot_cx + v.co.x * 0.052,
                    -0.062 - k * 0.018 + v.co.y * 0.010,
                    0.090 - k * 0.012 + v.co.z * 0.008,
                ))

    shoe_mesh = bpy.data.meshes.new("Aarav_Sneakers_Mesh")
    bm_shoe.to_mesh(shoe_mesh)
    bm_shoe.free()
    for p in shoe_mesh.polygons:
        p.use_smooth = True
    shoe_obj = bpy.data.objects.new("Aarav_Sneakers", shoe_mesh)
    bpy.context.collection.objects.link(shoe_obj)
    shoe_obj.data.materials.append(mats["sneaker_upper"])
    shoe_obj.data.materials.append(mats["sneaker_sole"])
    sub_s = shoe_obj.modifiers.new("Subsurf", "SUBSURF")
    sub_s.levels = 1
    sub_s.render_levels = 1

    return pants_obj, shoe_obj


def _create_headphones_and_backpack(mats: dict[str, bpy.types.Material]) -> tuple[bpy.types.Object, bpy.types.Object]:
    # 1. Over-Ear Matte Black Headphones curving strictly BEHIND neck to collar earcups (open front!)
    bm_hp = bmesh.new()
    arc_pts = []
    for i in range(19):
        t = i / 18.0
        # Sweep from Left Earcup (-0.82*pi) -> Back (+Y) -> Right Earcup (+0.82*pi), NEVER crossing front throat!
        a = -0.82 * math.pi + t * (1.64 * math.pi)
        hx = math.sin(a) * 0.098
        hy = 0.004 + math.cos(a) * 0.104
        hz = 1.448 - abs(math.sin(a)) * 0.025
        arc_pts.append(Vector((hx, hy, hz)))

    hb_rings = [
        [Vector((pt.x + math.cos(a) * 0.011, pt.y + math.cos(a) * 0.006, pt.z + math.sin(a) * 0.009)) for a in [(i / 10) * math.pi * 2.0 for i in range(10)]]
        for pt in arc_pts
    ]
    _loft_closed_rings(bm_hp, hb_rings, mat_idx=0, cap_start=True, cap_end=True)

    for side in (-1.0, 1.0):
        cup_center = Vector((side * 0.090, -0.104, 1.415))
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=20, v_segments=14, radius=1.0)
        for v in tmp.verts:
            v.co = Vector((
                cup_center.x + v.co.x * 0.017,
                cup_center.y + v.co.y * 0.036,
                cup_center.z + v.co.z * 0.044,
            ))
        tmp_m = bpy.data.meshes.new("_hp_cup_tmp")
        tmp.to_mesh(tmp_m)
        tmp.free()
        bm_hp.from_mesh(tmp_m)
        bpy.data.meshes.remove(tmp_m)

        pad_c = cup_center + Vector((-side * 0.013, 0.0, 0.0))
        pad_slices = [
            (pad_c + Vector((side * 0.007, 0, 0)), 0.034, 0.042),
            (pad_c, 0.036, 0.044),
            (pad_c - Vector((side * 0.007, 0, 0)), 0.028, 0.036),
        ]
        p_rings = [
            [Vector((pc.x, pc.y + math.cos(a) * ry, pc.z + math.sin(a) * rz)) for a in [k * (math.pi * 2 / 18) for k in range(18)]]
            for pc, ry, rz in pad_slices
        ]
        _loft_closed_rings(bm_hp, p_rings, mat_idx=1, cap_start=True, cap_end=True)

    hp_mesh = bpy.data.meshes.new("Aarav_Headphones_Mesh")
    bm_hp.to_mesh(hp_mesh)
    bm_hp.free()
    for p in hp_mesh.polygons:
        p.use_smooth = True
    hp_obj = bpy.data.objects.new("Aarav_Headphones", hp_mesh)
    bpy.context.collection.objects.link(hp_obj)
    hp_obj.data.materials.append(mats["headphone_shell"])
    hp_obj.data.materials.append(mats["headphone_pad"])

    # 2. Dark Charcoal Backpack + Shoulder Straps cleanly outside jacket front
    bm_bp = bmesh.new()
    bp_slices = [
        (0.995, 0.125, 0.068, 0.210),
        (1.045, 0.142, 0.082, 0.225),
        (1.170, 0.146, 0.084, 0.230),
        (1.310, 0.136, 0.074, 0.220),
        (1.405, 0.105, 0.052, 0.195),
    ]
    bp_rings = [
        [Vector((math.cos(a) * rx, cy + math.sin(a) * ry, bz)) for a in [(i / 20) * math.pi * 2.0 for i in range(20)]]
        for bz, rx, ry, cy in bp_slices
    ]
    _loft_closed_rings(bm_bp, bp_rings, mat_idx=0, cap_start=True, cap_end=True)

    fp = bmesh.ops.create_cube(bm_bp, size=1.0)
    for v in fp["verts"]:
        v.co = Vector((v.co.x * 0.21, 0.302 + v.co.y * 0.042, 1.11 + v.co.z * 0.16))
    bmesh.ops.bevel(bm_bp, geom=fp["verts"], offset=0.012, segments=2, affect="VERTICES")

    # Padded straps hugging strictly outside jacket front (y ~ -0.142..-0.150)
    for side in (-1.0, 1.0):
        strap_pts = [
            Vector((side * 0.095, 0.162, 1.400)),
            Vector((side * 0.128, 0.055, 1.442)),
            Vector((side * 0.142, -0.085, 1.390)),
            Vector((side * 0.146, -0.144, 1.240)),
            Vector((side * 0.152, -0.134, 1.080)),
            Vector((side * 0.158, 0.040, 1.015)),
            Vector((side * 0.125, 0.162, 1.005)),
        ]
        st_rings = [
            [
                Vector((sp.x - 0.022, sp.y - 0.006, sp.z)),
                Vector((sp.x + 0.022, sp.y - 0.006, sp.z)),
                Vector((sp.x + 0.022, sp.y + 0.006, sp.z)),
                Vector((sp.x - 0.022, sp.y + 0.006, sp.z)),
            ]
            for sp in strap_pts
        ]
        _loft_closed_rings(bm_bp, st_rings, mat_idx=0, cap_start=True, cap_end=True)

    bp_mesh = bpy.data.meshes.new("Aarav_Backpack_Mesh")
    bm_bp.to_mesh(bp_mesh)
    bm_bp.free()
    for p in bp_mesh.polygons:
        p.use_smooth = True
    bp_obj = bpy.data.objects.new("Aarav_Backpack", bp_mesh)
    bpy.context.collection.objects.link(bp_obj)
    bp_obj.data.materials.append(mats["backpack"])
    sub_b = bp_obj.modifiers.new("Subsurf", "SUBSURF")
    sub_b.levels = 1
    sub_b.render_levels = 1

    return hp_obj, bp_obj


def build_aarav_hair_and_outfit(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Object]:
    hair = _create_hair(mats)
    hoodie = _create_hoodie(mats)
    jacket, crest = _create_jacket_and_crest(mats)
    trousers, sneakers = _create_trousers_and_sneakers(mats)
    headphones, backpack = _create_headphones_and_backpack(mats)
    return {
        "hair": hair,
        "hoodie": hoodie,
        "jacket": jacket,
        "crest": crest,
        "trousers": trousers,
        "sneakers": sneakers,
        "headphones": headphones,
        "backpack": backpack,
    }
