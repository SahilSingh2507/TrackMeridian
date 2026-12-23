import * as THREE from 'three';

export type AnimeCharacterId = 'aarav' | 'meera' | 'kabir' | 'ananya' | 'rohan' | 'diya';

export type FacialExpression = 'calm' | 'smile' | 'focused' | 'thoughtful' | 'speaking' | 'excited';

export interface AnimeCharacterSpec {
  id: AnimeCharacterId;
  name: string;
  gender: 'male' | 'female';
  skinBase: string;
  skinShadow: string;
  skinWarmth: string;
  hairBase: string;
  hairHighlight: string;
  hairStyle: 'parted' | 'braid' | 'curly' | 'layered' | 'fade' | 'ponytail';
  irisTop: string;
  irisBottom: string;
  lipTint: string;
  outfitTop: string;
  outfitLayer: string;
  outfitPants: string;
  shoeColor: string;
  glasses?: boolean;
  hairPin?: boolean;
  heightScale: number;
  shoulderScale: number;
}

export const ANIME_CAST: Record<AnimeCharacterId, AnimeCharacterSpec> = {
  aarav: {
    id: 'aarav',
    name: 'Aarav',
    gender: 'male',
    skinBase: '#EAC1A6',
    skinShadow: '#C79272',
    skinWarmth: '#E39A84',
    hairBase: '#1C1B22',
    hairHighlight: '#3E3D52',
    hairStyle: 'parted',
    irisTop: '#232030',
    irisBottom: '#5D4838',
    lipTint: '#B97867',
    outfitTop: '#5E6B53', // Muted olive overshirt
    outfitLayer: '#F2EFE6', // Crisp ivory tee
    outfitPants: '#23292D',
    shoeColor: '#EAE6DC',
    heightScale: 1.03,
    shoulderScale: 1.04,
  },
  meera: {
    id: 'meera',
    name: 'Meera',
    gender: 'female',
    skinBase: '#E1AE8C',
    skinShadow: '#BC8262',
    skinWarmth: '#DF8E7A',
    hairBase: '#191820',
    hairHighlight: '#3B394F',
    hairStyle: 'braid',
    irisTop: '#221C29',
    irisBottom: '#78563E',
    lipTint: '#C2746A',
    outfitTop: '#EAE4D7', // Tailored ivory knit cardigan
    outfitLayer: '#627054', // Olive inner mock-neck
    outfitPants: '#272C30',
    shoeColor: '#DDD7CB',
    hairPin: true,
    heightScale: 0.96,
    shoulderScale: 0.92,
  },
  kabir: {
    id: 'kabir',
    name: 'Kabir',
    gender: 'male',
    skinBase: '#BD805B',
    skinShadow: '#935B3B',
    skinWarmth: '#C8725A',
    hairBase: '#18171D',
    hairHighlight: '#363447',
    hairStyle: 'curly',
    irisTop: '#1D1821',
    irisBottom: '#654632',
    lipTint: '#9D5D4E',
    outfitTop: '#3C4E44', // Slate-olive tech jacket
    outfitLayer: '#E5E1D8',
    outfitPants: '#1F2427',
    shoeColor: '#D6D2C9',
    glasses: true,
    heightScale: 1.01,
    shoulderScale: 1.02,
  },
  ananya: {
    id: 'ananya',
    name: 'Ananya',
    gender: 'female',
    skinBase: '#F0CAB1',
    skinShadow: '#CC9A7E',
    skinWarmth: '#E79B8A',
    hairBase: '#271E20',
    hairHighlight: '#543E44',
    hairStyle: 'layered',
    irisTop: '#282338',
    irisBottom: '#6B608B',
    lipTint: '#C97B76',
    outfitTop: '#B9874E', // Warm camel blazer/cardigan
    outfitLayer: '#FAF8F2',
    outfitPants: '#272B2E',
    shoeColor: '#EAE4DA',
    hairPin: true,
    heightScale: 0.95,
    shoulderScale: 0.9,
  },
  rohan: {
    id: 'rohan',
    name: 'Rohan',
    gender: 'male',
    skinBase: '#9F6647',
    skinShadow: '#77452C',
    skinWarmth: '#B45E4A',
    hairBase: '#16161B',
    hairHighlight: '#323548',
    hairStyle: 'fade',
    irisTop: '#181620',
    irisBottom: '#4E392C',
    lipTint: '#8C5045',
    outfitTop: '#3A4D5E', // Deep slate denim/jacket
    outfitLayer: '#EDE8DC',
    outfitPants: '#202428',
    shoeColor: '#E4E0D6',
    heightScale: 1.04,
    shoulderScale: 1.05,
  },
  diya: {
    id: 'diya',
    name: 'Diya',
    gender: 'female',
    skinBase: '#E5B494',
    skinShadow: '#C18769',
    skinWarmth: '#E18F7C',
    hairBase: '#1E1A22',
    hairHighlight: '#453B54',
    hairStyle: 'ponytail',
    irisTop: '#201D2C',
    irisBottom: '#5D6C56',
    lipTint: '#C2716B',
    outfitTop: '#9D5D4C', // Warm terracotta overshirt
    outfitLayer: '#F4F1E8',
    outfitPants: '#25292A',
    shoeColor: '#ECE8DF',
    heightScale: 0.97,
    shoulderScale: 0.92,
  },
};

const faceTextureCache = new Map<string, THREE.CanvasTexture>();
let cachedToonGradient: THREE.DataTexture | null = null;

/**
 * Smooth 4-band anime film cel-shading ramp for crisp yet dimensional shading.
 */
export function getAnimeToonGradient(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  const stops = new Uint8Array([
    132, 132, 144, 255, // Cool ambient shadow band
    182, 180, 186, 255, // Soft mid-shadow transition
    230, 228, 226, 255, // Core lit band
    255, 254, 250, 255, // Crisp highlight edge
  ]);
  const tex = new THREE.DataTexture(stops, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

/**
 * Generates or retrieves a cached high-resolution (1024x512) procedural anime facial texture
 * designed to map cleanly onto the forward-facing (+Z, u = 0.5) sculpted head mesh.
 */
export function getAnimeFaceTexture(
  charId: AnimeCharacterId,
  expression: FacialExpression,
  blink: boolean
): THREE.CanvasTexture {
  const key = `${charId}:${expression}:${blink ? '1' : '0'}`;
  const existing = faceTextureCache.get(key);
  if (existing) return existing;

  const spec = ANIME_CAST[charId];
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallback = new THREE.CanvasTexture(canvas);
    faceTextureCache.set(key, fallback);
    return fallback;
  }

  // Base skin fill with subtle upper-forehead & lower-chin warm tonal transition
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, spec.skinBase);
  baseGrad.addColorStop(0.55, spec.skinBase);
  baseGrad.addColorStop(0.88, spec.skinShadow);
  baseGrad.addColorStop(1, spec.skinShadow);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeY = h * 0.535;
  const eyeOffsetX = w * 0.056;
  const eyeW = w * 0.036;
  const eyeH = h * 0.044;

  // Subtle cheekbone warmth / anime blush
  for (const side of [-1, 1]) {
    const bx = cx + side * (eyeOffsetX + w * 0.008);
    const by = eyeY + h * 0.068;
    const blush = ctx.createRadialGradient(bx, by, 2, bx, by, w * 0.032);
    blush.addColorStop(0, `${spec.skinWarmth}55`);
    blush.addColorStop(1, `${spec.skinWarmth}00`);
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.ellipse(bx, by, w * 0.034, h * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate anime eye helper (expressive, natural proportion — not oversized bug eyes)
  const drawEye = (side: -1 | 1) => {
    const ex = cx + side * eyeOffsetX;

    // Soft upper eyelid crease (futae)
    ctx.strokeStyle = `${spec.skinShadow}B8`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ex - eyeW * 0.85, eyeY - eyeH * 0.92);
    ctx.quadraticCurveTo(ex, eyeY - eyeH * 1.28, ex + eyeW * 0.95, eyeY - eyeH * 0.72);
    ctx.stroke();

    if (blink) {
      // Smooth closed eyelash curve
      ctx.strokeStyle = '#1E1A22';
      ctx.lineWidth = 5.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - eyeW * 0.95, eyeY + 2);
      ctx.quadraticCurveTo(ex, eyeY + 9, ex + eyeW * 0.98, eyeY + 1);
      ctx.stroke();
      return;
    }

    // Sclera (soft warm off-white, slightly shaded at top)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, eyeW * 0.92, eyeH * 0.78, side * -0.06, 0, Math.PI * 2);
    ctx.clip();

    const scleraGrad = ctx.createLinearGradient(0, eyeY - eyeH, 0, eyeY + eyeH);
    scleraGrad.addColorStop(0, '#D9DCE8');
    scleraGrad.addColorStop(0.28, '#FBF9F6');
    scleraGrad.addColorStop(1, '#F6F3EF');
    ctx.fillStyle = scleraGrad;
    ctx.fillRect(ex - eyeW, eyeY - eyeH, eyeW * 2, eyeH * 2);

    // Rich vertical-gradient Iris
    const irisR = eyeH * 0.64;
    const irisGrad = ctx.createLinearGradient(0, eyeY - irisR, 0, eyeY + irisR);
    irisGrad.addColorStop(0, spec.irisTop);
    irisGrad.addColorStop(0.58, spec.irisBottom);
    irisGrad.addColorStop(1, spec.irisBottom);
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 1, irisR * 0.86, irisR * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner iris luminosity ring
    ctx.strokeStyle = 'rgba(255, 240, 215, 0.34)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(ex, eyeY + 4, irisR * 0.62, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Deep pupil
    ctx.fillStyle = '#12101A';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 1, irisR * 0.4, irisR * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid cast shadow inside eye
    ctx.fillStyle = 'rgba(26, 22, 36, 0.24)';
    ctx.fillRect(ex - eyeW, eyeY - eyeH, eyeW * 2, eyeH * 0.52);

    // Dual anime specular catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(
      ex - irisR * 0.34,
      eyeY - irisR * 0.34,
      irisR * 0.28,
      irisR * 0.22,
      -0.3,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ex + irisR * 0.34, eyeY + irisR * 0.38, irisR * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sculpted upper lash line with subtle wing
    ctx.strokeStyle = '#18141D';
    ctx.lineWidth = spec.gender === 'female' ? 6.2 : 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - eyeW * 0.92, eyeY - eyeH * 0.18);
    ctx.quadraticCurveTo(ex, eyeY - eyeH * 0.95, ex + eyeW * 0.98, eyeY - eyeH * 0.12);
    ctx.stroke();

    if (spec.gender === 'female') {
      // Subtle outer lash flick
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex + side * eyeW * 0.86, eyeY - eyeH * 0.22);
      ctx.lineTo(ex + side * eyeW * 1.15, eyeY - eyeH * 0.44);
      ctx.stroke();
    }

    // Fine lower lid accent
    ctx.strokeStyle = `${spec.skinShadow}AA`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex - eyeW * 0.55, eyeY + eyeH * 0.72);
    ctx.quadraticCurveTo(ex, eyeY + eyeH * 0.86, ex + eyeW * 0.55, eyeY + eyeH * 0.72);
    ctx.stroke();
  };

  drawEye(-1);
  drawEye(1);

  // Expressive sculpted eyebrows
  for (const side of [-1, 1] as const) {
    const bx = cx + side * eyeOffsetX;
    const browY = eyeY - eyeH * 1.48;
    const browLift = expression === 'excited' ? -5 : expression === 'focused' ? 3 : 0;
    const tilt = expression === 'focused' ? side * 4 : expression === 'thoughtful' ? side * -3 : side * 1.5;

    ctx.strokeStyle = spec.hairBase;
    ctx.lineWidth = spec.gender === 'male' ? 5.2 : 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - side * eyeW * 0.95, browY + browLift + tilt);
    ctx.quadraticCurveTo(bx, browY + browLift - 5, bx + side * eyeW * 0.98, browY + browLift - tilt * 0.6);
    ctx.stroke();
  }

  // Subtle nose bridge shadow & crisp nostril/tip accent
  const noseY = h * 0.635;
  ctx.fillStyle = `${spec.skinShadow}88`;
  ctx.beginPath();
  ctx.ellipse(cx + 3, noseY, 4.5, 11, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 245, 238, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - 2, noseY - 12, 2.6, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive anime mouth (clean line + subtle lip tint)
  const mouthY = h * 0.722;
  ctx.strokeStyle = '#6A3A35';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';

  if (expression === 'excited') {
    ctx.fillStyle = '#9D4545';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.022, mouthY - 2);
    ctx.quadraticCurveTo(cx, mouthY + 3, cx + w * 0.022, mouthY - 2);
    ctx.quadraticCurveTo(cx, mouthY + 24, cx - w * 0.022, mouthY - 2);
    ctx.fill();
    ctx.stroke();
    // Subtle top teeth gleam
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(cx - w * 0.013, mouthY, w * 0.026, 4.5);
  } else if (expression === 'speaking') {
    ctx.fillStyle = '#8F3E3E';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 5, w * 0.014, h * 0.013, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'focused' || expression === 'thoughtful') {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.015, mouthY + 2);
    ctx.quadraticCurveTo(cx, mouthY + (expression === 'thoughtful' ? -1 : 3), cx + w * 0.015, mouthY + 1);
    ctx.stroke();
  } else {
    // Warm gentle smile
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.02, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + 10, cx + w * 0.02, mouthY);
    ctx.stroke();
  }

  // Soft lower lip tint glow
  ctx.fillStyle = `${spec.lipTint}44`;
  ctx.beginPath();
  ctx.ellipse(cx, mouthY + 11, w * 0.016, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  faceTextureCache.set(key, texture);
  return texture;
}
