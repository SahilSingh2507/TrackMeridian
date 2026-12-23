"""
Phase 1A — High-Resolution Cycles Metal Look-Dev Render for Aarav Face & Hair Close-Ups
Renders dedicated 1120x1120 front-3/4 portrait and angled 3/4 portrait with
real Cycles Random-Walk SSS, refractive glass cornea catchlights, and cinematic lighting.
"""

import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
WORKSPACE_DIR = os.path.dirname(SCRIPT_DIR)
TEX_DIR = os.path.join(WORKSPACE_DIR, "textures")
RENDERS_DIR = os.path.join(WORKSPACE_DIR, "renders")

if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

mod_mats = __import__("01_materials_and_textures")
mod_anat = __import__("02_mesh_anatomy_head_face")
mod_outfit = __import__("03_hair_and_outfit")


def setup_cycles_metal(samples: int = 96):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.transparent_max_bounces = 4

    scene.render.resolution_x = 1024
    scene.render.resolution_y = 1024
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"

    # Deep warm-charcoal cinema backdrop
    world = bpy.data.worlds.new("LookDevWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.045, 0.052, 0.068, 1.0)
        bg.inputs["Strength"].default_value = 0.55


def setup_portrait_lights():
    scene = bpy.context.scene

    def add_area(name: str, loc, target, energy: float, size: float, color):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - lo.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)
        return lo

    face_target = (0.0, -0.06, 1.59)
    # 1. Warm Cinematic Rembrandt Key (sculpts cheekbones, nose & lips)
    add_area("KeyLight", (-1.15, -1.35, 2.08), face_target, 145.0, 1.45, (1.0, 0.92, 0.84))
    # 2. Cool Sky Shadow Fill (preserves rich shadow contrast)
    add_area("CoolFill", (1.65, -1.15, 1.55), face_target, 32.0, 2.4, (0.76, 0.86, 1.0))
    # 3. Controlled Hair & Jawline Rim Kicker (prevents gray hair washout!)
    add_area("HairRim", (0.75, 1.15, 2.05), (0.0, 0.0, 1.62), 85.0, 0.95, (1.0, 0.94, 0.85))
    # 4. Left-Edge Subtle Cheek Rim
    add_area("SideRim", (-1.05, 0.85, 1.68), face_target, 42.0, 0.9, (0.85, 0.92, 1.0))
    # 5. Soft Eye Cornea Specular Catchlight Card
    add_area("EyeCatchlight", (-0.34, -0.78, 1.76), (0.0, -0.082, 1.596), 14.0, 0.18, (1.0, 0.98, 0.95))


def main():
    os.makedirs(RENDERS_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)

    print("STEP_1_MATS", flush=True)
    mats = mod_mats.build_material_library(TEX_DIR)
    print("STEP_2_ANAT", flush=True)
    anat_objs = mod_anat.build_aarav_anatomy(mats)
    print("STEP_3_OUTFIT_HAIR", flush=True)
    outfit_objs = mod_outfit.build_aarav_hair_and_outfit(mats)

    for key_obj in (anat_objs["head"], anat_objs["eyelids"], anat_objs["brows"]):
        if key_obj.data.shape_keys and "Listening" in key_obj.data.shape_keys.key_blocks:
            key_obj.data.shape_keys.key_blocks["Listening"].value = 0.45

    print("STEP_4_CYCLES_SETUP", flush=True)
    setup_cycles_metal(samples=48)
    setup_portrait_lights()

    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("PortraitCam")
    cam_data.lens = 85.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = 0.56
    cam_data.dof.aperture_fstop = 4.0
    cam_obj = bpy.data.objects.new("PortraitCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def render_portrait(filename: str, loc, target):
        cam_obj.location = Vector(loc)
        cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
        cam_data.dof.focus_distance = (Vector((0.0, -0.082, 1.596)) - cam_obj.location).length
        out = os.path.join(RENDERS_DIR, filename)
        scene.render.filepath = out
        bpy.ops.render.render(write_still=True)

    print("STEP_5_RENDER_1", flush=True)
    render_portrait("preview_face_closeup_v2.png", (-0.17, -0.62, 1.605), (0.0, -0.03, 1.586))
    print("STEP_6_RENDER_2", flush=True)
    render_portrait("preview_face_angle_v2.png", (-0.42, -0.52, 1.615), (0.0, -0.01, 1.586))

    print("LOOKDEV_FACE_RENDERS_COMPLETE", flush=True)


if __name__ == "__main__":
    main()
