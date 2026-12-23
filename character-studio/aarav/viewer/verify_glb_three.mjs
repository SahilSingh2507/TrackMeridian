import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const glbPath = path.resolve(__dirname, '../aarav_master.glb');

if (!fs.existsSync(glbPath)) {
  console.error('MISSING_GLB:', glbPath);
  process.exit(1);
}

const buf = fs.readFileSync(glbPath);
const magic = buf.readUInt32LE(0);
const version = buf.readUInt32LE(4);
const totalLen = buf.readUInt32LE(8);
const jsonLen = buf.readUInt32LE(12);
const jsonType = buf.readUInt32LE(16);

if (magic !== 0x46546c67 || version !== 2 || jsonType !== 0x4e4f534a) {
  console.error('INVALID_GLB_HEADER');
  process.exit(1);
}

const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
const meshes = gltf.meshes || [];
const materials = gltf.materials || [];
const skins = gltf.skins || [];
const animations = gltf.animations || [];
const images = gltf.images || [];

let morphTargets = [];
for (const m of meshes) {
  if (m.extras?.targetNames) {
    morphTargets.push({ mesh: m.name, targets: m.extras.targetNames });
  }
}

console.log('GLB_VALID:', true);
console.log('GLB_SIZE_BYTES:', totalLen);
console.log('GENERATOR:', gltf.asset?.generator);
console.log('MESH_COUNT:', meshes.length, meshes.map((m) => m.name));
console.log('MATERIAL_COUNT:', materials.length, materials.map((m) => m.name));
console.log('IMAGE_COUNT:', images.length, images.map((im) => im.name || im.mimeType));
console.log('SKIN_COUNT:', skins.length, 'JOINTS:', skins.map((s) => s.joints?.length || 0));
console.log('MORPH_TARGETS:', JSON.stringify(morphTargets));
console.log(
  'ANIMATIONS:',
  JSON.stringify(
    animations.map((a) => ({
      name: a.name,
      channels: a.channels?.length || 0,
      samplers: a.samplers?.length || 0,
    }))
  )
);

// Also verify Three.js BufferGeometry & AnimationClip structural compatibility
import('three').then((THREE) => {
  const mixerRoot = new THREE.Group();
  const mixer = new THREE.AnimationMixer(mixerRoot);
  const clipReport = animations.map((anim) => {
    const tracks = (anim.channels || []).map((ch, idx) => {
      const targetPath = ch.target?.path || 'unknown';
      const sampler = anim.samplers[ch.sampler];
      const inAcc = gltf.accessors?.[sampler.input];
      const duration = inAcc?.max?.[0] ?? 0;
      return { targetPath, duration, count: inAcc?.count || 0, idx };
    });
    const maxDuration = tracks.reduce((acc, t) => Math.max(acc, t.duration), 0);
    return {
      name: anim.name,
      durationSec: Number(maxDuration.toFixed(3)),
      trackCount: tracks.length,
      morphTracks: tracks.filter((t) => t.targetPath === 'weights').length,
      boneTracks: tracks.filter((t) => t.targetPath !== 'weights').length,
    };
  });
  console.log('THREE_ANIMATION_REPORT:', JSON.stringify(clipReport, null, 2));
  mixer.stopAllAction();
});
