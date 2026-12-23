# MERIDIAN Phase 1A — Aarav Master Character Technical Report

**Character:** Aarav (Male Lead — Indian University Student)  
**Pipeline:** Blender `5.3.1` (`BLENDER_EEVEE` on Apple M2 Metal GPU) -> Khronos glTF Blender I/O `v5.3.43` -> Three.js `0.176.0`  
**Workspace:** `character-studio/aarav/` (fully isolated from `src/`, `server/`, `public/`, and MERIDIAN application modules)

---

## 1. Deliverables Produced
- Master Blender file: `character-studio/aarav/aarav_master.blend` (`875,080` bytes)
- Exported GLB asset: `character-studio/aarav/aarav_master.glb` (`1,621,784` bytes)
- Standalone Three.js viewer & validator:
  - `character-studio/aarav/viewer/index.html`
  - `character-studio/aarav/viewer/verify_glb_three.mjs`
- Source Python `bpy`/`bmesh` pipeline scripts (`character-studio/aarav/scripts/`):
  - `01_materials_and_textures.py`
  - `02_mesh_anatomy_head_face.py`
  - `03_hair_and_outfit.py`
  - `04_rig_and_animations.py`
  - `05_render_and_export.py`
  - `build_aarav.py`
- Studio Preview Renders (`character-studio/aarav/renders/`):
  - `preview_front.png`, `preview_side.png`, `preview_back.png`, `preview_three_quarter.png`, `preview_full_body.png`
  - `preview_face_closeup.png`, `preview_hair_closeup.png`, `preview_clothing_detail.png`
  - `preview_expressions.png`, `preview_animations.png`

---

## 2. Geometry & Topology Summary
- **Base Mesh Totals:** `15,030` base vertices, `14,933` polygons across **14 meshes** (with non-destructive `Subdivision Surface` modifiers on anatomical, head, and garment surfaces):
  - `Aarav_Head_Mesh`: All-quad subdivided cube-sphere (`0` pole pinching) sculpted analytically with brow ridge, concave orbital eye sockets, cheekbones, dorsal nasal bridge + alar wings, upper/lower lip parting, and tapered jawline/chin.
  - `Aarav_Eyes_Mesh`: Layered 3D eyeballs nested inside orbital sockets with front-projected spherical UVs.
  - `Aarav_Eyelids_Mesh` & `Aarav_Brows_Mesh`: Separate upper/lower skin lid folds, dark upper lash ribbons, and tapered sculpted eyebrows.
  - `Aarav_Ears_Mesh`: Dual sculpted ear shells with helix rim and inner concha concavity.
  - `Aarav_BodySkin_Mesh`: Neck, collarbone bridge, inner arms, wrists, sculpted palms, and **5 individual 3-phalanx fingers per hand** (`Thumb`, `Index`, `Middle`, `Ring`, `Pinky`).
  - `Aarav_Hair_Mesh`: Inner scalp dome plus crescent-beveled tapered NURBS strands forming diagonal tousled wavy bangs, crown lift, temple waves, sideburns, and layered nape locks.
  - Outfit & Accessories: `Aarav_Hoodie_Mesh` (cream hoodie + folded back hood + drawstrings + kangaroo pocket), `Aarav_Jacket_Mesh` (open deep-navy utility jacket with sloped shoulders, zipper edges, and ribbed cuffs), `Aarav_Crest_Mesh` (left-chest `M` emblem), `Aarav_Headphones_Mesh` (matte-black over-ear neck headphones), `Aarav_Backpack_Mesh` (contoured charcoal pack + front zip pocket + shoulder straps), `Aarav_Trousers_Mesh` (olive cargo pants with 3D thigh flap pockets & knee folds), `Aarav_Sneakers_Mesh` (chunky cream sneakers + sculpted sole + laces).

---

## 3. Materials & Packed Textures
- **14 Principled BSDF Materials** + **3 Packed Textures** (`1024×1024` / `512×512`):
  - `Aarav_Face_Skin` + `aarav_face_diffuse.png`: Warm Indian olive-tan skin base with subsurface scattering (`Subsurface Weight = 0.14`), cheekbone/nose warmth, orbital shading, and natural lip line.
  - `Aarav_Eye` + `aarav_eye_diffuse.png`: Dark espresso-to-amber striated iris, limbal ring, deep pupil, sclera falloff, dual painted catchlights, and high clearcoat (`Coat Weight = 0.85`).
  - `Aarav_Hair`: Deep obsidian charcoal (`(0.011, 0.012, 0.017)`), `Roughness = 0.48`, `Anisotropic = 0.42`, `Sheen = 0.22`.
  - Garments (`Aarav_Jacket_Navy`, `Aarav_Hoodie_Cream`, `Aarav_Cargo_Olive`, `Aarav_Backpack_Charcoal`, `Aarav_Sneaker_Cream`, `Aarav_Sneaker_Sole`): Matte woven Principled BSDF shaders using fine isotropic `NoiseTexture` micro-grain bump maps.
  - `Aarav_Meridian_Crest` + `meridian_crest.png`: Crisp `M` + orbital arc emblem with alpha transparency.

---

## 4. Rigging, Shape Keys & Animation Clips
- **Armature (`Aarav_Rig`):** **41 humanoid bones** (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Shoulder.L/R`, `UpperArm.L/R`, `Forearm.L/R`, `Hand.L/R`, `Thumb1..2`, `Index1..2`, `Middle1..2`, `Ring1..2`, `Pinky1..2`, `Thigh.L/R`, `Shin.L/R`, `Foot.L/R`, `Toe.L/R`) with consistent `align_roll` local flexion axes.
- **Skinning:** Deterministic normalized vertex weighting with exact vertex-index separation between garment torso and sleeve regions (preventing hem pulling during arm bends). Note: `glTF` exporter clamps vertex bone influences to top 4 normalized weights (`INFO/WARNING` logged normally on `Aarav_BodySkin_Mesh` shoulder/palm boundaries).
- **Facial Shape Keys:**
  - `Aarav_Head_Mesh`: `Basis`, `Smile`, `Confident`, `Surprised`, `Thinking`, `Listening`, `Speaking_A`
  - `Aarav_Eyelids_Mesh`: `Basis`, `Blink_L`, `Blink_R`, `Smile`, `Confident`, `Surprised`
  - `Aarav_Brows_Mesh`: `Basis`, `Smile`, `Surprised`, `Listening`, `Thinking`, `Confident`
- **7 Multi-Target NLA Animation Clips (`30 fps`, verified in `aarav_master.glb`):**
  1. `Idle` (`3.633s`, `126` tracks: `123` bone + `3` morph)
  2. `Walking` (`1.100s`, `126` tracks: `123` bone + `3` morph)
  3. `Running` (`0.733s`, `126` tracks: `123` bone + `3` morph)
  4. `Talking` (`2.867s`, `126` tracks: `123` bone + `3` morph)
  5. `Listening` (`2.700s`, `126` tracks: `123` bone + `3` morph)
  6. `Thinking` (`2.733s`, `125` tracks: `123` bone + `2` morph)
  7. `Smiling` (`1.833s`, `126` tracks: `123` bone + `3` morph)

---

## 5. Honest Assessment & Current Limitations
1. **Procedural `bmesh` vs. Manual Sculpt-Room Micro-Detail:** Because Aarav was constructed cleanly via deterministic Python `bmesh` + Subdivision Surface modeling rather than manual ZBrush/Blender brush sculpting and hand-retopology, micro-surface details—such as fine nasolabial creases, individual stitched trouser seams, and fine alpha hair-card flyaways—are simplified relative to a hand-sculpted feature film asset.
2. **Mouth Interior for Wide Open Expressions:** `Surprised` and `Speaking_A` shape keys depress the lower lip smoothly, but `Aarav_Head_Mesh` uses a closed continuous mouth relief without a separate inner teeth/tongue cavity, so wide-open vowel poses remain subtle rather than deeply recessed.
3. **Cloth & Hair Dynamics:** Garment folds and backpack straps are baked/skinned onto the humanoid rig rather than using real-time cloth or hair physics sims; a small (~3–4mm) collarbone/neck-ring intersection near the inner backpack strap shoulder arch remains visible at close range on extreme shoulder tilts.
4. **Three.js Verification Scope:** `verify_glb_three.mjs` validated the GLB binary, glTF 2.0 JSON, materials, embedded PNG textures, 41-joint skeleton, morph target names, and all 7 NLA animation clips via Three.js in Node; live browser WebGL OrbitControls rendering of `viewer/index.html` was not executed because headless Chrome is unavailable on this host.
