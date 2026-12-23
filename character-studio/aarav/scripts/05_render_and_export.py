"""
Phase 1A — Studio Lighting, .blend Save, Multi-Clip .glb Export & Preview Rendering
Renders:
- front, side, back, three_quarter, full_body
- face_closeup, hair_closeup, clothing_detail
- expressions grid (Neutral, Smile, Confident, Surprised, Thinking, Listening, Speaking)
- animation demonstrations (Idle, Walking, Running, Talking, Listening, Thinking, Smiling)
"""

import os
import bpy
from mathutils import Vector


def setup_studio_environment():
    """Create clean cyclorama backdrop and cinematic 3-point + rim studio lighting."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    # Subtle neutral warm-slate studio world background
    world = bpy.data.worlds.new("AaravStudioWorld")
    scene.world = world
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.11, 0.125, 0.15, 1.0)
        bg.inputs["Strength"].default_value = 0.75

    # Studio shadow-catching floor disc
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=3.5, depth=0.02, location=(0, 0, -0.01))
    floor = bpy.context.active_object
    floor.name = "Studio_Floor"
    floor_mat = bpy.data.materials.new("Studio_Floor_Mat")
    fb = floor_mat.node_tree.nodes.get("Principled BSDF")
    fb.inputs["Base Color"].default_value = (0.18, 0.19, 0.21, 1.0)
    fb.inputs["Roughness"].default_value = 0.85
    floor.data.materials.append(floor_mat)

    def add_area_light(name: str, loc, target, energy: float, size: float, color):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - lo.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)
        return lo

    # Warm Key Light (front-right-high)
    add_area_light("Studio_Key", (-2.2, -2.6, 2.7), (0.0, 0.0, 1.15), 210.0, 2.2, (1.0, 0.94, 0.87))
    # Soft Cool Sky Fill (front-left)
    add_area_light("Studio_Fill", (2.5, -2.2, 1.8), (0.0, 0.0, 1.1), 85.0, 3.0, (0.82, 0.90, 1.0))
    # Crisp Cinematic Back/Rim Light separating hair & jacket silhouette
    add_area_light("Studio_Rim", (1.2, 2.5, 2.4), (0.0, 0.0, 1.25), 160.0, 1.8, (0.95, 0.92, 1.0))
    # Subtle Face Catchlight Light
    add_area_light("Studio_Face_Fill", (0.2, -1.6, 1.65), (0.0, -0.05, 1.61), 22.0, 0.8, (1.0, 0.98, 0.96))

    cam_data = bpy.data.cameras.new("Studio_Camera")
    cam_obj = bpy.data.objects.new("Studio_Camera", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def _aim_camera(cam_obj, loc, target, lens_mm=50.0):
    cam_obj.data.lens = lens_mm
    cam_obj.location = Vector(loc)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()


def save_and_export(workspace_dir: str, arm_obj: bpy.types.Object, char_objs: list[bpy.types.Object]):
    """Save aarav_master.blend and export validated aarav_master.glb (excluding studio floor/lights)."""
    blend_path = os.path.join(workspace_dir, "aarav_master.blend")
    glb_path = os.path.join(workspace_dir, "aarav_master.glb")

    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    # Select only Aarav_Rig + Aarav meshes for clean GLB export
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in char_objs:
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_skins=True,
        export_morph=True,
        export_morph_normal=True,
        export_lights=False,
        export_cameras=False,
    )
    return blend_path, glb_path


def _combine_grid(paths: list[tuple[str, str]], out_path: str, cols: int):
    """Combine rendered PNG tiles cleanly using Blender's built-in Image API (zero extra dependencies)."""
    if not paths:
        return
    loaded = []
    for _label, p in paths:
        img = bpy.data.images.load(p, check_existing=False)
        loaded.append(img)

    tile_w, tile_h = loaded[0].size[0], loaded[0].size[1]
    rows = (len(loaded) + cols - 1) // cols
    out_w = tile_w * cols
    out_h = tile_h * rows
    out_img = bpy.data.images.new("_GridSheet", width=out_w, height=out_h, alpha=False)
    out_pixels = [0.11] * (out_w * out_h * 4)

    for idx, img in enumerate(loaded):
        col = idx % cols
        row = rows - 1 - (idx // cols)  # Blender image bottom-up Y!
        src = list(img.pixels[:])
        for y in range(tile_h):
            dst_y = row * tile_h + y
            dst_start = (dst_y * out_w + col * tile_w) * 4
            src_start = y * tile_w * 4
            out_pixels[dst_start : dst_start + tile_w * 4] = src[src_start : src_start + tile_w * 4]
        bpy.data.images.remove(img)

    out_img.pixels.foreach_set(out_pixels)
    out_img.filepath_raw = out_path
    out_img.file_format = "PNG"
    out_img.save()
    bpy.data.images.remove(out_img)


def render_all_previews(
    renders_dir: str,
    cam_obj: bpy.types.Object,
    arm_obj: bpy.types.Object,
    face_objs: list[bpy.types.Object],
):
    """Render static views, close-ups, expression sheet, and animation demonstration sheet."""
    os.makedirs(renders_dir, exist_ok=True)
    scene = bpy.context.scene

    def reset_to_rest():
        # Mute all NLA tracks cleanly so static views show Rest Pose or manual test key
        if arm_obj.animation_data:
            arm_obj.animation_data.action = None
            for tr in arm_obj.animation_data.nla_tracks:
                tr.mute = True
        for pb in arm_obj.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
        for fo in face_objs:
            if fo.data.shape_keys:
                if fo.data.shape_keys.animation_data:
                    fo.data.shape_keys.animation_data.action = None
                    for tr in fo.data.shape_keys.animation_data.nla_tracks:
                        tr.mute = True
                for kb in fo.data.shape_keys.key_blocks:
                    if kb.name != "Basis":
                        kb.value = 0.0

    def render_shot(filename: str, loc, target, res=(900, 1100), lens=55.0):
        scene.render.resolution_x = res[0]
        scene.render.resolution_y = res[1]
        _aim_camera(cam_obj, loc, target, lens)
        out = os.path.join(renders_dir, filename)
        scene.render.filepath = out
        bpy.ops.render.render(write_still=True)
        return out

    # 1. Static Rest/Natural Pose Turnaround & Detail Shots (slight gentle Smile for natural appeal)
    reset_to_rest()
    for fo in face_objs:
        if fo.data.shape_keys and "Listening" in fo.data.shape_keys.key_blocks:
            fo.data.shape_keys.key_blocks["Listening"].value = 0.45

    render_shot("preview_front.png", (0.0, -3.15, 0.96), (0.0, 0.0, 0.94), (900, 1200), 60.0)
    render_shot("preview_side.png", (-3.15, -0.05, 0.96), (0.0, 0.0, 0.94), (900, 1200), 60.0)
    render_shot("preview_back.png", (0.0, 3.15, 0.96), (0.0, 0.0, 0.94), (900, 1200), 60.0)
    render_shot("preview_three_quarter.png", (-2.15, -2.35, 1.05), (0.0, 0.0, 0.94), (900, 1200), 58.0)
    render_shot("preview_full_body.png", (-1.15, -3.10, 0.98), (0.0, 0.0, 0.92), (1000, 1300), 55.0)
    render_shot("preview_face_closeup.png", (-0.16, -0.76, 1.588), (0.0, -0.04, 1.578), (960, 960), 75.0)
    render_shot("preview_hair_closeup.png", (-0.50, -0.66, 1.67), (0.0, 0.0, 1.615), (900, 900), 65.0)
    render_shot("preview_clothing_detail.png", (-0.65, -1.28, 1.18), (0.0, 0.0, 1.14), (960, 960), 55.0)

    # 2. Facial Expressions Showcase Sheet (Neutral, Smile, Confident, Surprised, Thinking, Listening, Speaking)
    expr_specs = [
        ("Neutral", {}),
        ("Smile", {"Smile": 0.95}),
        ("Confident", {"Confident": 0.95}),
        ("Surprised", {"Surprised": 0.95}),
        ("Thinking", {"Thinking": 0.95}),
        ("Listening", {"Listening": 0.95}),
        ("Speaking", {"Speaking_A": 0.95}),
    ]
    expr_tiles = []
    for label, vals in expr_specs:
        reset_to_rest()
        for k, v in vals.items():
            for fo in face_objs:
                if fo.data.shape_keys and k in fo.data.shape_keys.key_blocks:
                    fo.data.shape_keys.key_blocks[k].value = v
        p = render_shot(f"_expr_{label}.png", (-0.14, -0.70, 1.585), (0.0, -0.04, 1.578), (480, 480), 75.0)
        expr_tiles.append((label, p))
    _combine_grid(expr_tiles, os.path.join(renders_dir, "preview_expressions.png"), cols=4)

    # 3. Animation Demonstrations Sheet (evaluating real NLA clips at peak action frames!)
    anim_shots = [
        ("Idle", 30, (-1.1, -2.9, 1.02), (0.0, 0.0, 0.94)),
        ("Walking", 10, (-2.2, -2.1, 0.98), (0.0, 0.0, 0.94)),
        ("Running", 7, (-2.3, -2.0, 0.96), (0.0, 0.0, 0.92)),
        ("Talking", 36, (-0.75, -1.55, 1.38), (0.0, 0.0, 1.32)),
        ("Listening", 42, (-0.75, -1.45, 1.44), (0.0, 0.0, 1.40)),
        ("Thinking", 45, (-0.68, -1.42, 1.42), (0.0, 0.0, 1.36)),
        ("Smiling", 30, (-0.68, -1.35, 1.45), (0.0, 0.0, 1.40)),
    ]
    anim_tiles = []
    for clip_name, frame, cloc, ctarg in anim_shots:
        reset_to_rest()
        if arm_obj.animation_data:
            for tr in arm_obj.animation_data.nla_tracks:
                tr.mute = tr.name != clip_name
        for fo in face_objs:
            if fo.data.shape_keys and fo.data.shape_keys.animation_data:
                for tr in fo.data.shape_keys.animation_data.nla_tracks:
                    tr.mute = tr.name != clip_name
        scene.frame_set(frame)
        p = render_shot(f"_anim_{clip_name}.png", cloc, ctarg, (520, 620), 55.0)
        anim_tiles.append((clip_name, p))
    _combine_grid(anim_tiles, os.path.join(renders_dir, "preview_animations.png"), cols=4)

    # Restore NLA unmuted cleanly before saving final blend/glb
    for tr in (arm_obj.animation_data.nla_tracks if arm_obj.animation_data else []):
        tr.mute = False
    for fo in face_objs:
        if fo.data.shape_keys and fo.data.shape_keys.animation_data:
            for tr in fo.data.shape_keys.animation_data.nla_tracks:
                tr.mute = False
    scene.frame_set(1)
