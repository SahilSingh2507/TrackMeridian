"""
Phase 1A — Aarav Pure 3D Look-Dev Material Library (Blender 5.3.1 Cycles, Look-Dev v3)
Fixes:
- True deep obsidian-charcoal hair (Sheen=0, low specular 0.14, clean longitudinal UV strand variation)
- Matte-satin Indian olive-tan skin (Roughness 0.58-0.72, tight epidermal SSS scale 0.006)
- Zero painted-on details; MixShader Transparent+Glossy crystal cornea catching real 3D studio lights
"""

import math
import os
import bpy


def _ensure_dir(path: str):
    os.makedirs(path, exist_ok=True)


def _set_bsdf_input(bsdf, names, value):
    for name in names:
        if name in bsdf.inputs:
            bsdf.inputs[name].default_value = value
            return


def generate_crest_texture(tex_dir: str) -> bpy.types.Image:
    _ensure_dir(tex_dir)
    filepath = os.path.join(tex_dir, "meridian_crest.png")
    size = 512
    img = bpy.data.images.new("MeridianCrest", width=size, height=size, alpha=True)
    pixels = [0.0] * (size * size * 4)

    def dist_to_segment(px, py, ax, ay, bx, by):
        vx, vy = bx - ax, by - ay
        wx, wy = px - ax, py - ay
        len2 = vx * vx + vy * vy
        t = max(0.0, min(1.0, (wx * vx + wy * vy) / (len2 + 1e-8)))
        return math.hypot(px - (ax + t * vx), py - (ay + t * vy))

    strokes = [
        (0.28, 0.28, 0.28, 0.62),
        (0.28, 0.62, 0.50, 0.42),
        (0.50, 0.42, 0.72, 0.62),
        (0.72, 0.62, 0.72, 0.28),
    ]

    for y in range(size):
        ny = y / size
        for x in range(size):
            nx = x / size
            idx = (y * size + x) * 4
            min_d = min(dist_to_segment(nx, ny, *s) for s in strokes)
            arc_d = abs(math.hypot(nx - 0.5, (ny - 0.66) * 1.15) - 0.23) if ny > 0.60 else 1.0
            dot_d = math.hypot(nx - 0.5, ny - 0.89)
            d = min(min_d, arc_d * 1.15, dot_d * 0.85)
            if d < 0.026:
                alpha = min(1.0, (0.026 - d) / 0.009)
                pixels[idx : idx + 4] = [0.94, 0.92, 0.87, alpha]
            else:
                pixels[idx : idx + 4] = [0.0, 0.0, 0.0, 0.0]

    img.pixels.foreach_set(pixels)
    img.filepath_raw = filepath
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


def _build_skin_shader(name: str, use_vertex_tone: bool) -> bpy.types.Material:
    """
    Unified matte-satin Indian olive-tan skin shader:
    - Exact matching base tone across head, eyelids, ears, and neck
    - Tight 6mm epidermal SSS so thin necks & lids never glow chalky pale
    - Higher roughness (0.58-0.72) + fine dermal micro-pores to kill toy-plastic sheen
    """
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")

    base_rgb = (0.36, 0.185, 0.112, 1.0)
    if use_vertex_tone:
        attr = nt.nodes.new("ShaderNodeAttribute")
        attr.attribute_name = "SkinTone"
        skin_source = attr.outputs["Color"]
    else:
        col_node = nt.nodes.new("ShaderNodeRGB")
        col_node.outputs["Color"].default_value = base_rgb
        skin_source = col_node.outputs["Color"]

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 4
    ao.only_local = False
    ao.inputs["Distance"].default_value = 0.032
    nt.links.new(skin_source, ao.inputs["Color"])

    ao_ramp = nt.nodes.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.22
    ao_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.90
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    ao_mix = nt.nodes.new("ShaderNodeMix")
    ao_mix.data_type = "RGBA"
    ao_mix.inputs[6].default_value = (0.19, 0.078, 0.048, 1.0)
    nt.links.new(ao_ramp.outputs["Color"], ao_mix.inputs["Factor"])
    nt.links.new(skin_source, ao_mix.inputs[7])

    pore_noise = nt.nodes.new("ShaderNodeTexNoise")
    pore_noise.inputs["Scale"].default_value = 920.0
    pore_noise.inputs["Detail"].default_value = 8.0
    pore_noise.inputs["Roughness"].default_value = 0.68
    nt.links.new(tc.outputs["Object"], pore_noise.inputs["Vector"])

    macro_noise = nt.nodes.new("ShaderNodeTexNoise")
    macro_noise.inputs["Scale"].default_value = 65.0
    macro_noise.inputs["Detail"].default_value = 3.0
    nt.links.new(tc.outputs["Object"], macro_noise.inputs["Vector"])

    rough_ramp = nt.nodes.new("ShaderNodeValToRGB")
    rough_ramp.color_ramp.elements[0].position = 0.20
    rough_ramp.color_ramp.elements[0].color = (0.58, 0.58, 0.58, 1.0)
    rough_ramp.color_ramp.elements[1].position = 0.80
    rough_ramp.color_ramp.elements[1].color = (0.74, 0.74, 0.74, 1.0)
    nt.links.new(macro_noise.outputs["Fac"], rough_ramp.inputs["Fac"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.045
    bump.inputs["Distance"].default_value = 0.0004
    nt.links.new(pore_noise.outputs["Fac"], bump.inputs["Height"])

    nt.links.new(ao_mix.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(rough_ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    _set_bsdf_input(bsdf, ["Subsurface Weight", "Subsurface"], 0.14)
    _set_bsdf_input(bsdf, ["Subsurface Scale"], 0.0055)
    _set_bsdf_input(bsdf, ["Subsurface Radius"], (1.0, 0.34, 0.18))
    _set_bsdf_input(bsdf, ["Specular IOR Level", "Specular"], 0.20)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _build_iris_shader() -> bpy.types.Material:
    mat = bpy.data.materials.new("Aarav_Iris")
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")

    sub = nt.nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (0.5, 0.5, 0.0)
    nt.links.new(tc.outputs["UV"], sub.inputs[0])

    rad_len = nt.nodes.new("ShaderNodeVectorMath")
    rad_len.operation = "LENGTH"
    nt.links.new(sub.outputs["Vector"], rad_len.inputs[0])

    norm_v = nt.nodes.new("ShaderNodeVectorMath")
    norm_v.operation = "NORMALIZE"
    nt.links.new(sub.outputs["Vector"], norm_v.inputs[0])

    scale_ang = nt.nodes.new("ShaderNodeVectorMath")
    scale_ang.operation = "SCALE"
    scale_ang.inputs["Scale"].default_value = 22.0
    nt.links.new(norm_v.outputs["Vector"], scale_ang.inputs[0])

    fiber_noise = nt.nodes.new("ShaderNodeTexNoise")
    fiber_noise.inputs["Scale"].default_value = 2.6
    fiber_noise.inputs["Detail"].default_value = 6.0
    fiber_noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(scale_ang.outputs["Vector"], fiber_noise.inputs["Vector"])

    jitter = nt.nodes.new("ShaderNodeMath")
    jitter.operation = "MULTIPLY_ADD"
    jitter.inputs[1].default_value = 0.10
    nt.links.new(fiber_noise.outputs["Fac"], jitter.inputs[0])
    nt.links.new(rad_len.outputs["Value"], jitter.inputs[2])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    elems = ramp.color_ramp.elements
    elems[0].position = 0.16
    elems[0].color = (0.24, 0.115, 0.042, 1.0)
    elems[1].position = 0.43
    elems[1].color = (0.012, 0.008, 0.008, 1.0)
    e_mid = ramp.color_ramp.elements.new(0.28)
    e_mid.color = (0.125, 0.056, 0.022, 1.0)
    e_outer = ramp.color_ramp.elements.new(0.37)
    e_outer.color = (0.052, 0.024, 0.012, 1.0)

    nt.links.new(jitter.outputs["Value"], ramp.inputs["Fac"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.10
    bump.inputs["Distance"].default_value = 0.0003
    nt.links.new(fiber_noise.outputs["Fac"], bump.inputs["Height"])

    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.36
    _set_bsdf_input(bsdf, ["Specular IOR Level", "Specular"], 0.25)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _build_cornea_shader() -> bpy.types.Material:
    """
    Crystal-clear refractive tear-film cornea:
    90% pure Transparent BSDF (zero refraction dimming) + 10% razor-crisp Glossy BSDF
    so 3D studio lights produce natural sharp catchlights on top of the 3D iris dish.
    """
    mat = bpy.data.materials.new("Aarav_Cornea")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    transp.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    glossy = nt.nodes.new("ShaderNodeBsdfGlossy")
    glossy.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    glossy.inputs["Roughness"].default_value = 0.012
    mix.inputs["Fac"].default_value = 0.11
    nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
    nt.links.new(glossy.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


def _build_hair_shader() -> bpy.types.Material:
    """
    Deep obsidian-black anime hair shader (ZERO white sheen washout!).
    Uses dark charcoal-black base + low specular + subtle longitudinal strand roughness.
    """
    mat = bpy.data.materials.new("Aarav_Hair")
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")

    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.5, 48.0, 1.0)
    nt.links.new(tc.outputs["UV"], mapping.inputs["Vector"])

    strand_noise = nt.nodes.new("ShaderNodeTexNoise")
    strand_noise.inputs["Scale"].default_value = 2.4
    strand_noise.inputs["Detail"].default_value = 5.0
    nt.links.new(mapping.outputs["Vector"], strand_noise.inputs["Vector"])

    col_mix = nt.nodes.new("ShaderNodeMix")
    col_mix.data_type = "RGBA"
    col_mix.inputs[6].default_value = (0.0025, 0.0028, 0.0045, 1.0)
    col_mix.inputs[7].default_value = (0.0075, 0.0082, 0.0130, 1.0)
    nt.links.new(strand_noise.outputs["Fac"], col_mix.inputs["Factor"])

    rough_ramp = nt.nodes.new("ShaderNodeValToRGB")
    rough_ramp.color_ramp.elements[0].position = 0.25
    rough_ramp.color_ramp.elements[0].color = (0.32, 0.32, 0.32, 1.0)
    rough_ramp.color_ramp.elements[1].position = 0.80
    rough_ramp.color_ramp.elements[1].color = (0.48, 0.48, 0.48, 1.0)
    nt.links.new(strand_noise.outputs["Fac"], rough_ramp.inputs["Fac"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.10
    bump.inputs["Distance"].default_value = 0.0005
    nt.links.new(strand_noise.outputs["Fac"], bump.inputs["Height"])

    nt.links.new(col_mix.outputs[2], bsdf.inputs["Base Color"])
    nt.links.new(rough_ramp.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    _set_bsdf_input(bsdf, ["Anisotropic"], 0.25)
    _set_bsdf_input(bsdf, ["Anisotropic Rotation"], 0.25)
    _set_bsdf_input(bsdf, ["Sheen Weight", "Sheen"], 0.0)
    _set_bsdf_input(bsdf, ["Specular IOR Level", "Specular"], 0.07)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_material_library(tex_dir: str) -> dict[str, bpy.types.Material]:
    mats: dict[str, bpy.types.Material] = {}

    mats["face_skin"] = _build_skin_shader("Aarav_Face_Skin", use_vertex_tone=True)
    mats["skin"] = _build_skin_shader("Aarav_Skin", use_vertex_tone=False)

    mouth_int = bpy.data.materials.new("Aarav_MouthInterior")
    mb = mouth_int.node_tree.nodes.get("Principled BSDF")
    mb.inputs["Base Color"].default_value = (0.045, 0.012, 0.012, 1.0)
    mb.inputs["Roughness"].default_value = 0.85
    mats["mouth_interior"] = mouth_int

    sclera = bpy.data.materials.new("Aarav_Sclera")
    nt_s = sclera.node_tree
    nt_s.nodes.clear()
    out_s = nt_s.nodes.new("ShaderNodeOutputMaterial")
    bsdf_s = nt_s.nodes.new("ShaderNodeBsdfPrincipled")
    ao_s = nt_s.nodes.new("ShaderNodeAmbientOcclusion")
    ao_s.samples = 4
    ao_s.only_local = False
    ao_s.inputs["Distance"].default_value = 0.016
    ao_s.inputs["Color"].default_value = (0.86, 0.84, 0.81, 1.0)
    mix_s = nt_s.nodes.new("ShaderNodeMix")
    mix_s.data_type = "RGBA"
    mix_s.inputs[6].default_value = (0.52, 0.50, 0.54, 1.0)
    mix_s.inputs[7].default_value = (0.90, 0.88, 0.85, 1.0)
    nt_s.links.new(ao_s.outputs["AO"], mix_s.inputs["Factor"])
    nt_s.links.new(mix_s.outputs[2], bsdf_s.inputs["Base Color"])
    bsdf_s.inputs["Roughness"].default_value = 0.22
    _set_bsdf_input(bsdf_s, ["Subsurface Weight", "Subsurface"], 0.10)
    _set_bsdf_input(bsdf_s, ["Specular IOR Level", "Specular"], 0.18)
    nt_s.links.new(bsdf_s.outputs["BSDF"], out_s.inputs["Surface"])
    mats["sclera"] = sclera

    mats["iris"] = _build_iris_shader()

    pupil = bpy.data.materials.new("Aarav_Pupil")
    pb = pupil.node_tree.nodes.get("Principled BSDF")
    pb.inputs["Base Color"].default_value = (0.002, 0.002, 0.003, 1.0)
    pb.inputs["Roughness"].default_value = 0.96
    _set_bsdf_input(pb, ["Specular IOR Level", "Specular"], 0.02)
    mats["pupil"] = pupil

    mats["cornea"] = _build_cornea_shader()
    mats["hair"] = _build_hair_shader()

    lash = bpy.data.materials.new("Aarav_Lashes_Brows")
    lb = lash.node_tree.nodes.get("Principled BSDF")
    lb.inputs["Base Color"].default_value = (0.005, 0.006, 0.009, 1.0)
    lb.inputs["Roughness"].default_value = 0.62
    _set_bsdf_input(lb, ["Specular IOR Level", "Specular"], 0.10)
    mats["lashes"] = lash

    def make_fabric(name: str, color: tuple[float, float, float, float], roughness: float, grain_scale: float, bump_strength: float, sheen=0.45):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        noise_t = nt.nodes.new("ShaderNodeTexNoise")
        noise_t.inputs["Scale"].default_value = grain_scale
        noise_t.inputs["Detail"].default_value = 4.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.0015
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Roughness"].default_value = roughness
        _set_bsdf_input(bsdf, ["Sheen Weight", "Sheen"], sheen)
        _set_bsdf_input(bsdf, ["Specular IOR Level", "Specular"], 0.12)
        nt.links.new(tc.outputs["Object"], noise_t.inputs["Vector"])
        nt.links.new(noise_t.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        return m

    mats["jacket"] = make_fabric("Aarav_Jacket_Navy", (0.016, 0.024, 0.046, 1.0), 0.82, 420.0, 0.10, 0.38)
    mats["hoodie"] = make_fabric("Aarav_Hoodie_Cream", (0.72, 0.66, 0.56, 1.0), 0.86, 360.0, 0.12, 0.55)
    mats["cargo"] = make_fabric("Aarav_Cargo_Olive", (0.105, 0.128, 0.070, 1.0), 0.82, 380.0, 0.14, 0.35)
    mats["backpack"] = make_fabric("Aarav_Backpack_Charcoal", (0.032, 0.035, 0.042, 1.0), 0.72, 320.0, 0.15, 0.25)
    mats["sneaker_upper"] = make_fabric("Aarav_Sneaker_Cream", (0.82, 0.78, 0.70, 1.0), 0.56, 260.0, 0.06, 0.22)

    sneaker_sole = bpy.data.materials.new("Aarav_Sneaker_Sole")
    sb = sneaker_sole.node_tree.nodes.get("Principled BSDF")
    sb.inputs["Base Color"].default_value = (0.74, 0.70, 0.62, 1.0)
    sb.inputs["Roughness"].default_value = 0.62
    mats["sneaker_sole"] = sneaker_sole

    hp_shell = bpy.data.materials.new("Aarav_Headphone_Shell")
    hb = hp_shell.node_tree.nodes.get("Principled BSDF")
    hb.inputs["Base Color"].default_value = (0.030, 0.033, 0.038, 1.0)
    hb.inputs["Roughness"].default_value = 0.28
    hb.inputs["Metallic"].default_value = 0.38
    mats["headphone_shell"] = hp_shell

    hp_pad = bpy.data.materials.new("Aarav_Headphone_Pad")
    pb_hp = hp_pad.node_tree.nodes.get("Principled BSDF")
    pb_hp.inputs["Base Color"].default_value = (0.018, 0.020, 0.022, 1.0)
    pb_hp.inputs["Roughness"].default_value = 0.48
    mats["headphone_pad"] = hp_pad

    metal = bpy.data.materials.new("Aarav_Metal_Trim")
    mtb = metal.node_tree.nodes.get("Principled BSDF")
    mtb.inputs["Base Color"].default_value = (0.42, 0.44, 0.48, 1.0)
    mtb.inputs["Metallic"].default_value = 0.88
    mtb.inputs["Roughness"].default_value = 0.28
    mats["metal"] = metal

    crest_img = generate_crest_texture(tex_dir)
    crest = bpy.data.materials.new("Aarav_Meridian_Crest")
    nt = crest.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = crest_img
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Roughness"].default_value = 0.42
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["crest"] = crest

    return mats
