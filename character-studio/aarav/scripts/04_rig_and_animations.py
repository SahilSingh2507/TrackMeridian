"""
Phase 1A — Aarav Production Humanoid Armature, Smooth Skinning & 7 Animation Clips
Builds Aarav_Armature with spine, neck/head, clavicles, arms, 5-finger hands, and legs,
assigns deterministic smooth normalized skin weights across all meshes, and authors
7 reusable Animation Actions + NLA tracks: Idle, Walking, Running, Talking, Listening,
Thinking, Smiling.
"""

import math
import bpy
from mathutils import Euler, Vector


def _smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a + 1e-8)))
    return t * t * (3.0 - 2.0 * t)


def _dist_to_seg(p: Vector, a: Vector, b: Vector) -> float:
    ab = b - a
    ap = p - a
    d2 = ab.length_squared
    if d2 < 1e-9:
        return ap.length
    t = max(0.0, min(1.0, ap.dot(ab) / d2))
    return (p - (a + ab * t)).length


def create_aarav_armature() -> bpy.types.Object:
    """Create full humanoid skeleton aligned cleanly to Aarav's proportions."""
    arm_data = bpy.data.armatures.new("Aarav_Rig_Data")
    arm_obj = bpy.data.objects.new("Aarav_Rig", arm_data)
    bpy.context.collection.objects.link(arm_obj)

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(
        name: str,
        head,
        tail,
        parent_name: str | None = None,
        connected: bool = False,
        roll_axis=(0.0, -1.0, 0.0),
    ):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connected
        b.align_roll(Vector(roll_axis))
        return b

    # Core Spine & Head (aligned cleanly to shorter natural neck & z=1.592 head center)
    add_bone("Hips", (0.0, 0.010, 0.895), (0.0, 0.010, 1.035))
    add_bone("Spine", (0.0, 0.010, 1.035), (0.0, 0.010, 1.225), "Hips", True)
    add_bone("Chest", (0.0, 0.010, 1.225), (0.0, 0.004, 1.405), "Spine", True)
    add_bone("Neck", (0.0, 0.004, 1.405), (0.0, -0.003, 1.500), "Chest", True)
    add_bone("Head", (0.0, -0.003, 1.500), (0.0, -0.003, 1.720), "Neck", True)

    # Arms + 5-Finger Chains
    for suffix, side in (("L", 1.0), ("R", -1.0)):
        add_bone(f"Shoulder.{suffix}", (side * 0.055, 0.008, 1.385), (side * 0.190, 0.014, 1.402), "Chest", False)
        add_bone(f"UpperArm.{suffix}", (side * 0.190, 0.014, 1.402), (side * 0.232, 0.025, 1.135), f"Shoulder.{suffix}", True)
        add_bone(f"Forearm.{suffix}", (side * 0.232, 0.025, 1.135), (side * 0.258, -0.008, 0.885), f"UpperArm.{suffix}", True)
        add_bone(f"Hand.{suffix}", (side * 0.258, -0.008, 0.885), (side * 0.266, -0.018, 0.790), f"Forearm.{suffix}", True)

        wr = Vector((side * 0.258, -0.008, 0.885))
        palm_mid = wr + Vector((side * 0.006, -0.006, -0.048))
        knuckle = wr + Vector((side * 0.008, -0.010, -0.088))

        # Thumb chain
        th_base = palm_mid + Vector((-side * 0.008, -0.028, -0.008))
        th_dir = Vector((-side * 0.35, -0.62, -0.70)).normalized()
        add_bone(f"Thumb1.{suffix}", th_base, th_base + th_dir * 0.026, f"Hand.{suffix}", False)
        add_bone(f"Thumb2.{suffix}", th_base + th_dir * 0.026, th_base + th_dir * 0.062, f"Thumb1.{suffix}", True)

        # Fingers
        f_specs = [
            ("Index", -0.027, 0.032, 0.038),
            ("Middle", -0.009, 0.035, 0.041),
            ("Ring", 0.010, 0.032, 0.038),
            ("Pinky", 0.027, 0.025, 0.032),
        ]
        down_dir = Vector((side * 0.04, -0.10, -1.0)).normalized()
        for fname, y_off, l1, l2 in f_specs:
            f0 = knuckle + Vector((0.0, y_off, 0.0))
            f1 = f0 + down_dir * l1
            f2 = f1 + down_dir * l2
            add_bone(f"{fname}1.{suffix}", f0, f1, f"Hand.{suffix}", False)
            add_bone(f"{fname}2.{suffix}", f1, f2, f"{fname}1.{suffix}", True)

    # Legs + Feet + Toes
    for suffix, side in (("L", 1.0), ("R", -1.0)):
        add_bone(f"Thigh.{suffix}", (side * 0.092, 0.006, 0.895), (side * 0.096, -0.008, 0.485), "Hips", False, (0.0, -1.0, 0.0))
        add_bone(f"Shin.{suffix}", (side * 0.096, -0.008, 0.485), (side * 0.102, 0.012, 0.132), f"Thigh.{suffix}", True, (0.0, 1.0, 0.0))
        add_bone(f"Foot.{suffix}", (side * 0.102, 0.012, 0.132), (side * 0.104, -0.095, 0.032), f"Shin.{suffix}", True, (0.0, 0.0, 1.0))
        add_bone(f"Toe.{suffix}", (side * 0.104, -0.095, 0.032), (side * 0.104, -0.172, 0.022), f"Foot.{suffix}", True, (0.0, 0.0, 1.0))

    bpy.ops.object.mode_set(mode="OBJECT")

    # Use Quaternion rotations cleanly for smooth slerp animation across joints
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    return arm_obj


def _bind_object_with_weights(
    obj: bpy.types.Object,
    arm_obj: bpy.types.Object,
    weight_fn,
):
    """Attach Armature modifier above Subsurf and assign clean normalized vertex weights."""
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    # Move Armature above Subsurf so skeletal bends subdivide smoothly
    if len(obj.modifiers) > 1:
        bpy.context.view_layer.objects.active = obj
        while obj.modifiers[0].name != mod.name:
            bpy.ops.object.modifier_move_up(modifier=mod.name)

    bone_names = [b.name for b in arm_obj.data.bones]
    vgroups = {name: obj.vertex_groups.new(name=name) for name in bone_names}

    # Build quick edit-bone world segment lookup
    bone_segs = {
        b.name: (b.head_local.copy(), b.tail_local.copy())
        for b in arm_obj.data.bones
    }

    for v in obj.data.vertices:
        try:
            weights = weight_fn(v.co, bone_segs, v.index)
        except TypeError:
            weights = weight_fn(v.co, bone_segs)
        total = sum(weights.values())
        if total <= 1e-8:
            vgroups["Chest"].add([v.index], 1.0, "REPLACE")
        else:
            for bname, w in weights.items():
                nw = w / total
                if nw > 0.002 and bname in vgroups:
                    vgroups[bname].add([v.index], nw, "REPLACE")


def bind_aarav_meshes(arm_obj: bpy.types.Object, all_objs: dict[str, bpy.types.Object]):
    """Bind all anatomical, hair, clothing, and accessory meshes cleanly to Aarav_Rig."""

    # 1. Head / Eyes / Ears / Eyelids / Brows / Hair
    def head_weights(co: Vector, _segs):
        if co.z >= 1.498:
            return {"Head": 1.0}
        t = _smoothstep(1.455, 1.498, co.z)
        return {"Head": t, "Neck": 1.0 - t}

    for key in ("head", "ears", "eyes", "eyelids", "brows", "hair"):
        _bind_object_with_weights(all_objs[key], arm_obj, head_weights)

    # 2. Visible Skin (Neck, Chest bridge, Forearms, Hands, 5 Fingers)
    def body_skin_weights(co: Vector, segs):
        if abs(co.x) < 0.145 and co.z > 1.25:
            if co.z < 1.415:
                t = _smoothstep(1.36, 1.415, co.z)
                return {"Neck": t, "Chest": 1.0 - t}
            elif co.z < 1.495:
                t = _smoothstep(1.415, 1.495, co.z)
                return {"Neck": 1.0, "Head": t * 0.25}
            return {"Head": 0.9, "Neck": 0.1}

        suffix = "L" if co.x >= 0 else "R"
        arm_bones = [
            f"UpperArm.{suffix}",
            f"Forearm.{suffix}",
            f"Hand.{suffix}",
            f"Thumb1.{suffix}", f"Thumb2.{suffix}",
            f"Index1.{suffix}", f"Index2.{suffix}",
            f"Middle1.{suffix}", f"Middle2.{suffix}",
            f"Ring1.{suffix}", f"Ring2.{suffix}",
            f"Pinky1.{suffix}", f"Pinky2.{suffix}",
        ]
        # Above wrist -> smoothly blend UpperArm -> Forearm -> Hand
        if co.z >= 0.885:
            candidates = [f"Shoulder.{suffix}", f"UpperArm.{suffix}", f"Forearm.{suffix}", f"Hand.{suffix}"]
        elif co.z >= 0.800:
            # Palm region -> mostly Hand, subtle blend near knuckle line
            candidates = [f"Forearm.{suffix}", f"Hand.{suffix}"]
        else:
            # Individual fingers region -> sharpest distance to finger phalanx
            candidates = arm_bones[2:]

        w = {}
        for bn in candidates:
            a, b = segs[bn]
            d = _dist_to_seg(co, a, b)
            sharpness = 0.008 if ("1." in bn or "2." in bn) else 0.045
            w[bn] = math.exp(-(d * d) / (2.0 * sharpness * sharpness))
        return w

    _bind_object_with_weights(all_objs["body_skin"], arm_obj, body_skin_weights)

    # 3. Hoodie & Open Navy Jacket (exact torso vs sleeve vertex separation — zero hem stretching!)
    def make_garment_weights(garment_obj: bpy.types.Object):
        sleeve_start = int(garment_obj.get("sleeve_vert_start", 10**9))

        def garment_weights(co: Vector, segs, v_index: int = 0):
            suffix = "L" if co.x >= 0 else "R"
            if v_index >= sleeve_start:
                sh_t = _smoothstep(0.140, 0.195, abs(co.x))
                candidates = [f"Shoulder.{suffix}", f"UpperArm.{suffix}", f"Forearm.{suffix}", f"Hand.{suffix}"]
                w = {}
                for bn in candidates:
                    a, b = segs[bn]
                    d = _dist_to_seg(co, a, b)
                    w[bn] = math.exp(-(d * d) / (2.0 * 0.055 * 0.055))
                if sh_t < 0.99:
                    w["Chest"] = (1.0 - sh_t) * max(w.values())
                return w

            if co.z >= 1.44:
                t_neck = _smoothstep(1.44, 1.52, co.z)
                return {"Chest": 1.0 - t_neck * 0.45, "Neck": t_neck * 0.45}
            elif co.z >= 1.225:
                t = _smoothstep(1.225, 1.38, co.z)
                return {"Chest": t, "Spine": 1.0 - t}
            elif co.z >= 1.035:
                t = _smoothstep(1.035, 1.20, co.z)
                return {"Spine": t, "Hips": 1.0 - t}
            else:
                t = _smoothstep(0.92, 1.035, co.z)
                return {"Hips": 1.0 - t * 0.35, "Spine": t * 0.35}

        return garment_weights

    _bind_object_with_weights(all_objs["hoodie"], arm_obj, make_garment_weights(all_objs["hoodie"]))
    _bind_object_with_weights(all_objs["jacket"], arm_obj, make_garment_weights(all_objs["jacket"]))

    # 4. Chest Accessories (Crest, Headphones, Backpack)
    _bind_object_with_weights(all_objs["crest"], arm_obj, lambda _co, _s: {"Chest": 1.0})
    _bind_object_with_weights(
        all_objs["headphones"],
        arm_obj,
        lambda co, _s: {"Chest": 0.72, "Neck": 0.28} if co.y > 0.0 else {"Chest": 0.9, "Neck": 0.1},
    )
    _bind_object_with_weights(
        all_objs["backpack"],
        arm_obj,
        lambda co, _s: {"Chest": 1.0} if co.z >= 1.15 else {"Chest": 0.65, "Spine": 0.35},
    )

    # 5. Olive Cargo Trousers
    def trousers_weights(co: Vector, _segs):
        suffix = "L" if co.x >= 0 else "R"
        if co.z >= 0.885:
            t_th = _smoothstep(0.93, 0.875, co.z)
            return {"Hips": 1.0 - t_th * 0.35, f"Thigh.{suffix}": t_th * 0.35}
        elif co.z >= 0.485:
            t_kn = _smoothstep(0.56, 0.42, co.z)
            return {f"Thigh.{suffix}": 1.0 - t_kn * 0.5, f"Shin.{suffix}": t_kn * 0.5}
        else:
            t_sh = _smoothstep(0.54, 0.44, co.z)
            return {f"Shin.{suffix}": t_sh, f"Thigh.{suffix}": 1.0 - t_sh}

    _bind_object_with_weights(all_objs["trousers"], arm_obj, trousers_weights)

    # 6. Chunky Cream Sneakers
    def sneaker_weights(co: Vector, _segs):
        suffix = "L" if co.x >= 0 else "R"
        if co.y < -0.095:
            t = _smoothstep(-0.085, -0.125, co.y)
            return {f"Toe.{suffix}": t, f"Foot.{suffix}": 1.0 - t}
        return {f"Foot.{suffix}": 1.0}

    _bind_object_with_weights(all_objs["sneakers"], arm_obj, sneaker_weights)


def _deg(x: float, y: float, z: float) -> Euler:
    return Euler((math.radians(x), math.radians(y), math.radians(z)), "XYZ")


def author_animation_clips(arm_obj: bpy.types.Object, face_objs: list[bpy.types.Object]):
    """
    Create 7 genuine reusable skeletal + facial animation clips:
    Idle, Walking, Running, Talking, Listening, Thinking, Smiling.
    Each clip is pushed onto NLA tracks across Armature & Shape-Key targets so
    glTF/GLB exporter bundles all 7 multi-target animations cleanly.
    """
    bpy.context.scene.render.fps = 30

    def reset_pose_and_keys():
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
        for fo in face_objs:
            if fo.data.shape_keys:
                for kb in fo.data.shape_keys.key_blocks:
                    if kb.name != "Basis":
                        kb.value = 0.0

    def set_shape(name: str, val: float, frame: int):
        for fo in face_objs:
            if fo.data.shape_keys and name in fo.data.shape_keys.key_blocks:
                kb = fo.data.shape_keys.key_blocks[name]
                kb.value = val
                kb.keyframe_insert(data_path="value", frame=frame)

    def key_bone(bname: str, frame: int, rot_deg=None, loc=None):
        pb = arm_obj.pose.bones.get(bname)
        if not pb:
            return
        if rot_deg is not None:
            pb.rotation_euler = _deg(*rot_deg)
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if loc is not None:
            pb.location = Vector(loc)
            pb.keyframe_insert(data_path="location", frame=frame)

    def record_clip(clip_name: str, start_f: int, end_f: int, step_f: int, pose_callback):
        reset_pose_and_keys()
        # Clear active actions so each clip records cleanly
        if arm_obj.animation_data:
            arm_obj.animation_data.action = None
        for fo in face_objs:
            if fo.data.shape_keys and fo.data.shape_keys.animation_data:
                fo.data.shape_keys.animation_data.action = None

        for f in range(start_f, end_f + 1, step_f):
            t = (f - start_f) / max(1, (end_f - start_f))
            pose_callback(f, t)

        # Stash Armature action onto matching NLA track
        if arm_obj.animation_data and arm_obj.animation_data.action:
            act = arm_obj.animation_data.action
            act.name = f"{clip_name}_Rig"
            track = arm_obj.animation_data.nla_tracks.new()
            track.name = clip_name
            strip = track.strips.new(clip_name, start_f, act)
            strip.name = clip_name
            arm_obj.animation_data.action = None

        # Stash synchronized facial shape-key actions onto matching NLA tracks
        for fo in face_objs:
            sk = fo.data.shape_keys
            if sk and sk.animation_data and sk.animation_data.action:
                s_act = sk.animation_data.action
                s_act.name = f"{clip_name}_{fo.name}_Keys"
                s_track = sk.animation_data.nla_tracks.new()
                s_track.name = clip_name
                s_strip = s_track.strips.new(clip_name, start_f, s_act)
                s_strip.name = clip_name
                sk.animation_data.action = None

    # Ensure animation data containers exist
    arm_obj.animation_data_create()
    for fo in face_objs:
        if fo.data.shape_keys:
            fo.data.shape_keys.animation_data_create()

    # 1. IDLE (120 frames, 4.0s loop: breathing, subtle weight shift, relaxed hands, natural blink)
    def anim_idle(f: int, t: float):
        a = t * math.pi * 2.0
        breath = math.sin(a)
        shift = math.sin(a * 0.5)
        key_bone("Hips", f, (0.0, 0.0, shift * 2.2), (shift * 0.008, 0.0, breath * 0.004))
        key_bone("Spine", f, (-breath * 1.4, shift * 1.0, 0.0))
        key_bone("Chest", f, (breath * 1.8, 0.0, -shift * 1.8))
        key_bone("Neck", f, (-breath * 0.8, 0.0, 0.0))
        key_bone("Head", f, (-1.5 + math.sin(a) * 1.8, math.sin(a) * 3.5, shift * 2.0))
        key_bone("UpperArm.L", f, (2.0 + breath * 1.2, 0.0, -5.0))
        key_bone("Forearm.L", f, (12.0, 0.0, 0.0))
        key_bone("UpperArm.R", f, (2.0 - breath * 1.2, 0.0, 5.0))
        key_bone("Forearm.R", f, (14.0, 0.0, 0.0))
        for s in ("L", "R"):
            for fn in ("Index1", "Middle1", "Ring1", "Pinky1"):
                key_bone(f"{fn}.{s}", f, (14.0, 0.0, 0.0))
        blink = 1.0 if 0.58 <= t <= 0.64 else 0.0
        set_shape("Blink_L", blink, f)
        set_shape("Blink_R", blink, f)
        set_shape("Listening", 0.35, f)

    # 2. WALKING (36 frames, 1.2s loop: natural opposite arm-leg stride & pelvic counter-twist)
    def anim_walking(f: int, t: float):
        a = t * math.pi * 2.0
        sw = math.sin(a)
        cw = math.cos(a)
        bounce = abs(math.sin(a)) * 0.024
        key_bone("Hips", f, (2.5, sw * 2.2, sw * 5.0), (0.0, 0.0, bounce - 0.012))
        key_bone("Spine", f, (2.0, -sw * 1.5, -sw * 3.5))
        key_bone("Chest", f, (3.0, -sw * 1.2, -sw * 4.5))
        key_bone("Head", f, (-3.5, sw * 1.5, sw * 2.5))

        # Left leg leads when sw > 0
        key_bone("Thigh.L", f, (sw * 24.0, 0.0, 0.0))
        key_bone("Shin.L", f, (max(2.0, -cw * 32.0 + 10.0), 0.0, 0.0))
        key_bone("Foot.L", f, (sw * -12.0, 0.0, 0.0))
        key_bone("Thigh.R", f, (-sw * 24.0, 0.0, 0.0))
        key_bone("Shin.R", f, (max(2.0, cw * 32.0 + 10.0), 0.0, 0.0))
        key_bone("Foot.R", f, (-sw * -12.0, 0.0, 0.0))

        # Counter-swinging arms
        key_bone("UpperArm.L", f, (-sw * 20.0, 0.0, -4.0))
        key_bone("Forearm.L", f, (16.0 + max(0.0, -sw) * 14.0, 0.0, 0.0))
        key_bone("UpperArm.R", f, (sw * 20.0, 0.0, 4.0))
        key_bone("Forearm.R", f, (16.0 + max(0.0, sw) * 14.0, 0.0, 0.0))
        set_shape("Confident", 0.45, f)

    # 3. RUNNING (24 frames, 0.8s loop: dynamic athletic forward drive)
    def anim_running(f: int, t: float):
        a = t * math.pi * 2.0
        sw = math.sin(a)
        cw = math.cos(a)
        bounce = abs(math.sin(a)) * 0.045
        key_bone("Hips", f, (10.0, sw * 3.0, sw * 7.5), (0.0, 0.0, bounce - 0.028))
        key_bone("Spine", f, (8.0, 0.0, -sw * 5.0))
        key_bone("Chest", f, (6.0, 0.0, -sw * 6.5))
        key_bone("Head", f, (-14.0, 0.0, sw * 2.0))

        key_bone("Thigh.L", f, (sw * 42.0 + 6.0, 0.0, 0.0))
        key_bone("Shin.L", f, (max(8.0, -cw * 58.0 + 28.0), 0.0, 0.0))
        key_bone("Foot.L", f, (sw * -18.0, 0.0, 0.0))
        key_bone("Thigh.R", f, (-sw * 42.0 + 6.0, 0.0, 0.0))
        key_bone("Shin.R", f, (max(8.0, cw * 58.0 + 28.0), 0.0, 0.0))
        key_bone("Foot.R", f, (-sw * -18.0, 0.0, 0.0))

        # Bent driving elbows
        key_bone("UpperArm.L", f, (-sw * 38.0 - 6.0, 0.0, -6.0))
        key_bone("Forearm.L", f, (68.0, 0.0, 0.0))
        key_bone("UpperArm.R", f, (sw * 38.0 - 6.0, 0.0, 6.0))
        key_bone("Forearm.R", f, (68.0, 0.0, 0.0))
        set_shape("Confident", 0.55, f)

    # 4. TALKING (90 frames, 3.0s: friendly open hand gestures + jaw syllables + brow emphasis)
    def anim_talking(f: int, t: float):
        a = t * math.pi * 2.0
        g1 = math.sin(a * 2.0)
        g2 = math.cos(a * 3.0)
        speak = max(0.0, (math.sin(a * 7.0) + 0.3) * 0.72)
        key_bone("Hips", f, (0.0, 0.0, g1 * 2.5), (0.0, 0.0, 0.0))
        key_bone("Chest", f, (1.5, g1 * 2.0, -g1 * 3.0))
        key_bone("Head", f, (-2.0 + g2 * 3.5, g1 * 5.0, g2 * 4.0))

        # Both hands raised mid-torso in welcoming conversational gesture
        key_bone("UpperArm.L", f, (26.0 + g1 * 8.0, 8.0, -14.0))
        key_bone("Forearm.L", f, (62.0 + g2 * 10.0, -15.0, 10.0))
        key_bone("Hand.L", f, (-10.0, -24.0, 12.0))
        key_bone("UpperArm.R", f, (22.0 - g1 * 8.0, -8.0, 14.0))
        key_bone("Forearm.R", f, (56.0 - g2 * 9.0, 15.0, -10.0))
        key_bone("Hand.R", f, (-8.0, 22.0, -12.0))

        set_shape("Speaking_A", speak, f)
        set_shape("Smile", 0.35, f)

    # 5. LISTENING (90 frames, 3.0s: attentive tilt, gentle affirmation nods)
    def anim_listening(f: int, t: float):
        a = t * math.pi * 2.0
        nod = math.sin(a * 2.0)
        key_bone("Chest", f, (2.5, -2.0, 3.0))
        key_bone("Head", f, (3.0 + max(0.0, nod) * 4.5, -6.5, -5.0))
        key_bone("UpperArm.L", f, (4.0, 0.0, -5.0))
        key_bone("Forearm.L", f, (18.0, 0.0, 0.0))
        key_bone("UpperArm.R", f, (6.0, 0.0, 6.0))
        key_bone("Forearm.R", f, (22.0, 0.0, 0.0))
        set_shape("Listening", 0.85, f)
        blink = 1.0 if 0.45 <= t <= 0.51 else 0.0
        set_shape("Blink_L", blink, f)
        set_shape("Blink_R", blink, f)

    # 6. THINKING (90 frames, 3.0s: right hand raised thoughtfully near chin, curious upward gaze)
    def anim_thinking(f: int, t: float):
        a = t * math.pi * 2.0
        hold = _smoothstep(0.0, 0.22, t) * (1.0 - _smoothstep(0.78, 1.0, t))
        sub = math.sin(a) * 1.8
        key_bone("Chest", f, (-2.0 * hold, 3.0 * hold, 4.0 * hold))
        key_bone("Head", f, (-7.0 * hold + sub, 7.0 * hold, -5.0 * hold))
        key_bone("UpperArm.R", f, (48.0 * hold, -26.0 * hold, 18.0 * hold))
        key_bone("Forearm.R", f, (104.0 * hold, 16.0 * hold, -18.0 * hold))
        key_bone("Hand.R", f, (14.0 * hold, 0.0, 0.0))
        key_bone("Index1.R", f, (18.0 * hold, 0.0, 0.0))
        key_bone("Middle1.R", f, (52.0 * hold, 0.0, 0.0))
        key_bone("Ring1.R", f, (62.0 * hold, 0.0, 0.0))
        key_bone("Pinky1.R", f, (65.0 * hold, 0.0, 0.0))
        key_bone("UpperArm.L", f, (3.0, 0.0, -5.0))
        key_bone("Forearm.L", f, (14.0, 0.0, 0.0))
        set_shape("Thinking", 0.90 * hold, f)

    # 7. SMILING (60 frames, 2.0s: warm smile + friendly shoulder openness)
    def anim_smiling(f: int, t: float):
        a = t * math.pi * 2.0
        env = math.sin(a * 0.5)
        key_bone("Chest", f, (-2.0 * env, 0.0, 2.0 * env))
        key_bone("Head", f, (-2.5 * env, -3.5 * env, 4.0 * env))
        key_bone("UpperArm.L", f, (5.0, 0.0, -7.0))
        key_bone("Forearm.L", f, (16.0, 0.0, 0.0))
        key_bone("UpperArm.R", f, (5.0, 0.0, 7.0))
        key_bone("Forearm.R", f, (16.0, 0.0, 0.0))
        set_shape("Smile", 0.95 * env, f)
        set_shape("Confident", 0.35 * env, f)

    record_clip("Idle", 1, 120, 12, anim_idle)
    record_clip("Walking", 1, 36, 4, anim_walking)
    record_clip("Running", 1, 24, 3, anim_running)
    record_clip("Talking", 1, 90, 5, anim_talking)
    record_clip("Listening", 1, 90, 10, anim_listening)
    record_clip("Thinking", 1, 90, 9, anim_thinking)
    record_clip("Smiling", 1, 60, 6, anim_smiling)

    reset_pose_and_keys()
