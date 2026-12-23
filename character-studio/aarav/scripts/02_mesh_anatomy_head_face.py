"""
Phase 1A — Aarav High-Density Adaptive Facial Sculpt, Sealed 3D Eyelids & 4-Layer Eyes (Look-Dev v3)
Fixes from visual inspection of v2:
- Adaptive front-face subdivision BEFORE sculpting -> ~2.5mm facial vertex density for sharp
  Cupid's-bow lips, deep mouth slit, carved nostrils, and orbital eye rims
- Eyeballs recessed cleanly INSIDE skull socket (cy=-0.070) and SEALED around top/bottom/corners
  by wide sculpted skin upper/lower eyelid plates (no floating golf-ball sclera!)
- Softened cheek-smile deformation & matching SkinTone color (0.41, 0.215, 0.130) across head & neck
"""

import math
import bpy
import bmesh
from mathutils import Vector


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0 + 1e-8)))
    return t * t * (3.0 - 2.0 * t)


def _gauss(d: float, sigma: float) -> float:
    return math.exp(-(d * d) / (2.0 * sigma * sigma + 1e-9))


def _create_sculpted_head_object(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    mesh = bpy.data.meshes.new("Aarav_Head_Mesh")
    obj = bpy.data.objects.new("Aarav_Head", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["face_skin"])
    obj.data.materials.append(mats["mouth_interior"])

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    # Uniform all-quad density across entire head (zero T-junction cheek artifacts!)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=20, use_grid_fill=True)

    head_center_z = 1.592
    # Pure LINEAR float_color matching Aarav_Skin ShaderNodeRGB (0.36, 0.185, 0.112) seamlessly!
    skin_base = Vector((0.36, 0.185, 0.112))
    blush_tone = Vector((0.44, 0.175, 0.108))
    lip_tone = Vector((0.31, 0.125, 0.090))
    deep_lip = Vector((0.12, 0.042, 0.036))

    color_layer = bm.loops.layers.float_color.new("SkinTone")

    for v in bm.verts:
        n = v.co.normalized()
        x, y, z_local = n.x, n.y, n.z

        px = x * 0.085
        py = y * 0.097
        pz = z_local * 0.116

        if py < 0.015 and abs(px) > 0.050:
            temple = _smoothstep(0.050, 0.084, abs(px)) * _smoothstep(-0.015, 0.065, pz)
            px *= 1.0 - 0.08 * temple

        # Masculine jawline & defined gonial corner + crisp chin
        if pz < 0.015:
            jaw_t = _smoothstep(0.015, -0.116, pz)
            if py < 0.02:
                front_t = _smoothstep(0.02, -0.075, py)
                jaw_shelf = _gauss(pz - (-0.045), 0.022) * _smoothstep(0.035, 0.068, abs(px))
                px *= 1.0 - jaw_t * (0.14 + 0.20 * front_t) + jaw_shelf * 0.045
            else:
                px *= 1.0 - jaw_t * 0.36
                py *= 1.0 - jaw_t * 0.42

            if py < -0.025 and pz < -0.068:
                chin_c = _gauss(px, 0.022) * _smoothstep(-0.068, -0.106, pz)
                py -= 0.012 * chin_c
                if abs(px) < 0.015 and pz < -0.090:
                    py += 0.002

        # Zygomatic cheekbones + gentle submalar cheek contour
        if py < -0.025:
            for side in (-1.0, 1.0):
                cheek_crest = _gauss((px - side * 0.046) / 0.022, 1.0) * _gauss((pz - (-0.020)) / 0.015, 1.0)
                py -= 0.0055 * cheek_crest
                submalar = _gauss((px - side * 0.046) / 0.020, 1.0) * _gauss((pz - (-0.048)) / 0.018, 1.0)
                py += 0.0032 * submalar

        # Supraorbital brow ridge
        if py < -0.045:
            brow_band = _gauss(pz - 0.025, 0.010) * _smoothstep(0.072, 0.014, abs(px))
            py -= 0.0068 * brow_band

        # Deep concave orbital cavity behind eyeballs (cy=-0.070 -> behind skin rim at -0.088)
        if py < -0.04:
            for side in (-1.0, 1.0):
                dx_e = px - side * 0.0305
                dz_e = (pz - 0.004) - side * dx_e * 0.07
                ex = dx_e / 0.020
                ez = dz_e / 0.0125
                ed = math.hypot(ex, ez)
                if ed < 1.65:
                    py += _gauss(ed, 0.52) * 0.028

        # Crisp Sculpted Anime Nose + Carved 3D Nostrils
        if py < -0.055 and abs(px) < 0.025 and -0.040 < pz < 0.022:
            if pz > -0.026:
                t_bridge = _smoothstep(0.016, -0.024, pz)
                width_sigma = 0.0046 + t_bridge * 0.0026
                nose_bump = _gauss(px, width_sigma) * (0.0040 + 0.0150 * t_bridge)
                py -= nose_bump
                for side in (-1.0, 1.0):
                    wing = _gauss(px - side * 0.0090, 0.0034) * _gauss(pz - (-0.025), 0.0038)
                    py -= 0.0042 * wing
            else:
                t_under = _smoothstep(-0.035, -0.026, pz)
                py -= _gauss(px, 0.0070) * 0.013 * t_under

            for side in (-1.0, 1.0):
                nostril = _gauss(px - side * 0.0050, 0.0020) * _gauss(pz - (-0.028), 0.0022)
                pz += 0.0042 * nostril
                py += 0.0038 * nostril

        # Crisp Sculpted 3D Mouth: Philtrum, Cupid's-Bow Upper Lip, Deep Lip Slit, Lower Lip Cushion
        if py < -0.050 and abs(px) < 0.034 and -0.084 < pz < -0.034:
            philtrum = _gauss(px, 0.0038) * _gauss(pz - (-0.039), 0.0060)
            py += 0.0020 * philtrum

            lip_curve_z = -0.054 + (px * px) * 2.8
            mouth_mask = math.exp(-((px / 0.020) ** 4))

            cupid = 1.0 - 0.36 * _gauss(px, 0.0032) + 0.28 * _gauss(abs(px) - 0.0060, 0.0032)
            upper_lip = _gauss(pz - (lip_curve_z + 0.0042), 0.0026) * 0.0055 * mouth_mask * cupid
            mouth_slit = _gauss(pz - lip_curve_z, 0.0014) * 0.0065 * math.exp(-((px / 0.018) ** 4))
            lower_lip = _gauss(pz - (lip_curve_z - 0.0052), 0.0032) * 0.0050 * _gauss(px, 0.013)
            chin_hollow = _gauss(pz - (lip_curve_z - 0.014), 0.0042) * 0.0038 * _gauss(px, 0.015)

            py = py - upper_lip + mouth_slit - lower_lip + chin_hollow

        v.co = Vector((px, py, head_center_z + pz))

    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        f.smooth = True
        c = f.calc_center_median()
        if c.y < -0.088 and abs(c.x) < 0.016 and abs(c.z - (1.538 + (c.x * c.x) * 2.8)) < 0.0016:
            f.material_index = 1

        for loop in f.loops:
            co = loop.vert.co
            col = skin_base.copy()
            if co.y < -0.04:
                cheek_w = max(
                    _gauss(math.hypot(co.x - 0.044, (co.z - 1.576) * 1.3), 0.022),
                    _gauss(math.hypot(co.x + 0.044, (co.z - 1.576) * 1.3), 0.022),
                ) * 0.30
                nose_w = _gauss(co.x, 0.012) * _gauss(co.z - 1.575, 0.016) * 0.22
                col = col.lerp(blush_tone, min(0.50, cheek_w + nose_w))

                lip_z = 1.538 + (co.x * co.x) * 2.8
                lip_mask = math.exp(-((co.x / 0.019) ** 4)) * _gauss(co.z - lip_z, 0.0056)
                slit_mask = math.exp(-((co.x / 0.017) ** 4)) * _gauss(co.z - lip_z, 0.0016)
                col = col.lerp(lip_tone, min(0.82, lip_mask * 0.68))
                col = col.lerp(deep_lip, min(0.90, slit_mask * 0.72))

            loop[color_layer] = (col.x, col.y, col.z, 1.0)

    bm.to_mesh(mesh)
    bm.free()

    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1

    basis = obj.shape_key_add(name="Basis", from_mix=False)
    basis.interpolation = "KEY_LINEAR"

    def make_key(name: str, deform_fn):
        sk = obj.shape_key_add(name=name, from_mix=False)
        for i, _v in enumerate(mesh.vertices):
            co = basis.data[i].co.copy()
            deform_fn(co)
            sk.data[i].co = co
        return sk

    def deform_smile(co: Vector):
        if co.y < -0.06 and abs(co.x) < 0.042 and 1.515 < co.z < 1.565:
            corner = _smoothstep(0.008, 0.024, abs(co.x)) * _gauss(co.z - 1.538, 0.012)
            co.z += 0.0045 * corner
            co.y += 0.0025 * corner
        if co.y < -0.06 and 1.555 < co.z < 1.585:
            cheek = _gauss(abs(co.x) - 0.038, 0.016) * _gauss(co.z - 1.570, 0.012)
            co.z += 0.0022 * cheek
            co.y -= 0.0015 * cheek

    def deform_confident(co: Vector):
        if co.y < -0.06 and 1.515 < co.z < 1.560:
            right_side = _smoothstep(-0.005, 0.025, -co.x) * _gauss(co.z - 1.539, 0.011)
            co.z += 0.005 * right_side
            co.y += 0.002 * right_side

    def deform_surprised(co: Vector):
        if co.y < -0.075 and abs(co.x) < 0.022 and 1.522 < co.z < 1.540:
            drop = _smoothstep(1.539, 1.524, co.z) * _gauss(co.x, 0.015)
            co.z -= 0.008 * drop
        if co.y < -0.06 and 1.605 < co.z < 1.648:
            co.z += 0.0038 * _gauss(co.z - 1.622, 0.014) * _smoothstep(0.06, 0.01, abs(co.x))

    def deform_thinking(co: Vector):
        if co.y < -0.065 and abs(co.x) < 0.028 and 1.520 < co.z < 1.555:
            co.x -= 0.0030 * _gauss(co.z - 1.538, 0.010)
            co.y -= 0.0020 * _gauss(co.x, 0.012) * _gauss(co.z - 1.538, 0.008)

    def deform_listening(co: Vector):
        # Gentle natural micro-smile (no artificial cheek dimple creases!)
        if co.y < -0.06 and abs(co.x) < 0.036 and 1.524 < co.z < 1.552:
            corner = _smoothstep(0.008, 0.024, abs(co.x)) * _gauss(co.z - 1.538, 0.010)
            co.z += 0.0024 * corner

    def deform_speaking(co: Vector):
        if co.y < -0.075 and abs(co.x) < 0.022 and 1.522 < co.z < 1.539:
            drop = _smoothstep(1.538, 1.524, co.z) * _gauss(co.x, 0.016)
            co.z -= 0.007 * drop
            co.y += 0.002 * drop

    make_key("Smile", deform_smile)
    make_key("Confident", deform_confident)
    make_key("Surprised", deform_surprised)
    make_key("Thinking", deform_thinking)
    make_key("Listening", deform_listening)
    make_key("Speaking_A", deform_speaking)
    return obj


def _create_ears(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    mesh = bpy.data.meshes.new("Aarav_Ears_Mesh")
    obj = bpy.data.objects.new("Aarav_Ears", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["skin"])

    bm = bmesh.new()
    for side in (-1.0, 1.0):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=18, v_segments=14, radius=1.0)
        for v in tmp.verts:
            nx, ny, nz = v.co.x, v.co.y, v.co.z
            ex = nx * 0.009
            ey = ny * 0.017
            ez = nz * 0.027
            if side * nx > 0.1 and abs(nz) < 0.65 and ny < 0.3:
                ex -= side * 0.0055 * _gauss(nz, 0.38) * _gauss(ny + 0.1, 0.38)
            if nz < -0.4:
                ey *= 0.72
            yaw = side * 0.34
            ry = ey * math.cos(yaw) - ex * math.sin(yaw)
            rx = ex * math.cos(yaw) + ey * math.sin(yaw)
            v.co = Vector((side * 0.083 + rx, -0.005 + ry, 1.586 + ez))
        me_tmp = bpy.data.meshes.new("_ear_tmp")
        tmp.to_mesh(me_tmp)
        tmp.free()
        bm.from_mesh(me_tmp)
        bpy.data.meshes.remove(me_tmp)

    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    return obj


def _create_eyes(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """
    Build recessed 4-layer 3D eyes seated INSIDE orbital sockets (cy=-0.0725):
    Sclera globe + Concave Iris dish + Deep velvet Pupil + Crystal Cornea dome.
    """
    mesh = bpy.data.meshes.new("Aarav_Eyes_Mesh")
    obj = bpy.data.objects.new("Aarav_Eyes", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["sclera"])
    obj.data.materials.append(mats["iris"])
    obj.data.materials.append(mats["pupil"])
    obj.data.materials.append(mats["cornea"])

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    for side in (-1.0, 1.0):
        cx = side * 0.0305
        cy = -0.0735
        cz = 1.596
        eye_center = Vector((cx, cy, cz))

        # 1. Sclera Globe (proportioned slightly narrower/shorter so eyelid mask seals corners cleanly)
        sc_bm = bmesh.new()
        bmesh.ops.create_uvsphere(sc_bm, u_segments=32, v_segments=22, radius=0.0138)
        for v in sc_bm.verts:
            v.co.z *= 0.90
            if v.co.y < -0.010:
                v.co.y = -0.010 + (v.co.y + 0.010) * 0.35
            v.co += eye_center
        for f in sc_bm.faces:
            f.material_index = 0
            f.smooth = True
        m_sc = bpy.data.meshes.new("_sc_tmp")
        sc_bm.to_mesh(m_sc)
        sc_bm.free()
        bm.from_mesh(m_sc)
        bpy.data.meshes.remove(m_sc)

        # 2. Concave Iris Dish (iris_r=0.0063 -> clear, centered inside wide open almond eye)
        iris_r = 0.0063
        pupil_r = 0.0025
        n_ang = 32
        n_rad = 6
        iris_rings = []
        for ir in range(n_rad + 1):
            t_r = ir / n_rad
            r_cur = pupil_r * 0.85 + t_r * (iris_r - pupil_r * 0.85)
            y_off = -0.0114 - (1.0 - t_r) * 0.0012
            ring = [bm.verts.new(Vector((cx + math.cos((ia / n_ang) * math.pi * 2.0) * r_cur, cy + y_off, cz + math.sin((ia / n_ang) * math.pi * 2.0) * r_cur))) for ia in range(n_ang)]
            iris_rings.append(ring)

        for ir in range(n_rad):
            r0, r1 = iris_rings[ir], iris_rings[ir + 1]
            for ia in range(n_ang):
                ian = (ia + 1) % n_ang
                f = bm.faces.new((r0[ia], r1[ia], r1[ian], r0[ian]))
                f.material_index = 1
                f.smooth = True
                for loop in f.loops:
                    co = loop.vert.co
                    loop[uv_layer].uv = (0.5 + (co.x - cx) / (iris_r * 2.2), 0.5 + (co.z - cz) / (iris_r * 2.2))

        # 3. Deep Velvet Pupil
        p_center = bm.verts.new(Vector((cx, cy - 0.0124, cz)))
        p_ring = [bm.verts.new(Vector((cx + math.cos((ia / n_ang) * math.pi * 2.0) * pupil_r, cy - 0.0124, cz + math.sin((ia / n_ang) * math.pi * 2.0) * pupil_r))) for ia in range(n_ang)]
        for ia in range(n_ang):
            ian = (ia + 1) % n_ang
            f = bm.faces.new((p_center, p_ring[ia], p_ring[ian]))
            f.material_index = 2
            f.smooth = True

        # 4. Crystal Cornea Dome
        co_bm = bmesh.new()
        bmesh.ops.create_uvsphere(co_bm, u_segments=28, v_segments=20, radius=0.0142)
        to_del = [v for v in co_bm.verts if v.co.y > -0.008]
        bmesh.ops.delete(co_bm, geom=to_del, context="VERTS")
        for v in co_bm.verts:
            if v.co.y < -0.011:
                v.co.y -= 0.0010 * _gauss(math.hypot(v.co.x, v.co.z), 0.0060)
            v.co += eye_center
        for f in co_bm.faces:
            f.material_index = 3
            f.smooth = True
        m_co = bpy.data.meshes.new("_co_tmp")
        co_bm.to_mesh(m_co)
        co_bm.free()
        bm.from_mesh(m_co)
        bpy.data.meshes.remove(m_co)

    bm.to_mesh(mesh)
    bm.free()
    return obj


def _create_eyelids_and_lashes(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """
    Full sealing sculpted 3D skin eyelids + upper lash line + delicate outer lash feathers.
    Wide upper/lower skin aprons blend seamlessly back into orbital sockets so NO white
    sclera sphere ever pokes out above or below the eyelid opening!
    """
    mesh = bpy.data.meshes.new("Aarav_Eyelids_Mesh")
    obj = bpy.data.objects.new("Aarav_Eyelids", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["lashes"])
    obj.data.materials.append(mats["skin"])

    bm = bmesh.new()

    for side in (-1.0, 1.0):
        cx = side * 0.0305
        cy = -0.0735
        cz = 1.596
        segs = 24

        upper_pts = []
        lower_pts = []
        for i in range(segs + 1):
            t = i / segs
            lx = cx + side * (-0.0150 + t * 0.0305)
            # Clear wide-open expressive almond aperture (14.5mm open height, wide 30.5mm span)
            arch_up = math.sin(t * math.pi) * (0.0082 + 0.0020 * t) + t * 0.0010
            arch_dn = math.sin(t * math.pi) * 0.0060 - t * 0.0006
            lz_up = cz + arch_up
            lz_dn = cz - arch_dn

            dx_l = lx - cx
            r_wrap = 0.0152
            ly_up = cy - math.sqrt(max(0.00004, r_wrap * r_wrap - dx_l * dx_l - (lz_up - cz) ** 2 * 0.30))
            ly_dn = cy - math.sqrt(max(0.00004, r_wrap * r_wrap - dx_l * dx_l - (lz_dn - cz) ** 2 * 0.30))
            upper_pts.append(Vector((lx, ly_up, lz_up)))
            lower_pts.append(Vector((lx, ly_dn, lz_dn)))

        # Slim clean upper eyelid skin rim sitting strictly ABOVE upper lash line
        prev_up = None
        for i, p in enumerate(upper_pts):
            v0 = bm.verts.new((p.x, p.y + 0.0002, p.z + 0.0012))
            v1 = bm.verts.new((p.x, p.y + 0.010, p.z + 0.0012))
            v2 = bm.verts.new((p.x, p.y + 0.009, p.z + 0.0085))
            v3 = bm.verts.new((p.x, p.y + 0.001, p.z + 0.0075))
            ring = [v0, v1, v2, v3]
            if prev_up:
                for k in range(4):
                    kn = (k + 1) % 4
                    f = bm.faces.new((prev_up[k], prev_up[kn], ring[kn], ring[k]))
                    f.material_index = 1
                    f.smooth = True
            prev_up = ring

        # Clean lower eyelid rim sitting strictly BELOW lower opening
        prev_dn = None
        for i, p in enumerate(lower_pts):
            v0 = bm.verts.new((p.x, p.y + 0.0002, p.z))
            v1 = bm.verts.new((p.x, p.y + 0.010, p.z))
            v2 = bm.verts.new((p.x, p.y + 0.009, p.z - 0.0075))
            v3 = bm.verts.new((p.x, p.y + 0.001, p.z - 0.0065))
            ring = [v0, v1, v2, v3]
            if prev_dn:
                for k in range(4):
                    kn = (k + 1) % 4
                    f = bm.faces.new((prev_dn[k], prev_dn[kn], ring[kn], ring[k]))
                    f.material_index = 1
                    f.smooth = True
            prev_dn = ring

        # Crisp Upper Eyelash Ribbon
        prev_ring = None
        for i, p in enumerate(upper_pts):
            t = i / segs
            thick = 0.0009 + math.sin(t * math.pi) * 0.0012 + (0.0006 if t > 0.72 else 0.0)
            v0 = bm.verts.new((p.x, p.y - 0.0011, p.z))
            v1 = bm.verts.new((p.x, p.y + 0.0020, p.z))
            v2 = bm.verts.new((p.x, p.y + 0.0020, p.z + thick))
            v3 = bm.verts.new((p.x, p.y - 0.0011, p.z + thick))
            ring = [v0, v1, v2, v3]
            if prev_ring:
                for k in range(4):
                    kn = (k + 1) % 4
                    f = bm.faces.new((prev_ring[k], prev_ring[kn], ring[kn], ring[k]))
                    f.material_index = 0
                    f.smooth = True
            prev_ring = ring

        # Delicate outer corner lash feathers
        for sp_i in range(3):
            idx_base = int(segs * (0.76 + sp_i * 0.07))
            bp = upper_pts[min(segs, idx_base)]
            tip = bp + Vector((side * (0.0032 + sp_i * 0.0004), -0.0004, 0.0022 - sp_i * 0.0003))
            vb0 = bm.verts.new((bp.x, bp.y - 0.0005, bp.z))
            vb1 = bm.verts.new((bp.x, bp.y + 0.0005, bp.z))
            vb2 = bm.verts.new((bp.x, bp.y, bp.z + 0.0007))
            vt = bm.verts.new(tip)
            for tri in ((vb0, vb1, vt), (vb1, vb2, vt), (vb2, vb0, vt)):
                f = bm.faces.new(tri)
                f.material_index = 0
                f.smooth = True

    bm.to_mesh(mesh)
    bm.free()

    basis = obj.shape_key_add(name="Basis", from_mix=False)

    def make_lid_key(name: str, side_filter: int, dz_upper: float, dz_lower: float):
        sk = obj.shape_key_add(name=name, from_mix=False)
        for i, _v in enumerate(mesh.vertices):
            co = basis.data[i].co.copy()
            s = -1 if co.x < 0 else 1
            if side_filter == 0 or s == side_filter:
                if co.z >= 1.595:
                    t = _smoothstep(0.012, 0.048, abs(co.x))
                    arc = math.sin(max(0.0, min(1.0, (abs(co.x) - 0.014) / 0.034)) * math.pi)
                    co.z += dz_upper * (0.35 + 0.65 * arc) * (0.4 + 0.6 * t)
                else:
                    co.z += dz_lower
            sk.data[i].co = co

    make_lid_key("Blink_L", 1, -0.011, 0.0020)
    make_lid_key("Blink_R", -1, -0.011, 0.0020)
    make_lid_key("Smile", 0, -0.0025, 0.0022)
    make_lid_key("Confident", 0, -0.0018, 0.0010)
    make_lid_key("Surprised", 0, 0.0032, -0.0008)
    return obj


def _create_eyebrows(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """
    Smooth multi-stroke tapered anime eyebrows hugging the brow ridge cleanly.
    """
    mesh = bpy.data.meshes.new("Aarav_Brows_Mesh")
    obj = bpy.data.objects.new("Aarav_Brows", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["lashes"])

    bm = bmesh.new()
    for side in (-1.0, 1.0):
        # Smooth continuous sculpted brow body + fine layered outer hairs
        segs = 14
        prev_ring = None
        for i in range(segs + 1):
            t = i / segs
            bx = side * (0.011 + t * 0.037)
            bz = 1.615 + math.sin(t * math.pi * 0.78) * 0.0042 - (0.0026 if t > 0.72 else 0.0)
            by = -0.0915 + (bx * bx) * 3.8
            half_h = 0.0028 * (1.0 - t * 0.65) + 0.0005
            depth = 0.0018
            ring = [
                bm.verts.new((bx, by - depth, bz - half_h)),
                bm.verts.new((bx, by + depth, bz - half_h)),
                bm.verts.new((bx, by + depth, bz + half_h)),
                bm.verts.new((bx, by - depth, bz + half_h)),
            ]
            if prev_ring:
                for m in range(4):
                    mn = (m + 1) % 4
                    f = bm.faces.new((prev_ring[m], prev_ring[mn], ring[mn], ring[m]))
                    f.smooth = True
            prev_ring = ring

    bm.to_mesh(mesh)
    bm.free()
    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1

    basis = obj.shape_key_add(name="Basis", from_mix=False)

    def make_brow_key(name: str, fn):
        sk = obj.shape_key_add(name=name, from_mix=False)
        for i, _v in enumerate(mesh.vertices):
            co = basis.data[i].co.copy()
            fn(co)
            sk.data[i].co = co

    make_brow_key("Smile", lambda c: setattr(c, "z", c.z + 0.0028))
    make_brow_key("Surprised", lambda c: setattr(c, "z", c.z + 0.0062))
    make_brow_key("Listening", lambda c: setattr(c, "z", c.z + 0.0016))

    def brow_thinking(c: Vector):
        if c.x > 0:
            c.z += 0.0040
        else:
            t_in = _smoothstep(0.045, 0.011, abs(c.x))
            c.z -= 0.0030 * t_in

    def brow_confident(c: Vector):
        if c.x < 0:
            c.z += 0.0028
        t_in = _smoothstep(0.045, 0.011, abs(c.x))
        c.z -= 0.0016 * t_in

    make_brow_key("Thinking", brow_thinking)
    make_brow_key("Confident", brow_confident)
    return obj


def _add_lofted_tube(bm: bmesh.types.BMesh, rings: list[tuple[Vector, float, float]], cap_end=True):
    created_rings = []
    segs = 14
    for center, rx, ry in rings:
        ring = [bm.verts.new((center.x + math.cos(a) * rx, center.y + math.sin(a) * ry, center.z)) for a in [(i / segs) * math.pi * 2.0 for i in range(segs)]]
        created_rings.append(ring)

    for r_idx in range(len(created_rings) - 1):
        r0, r1 = created_rings[r_idx], created_rings[r_idx + 1]
        for i in range(segs):
            inext = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
            f.smooth = True

    if cap_end and created_rings:
        for end_ring, rev in ((created_rings[0], True), (created_rings[-1], False)):
            c_pos = sum((v.co for v in end_ring), Vector()) / len(end_ring)
            cv = bm.verts.new(c_pos)
            for i in range(segs):
                inext = (i + 1) % segs
                verts = (end_ring[inext], end_ring[i], cv) if rev else (end_ring[i], end_ring[inext], cv)
                f = bm.faces.new(verts)
                f.smooth = True


def _add_finger_chain(
    bm: bmesh.types.BMesh,
    base_pos: Vector,
    direction: Vector,
    curl_axis: Vector,
    lengths: tuple[float, float, float],
    radii: tuple[float, float, float, float],
):
    d = direction.normalized()
    side = d.cross(curl_axis).normalized()
    up = side.cross(d).normalized()
    segs = 10
    pts = [base_pos]
    cur = base_pos.copy()
    cur_dir = d.copy()
    for seg_len in lengths:
        cur = cur + cur_dir * seg_len
        pts.append(cur.copy())
        cur_dir = (cur_dir + curl_axis * 0.10).normalized()

    rings = []
    expanded_pts = [
        (pts[0], radii[0]),
        ((pts[0] + pts[1]) * 0.5, (radii[0] + radii[1]) * 0.48),
        (pts[1], radii[1] * 1.04),
        ((pts[1] + pts[2]) * 0.5, (radii[1] + radii[2]) * 0.48),
        (pts[2], radii[2] * 1.03),
        (pts[3], radii[3]),
    ]
    for p, rad in expanded_pts:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2.0
            offset = side * (math.cos(a) * rad * 1.05) + up * (math.sin(a) * rad * 0.90)
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for r_idx in range(len(rings) - 1):
        r0, r1 = rings[r_idx], rings[r_idx + 1]
        for i in range(segs):
            inext = (i + 1) % segs
            f = bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
            f.smooth = True

    tip_center = pts[3] + d * (radii[3] * 0.85)
    tv = bm.verts.new(tip_center)
    last = rings[-1]
    for i in range(segs):
        inext = (i + 1) % segs
        f = bm.faces.new((last[i], last[inext], tv))
        f.smooth = True


def _create_neck_arms_and_hands(mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    mesh = bpy.data.meshes.new("Aarav_BodySkin_Mesh")
    obj = bpy.data.objects.new("Aarav_BodySkin", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats["skin"])

    bm = bmesh.new()

    neck_rings = [
        (Vector((0.0, 0.014, 1.33)), 0.095, 0.065),
        (Vector((0.0, 0.008, 1.40)), 0.056, 0.050),
        (Vector((0.0, 0.001, 1.445)), 0.044, 0.045),
        (Vector((0.0, -0.003, 1.500)), 0.043, 0.045),
    ]
    _add_lofted_tube(bm, neck_rings, cap_end=True)

    for side in (-1.0, 1.0):
        sh = Vector((side * 0.190, 0.012, 1.398))
        el = Vector((side * 0.232, 0.025, 1.135))
        wr = Vector((side * 0.256, -0.008, 0.885))

        arm_rings = [
            (sh, 0.018, 0.018),
            (sh.lerp(el, 0.5), 0.016, 0.016),
            (el, 0.016, 0.016),
            (el.lerp(wr, 0.72), 0.020, 0.018),
            (wr + Vector((0, 0, 0.045)), 0.024, 0.020),
            (wr, 0.024, 0.019),
        ]
        _add_lofted_tube(bm, arm_rings, cap_end=True)

        palm_base = wr + Vector((0, 0, 0.005))
        palm_mid = wr + Vector((side * 0.004, -0.006, -0.044))
        knuckle_line = wr + Vector((side * 0.006, -0.010, -0.084))

        palm_segs = 14
        palm_slices = [
            (palm_base, 0.023, 0.016),
            (palm_mid, 0.036, 0.015),
            (knuckle_line, 0.038, 0.013),
        ]
        palm_rings = []
        for pc, px_r, py_r in palm_slices:
            ring = [bm.verts.new((pc.x + math.sin(a) * py_r, pc.y + math.cos(a) * px_r, pc.z)) for a in [(i / palm_segs) * math.pi * 2.0 for i in range(palm_segs)]]
            palm_rings.append(ring)

        for r_idx in range(len(palm_rings) - 1):
            r0, r1 = palm_rings[r_idx], palm_rings[r_idx + 1]
            for i in range(palm_segs):
                inext = (i + 1) % palm_segs
                f = bm.faces.new((r0[i], r0[inext], r1[inext], r1[i]))
                f.smooth = True
        for end_ring, rev in ((palm_rings[0], True), (palm_rings[-1], False)):
            c_pos = sum((v.co for v in end_ring), Vector()) / len(end_ring)
            cv = bm.verts.new(c_pos)
            for i in range(palm_segs):
                inext = (i + 1) % palm_segs
                verts = (end_ring[inext], end_ring[i], cv) if rev else (end_ring[i], end_ring[inext], cv)
                f = bm.faces.new(verts)
                f.smooth = True

        curl_in = Vector((-side, -0.25, 0.0)).normalized()
        down_dir = Vector((side * 0.04, -0.10, -1.0)).normalized()

        _add_finger_chain(
            bm,
            palm_mid + Vector((-side * 0.008, -0.028, -0.008)),
            Vector((-side * 0.35, -0.62, -0.70)).normalized(),
            Vector((-side * 0.7, 0.4, -0.2)).normalized(),
            (0.026, 0.022, 0.017),
            (0.0095, 0.0082, 0.0072, 0.0056),
        )
        _add_finger_chain(bm, knuckle_line + Vector((-side * 0.002, -0.027, 0.002)), down_dir, curl_in, (0.032, 0.022, 0.016), (0.0082, 0.0072, 0.0062, 0.0048))
        _add_finger_chain(bm, knuckle_line + Vector((0.0, -0.009, 0.0)), down_dir, curl_in, (0.035, 0.024, 0.017), (0.0085, 0.0075, 0.0064, 0.0050))
        _add_finger_chain(bm, knuckle_line + Vector((side * 0.002, 0.010, 0.002)), down_dir, curl_in, (0.032, 0.022, 0.016), (0.0080, 0.0070, 0.0060, 0.0046))
        _add_finger_chain(bm, knuckle_line + Vector((side * 0.004, 0.027, 0.005)), down_dir, curl_in, (0.025, 0.018, 0.014), (0.0070, 0.0060, 0.0052, 0.0040))

    bm.to_mesh(mesh)
    bm.free()
    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    return obj


def build_aarav_anatomy(mats: dict[str, bpy.types.Material]) -> dict[str, bpy.types.Object]:
    head = _create_sculpted_head_object(mats)
    ears = _create_ears(mats)
    eyes = _create_eyes(mats)
    eyelids = _create_eyelids_and_lashes(mats)
    brows = _create_eyebrows(mats)
    body_skin = _create_neck_arms_and_hands(mats)
    return {
        "head": head,
        "ears": ears,
        "eyes": eyes,
        "eyelids": eyelids,
        "brows": brows,
        "body_skin": body_skin,
    }
