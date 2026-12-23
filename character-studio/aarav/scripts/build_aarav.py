"""
Master Blender 5.3.1 Orchestrator — Phase 1A: Aarav Master Character
Executes material creation, anatomical sculpted head/eyes/hands, layered hair & outfit,
humanoid skeletal rigging, 7 NLA animation clips, .blend save, multi-clip .glb export,
and full visual studio renders.
"""

import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
WORKSPACE_DIR = os.path.dirname(SCRIPT_DIR)
TEX_DIR = os.path.join(WORKSPACE_DIR, "textures")
RENDERS_DIR = os.path.join(WORKSPACE_DIR, "renders")

if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

mod_mats = __import__("01_materials_and_textures")
mod_anat = __import__("02_mesh_anatomy_head_face")
mod_outfit = __import__("03_hair_and_outfit")
mod_rig = __import__("04_rig_and_animations")
mod_render = __import__("05_render_and_export")


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    mats = mod_mats.build_material_library(TEX_DIR)
    anat_objs = mod_anat.build_aarav_anatomy(mats)
    outfit_objs = mod_outfit.build_aarav_hair_and_outfit(mats)

    all_char_objs = {**anat_objs, **outfit_objs}
    face_objs = [anat_objs["head"], anat_objs["eyelids"], anat_objs["brows"]]

    arm_obj = mod_rig.create_aarav_armature()
    mod_rig.bind_aarav_meshes(arm_obj, all_char_objs)
    mod_rig.author_animation_clips(arm_obj, face_objs)

    cam_obj = mod_render.setup_studio_environment()
    mod_render.render_all_previews(RENDERS_DIR, cam_obj, arm_obj, face_objs)
    blend_path, glb_path = mod_render.save_and_export(WORKSPACE_DIR, arm_obj, list(all_char_objs.values()))

    # Geometry & Rig summary telemetry for technical report verification
    total_verts = sum(len(o.data.vertices) for o in all_char_objs.values())
    total_polys = sum(len(o.data.polygons) for o in all_char_objs.values())
    print("AARAV_BUILD_COMPLETE")
    print("BLEND_PATH:", blend_path, "BYTES:", os.path.getsize(blend_path))
    print("GLB_PATH:", glb_path, "BYTES:", os.path.getsize(glb_path))
    print("TOTAL_BASE_VERTS:", total_verts, "TOTAL_BASE_POLYS:", total_polys)
    print("BONE_COUNT:", len(arm_obj.data.bones))
    print("NLA_TRACKS:", [t.name for t in arm_obj.animation_data.nla_tracks])
    print("SHAPE_KEYS_HEAD:", [k.name for k in anat_objs["head"].data.shape_keys.key_blocks])


if __name__ == "__main__":
    main()
