// Original MERIDIAN Animated Cartoon Character Cast & Rigging Helpers
// 100% original character designs with expressive eyes, natural proportions,
// articulated limbs, clothing, and graduation regalia.

export type CharacterId = 'aarav' | 'meera' | 'kabir' | 'ananya' | 'rohan' | 'diya';

export interface CharacterPalette {
  id: CharacterId;
  name: string;
  gender: 'male' | 'female';
  skin: string;
  skinShadow: string;
  hair: string;
  hairStyle: 'parted' | 'braid' | 'curly' | 'layered' | 'fade' | 'ponytail';
  shirt: string;
  accentCloth: string;
  pants: string;
  glasses?: boolean;
  heightScale: number;
}

export const MERIDIAN_CAST: Record<CharacterId, CharacterPalette> = {
  aarav: {
    id: 'aarav',
    name: 'Aarav',
    gender: 'male',
    skin: '#E6B89C',
    skinShadow: '#CC987A',
    hair: '#242124',
    hairStyle: 'parted',
    shirt: '#6C7A5E',
    accentCloth: '#48523E',
    pants: '#2C312D',
    heightScale: 1.02,
  },
  meera: {
    id: 'meera',
    name: 'Meera',
    gender: 'female',
    skin: '#DDA682',
    skinShadow: '#C28966',
    hair: '#1E1B1E',
    hairStyle: 'braid',
    shirt: '#EFE9DC',
    accentCloth: '#627054',
    pants: '#2F3430',
    heightScale: 0.96,
  },
  kabir: {
    id: 'kabir',
    name: 'Kabir',
    gender: 'male',
    skin: '#B97C56',
    skinShadow: '#9B603D',
    hair: '#1D1B1C',
    hairStyle: 'curly',
    shirt: '#4A5D4E',
    accentCloth: '#2F3A32',
    pants: '#252926',
    glasses: true,
    heightScale: 1.0,
  },
  ananya: {
    id: 'ananya',
    name: 'Ananya',
    gender: 'female',
    skin: '#ECC4AA',
    skinShadow: '#D1A489',
    hair: '#2A2220',
    hairStyle: 'layered',
    shirt: '#D8A35D',
    accentCloth: '#8E6837',
    pants: '#2D312E',
    heightScale: 0.95,
  },
  rohan: {
    id: 'rohan',
    name: 'Rohan',
    gender: 'male',
    skin: '#9C6242',
    skinShadow: '#7F4A2D',
    hair: '#191819',
    hairStyle: 'fade',
    shirt: '#4D6475',
    accentCloth: '#2F3F4B',
    pants: '#252A2E',
    heightScale: 1.03,
  },
  diya: {
    id: 'diya',
    name: 'Diya',
    gender: 'female',
    skin: '#E0AC8B',
    skinShadow: '#C48D6D',
    hair: '#211D1E',
    hairStyle: 'ponytail',
    shirt: '#C8735B',
    accentCloth: '#8F4E3C',
    pants: '#2A2D2B',
    heightScale: 0.97,
  },
};

export interface CharacterPoseOptions {
  x: number;
  y: number; // feet baseline Y
  scale?: number;
  facing?: 1 | -1; // 1 = front/right, -1 = left
  walkPhase?: number; // radians for stride
  strideAmp?: number; // 0 = standing, 1 = walking
  leftArmAngle?: number; // radians from down
  rightArmAngle?: number;
  headTilt?: number;
  lookUp?: number; // 0..1
  expression?: 'smile' | 'excited' | 'focused' | 'speaking';
  speakPhase?: number;
  blink?: boolean;
  graduationGown?: boolean;
  wearingCap?: boolean;
  tasselSwing?: number;
  seated?: boolean;
}

export function drawGraduationCap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotation = 0,
  tasselAngle = 0
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);

  // Skull cap base
  ctx.fillStyle = '#181B19';
  ctx.beginPath();
  ctx.ellipse(0, 4, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mortarboard diamond top
  ctx.fillStyle = '#1F2320';
  ctx.strokeStyle = '#3A403B';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(25, -2);
  ctx.lineTo(0, 6);
  ctx.lineTo(-25, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top highlight
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(25, -2);
  ctx.lineTo(0, -2);
  ctx.closePath();
  ctx.fill();

  // Center button
  ctx.fillStyle = '#C7B26B';
  ctx.beginPath();
  ctx.arc(0, -2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Swinging tassel
  ctx.save();
  ctx.translate(14, -2);
  ctx.rotate(tasselAngle);
  ctx.strokeStyle = '#D4BE73';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, 9, 2, 17);
  ctx.stroke();
  ctx.fillStyle = '#D4BE73';
  ctx.beginPath();
  ctx.moveTo(2, 16);
  ctx.lineTo(-1.5, 22);
  ctx.lineTo(5.5, 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function drawMeridianCharacter(
  ctx: CanvasRenderingContext2D,
  charId: CharacterId,
  opts: CharacterPoseOptions
) {
  const c = MERIDIAN_CAST[charId];
  const sc = (opts.scale ?? 1) * c.heightScale;
  const facing = opts.facing ?? 1;
  const stride = (opts.strideAmp ?? 0) * Math.sin(opts.walkPhase ?? 0);
  const bounce = (opts.strideAmp ?? 0) * Math.abs(Math.cos(opts.walkPhase ?? 0)) * 3.5;

  ctx.save();
  ctx.translate(opts.x, opts.y);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(24, 28, 25, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22 * sc, 5.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(sc * facing, sc);
  ctx.translate(0, -bounce);

  // ---- LEGS ----
  if (!opts.seated) {
    const drawLeg = (hipX: number, angle: number, shade: boolean) => {
      ctx.save();
      ctx.translate(hipX, -42);
      ctx.rotate(angle * 0.45);
      ctx.fillStyle = shade ? '#1E221F' : c.pants;
      ctx.beginPath();
      ctx.roundRect(-5.5, 0, 11, 37, 5);
      ctx.fill();
      // Shoe
      ctx.fillStyle = '#181A19';
      ctx.beginPath();
      ctx.ellipse(2, 39, 8.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawLeg(-7, -stride, true);
    drawLeg(7, stride, false);
  }

  // ---- TORSO / GRADUATION GOWN ----
  const torsoY = opts.seated ? -36 : -44;
  ctx.save();
  ctx.translate(0, torsoY);

  // Back arm
  const drawArm = (shoulderX: number, angle: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(shoulderX, -38);
    ctx.rotate(angle);

    if (opts.graduationGown) {
      ctx.fillStyle = isBack ? '#161917' : '#202421';
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(6, -2);
      ctx.lineTo(10, 32);
      ctx.lineTo(-8, 32);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = isBack ? c.accentCloth : c.shirt;
      ctx.beginPath();
      ctx.roundRect(-4.8, -2, 9.6, 30, 4.5);
      ctx.fill();
    }

    // Hand
    ctx.fillStyle = isBack ? c.skinShadow : c.skin;
    ctx.beginPath();
    ctx.arc(0, 33, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const backArmAngle = opts.leftArmAngle ?? -stride * 0.48 + 0.12;
  const frontArmAngle = opts.rightArmAngle ?? stride * 0.48 - 0.12;
  drawArm(-16, backArmAngle, true);

  if (opts.graduationGown) {
    // Flowing black academic gown silhouette
    ctx.fillStyle = '#1D211E';
    ctx.beginPath();
    ctx.moveTo(-16, -42);
    ctx.lineTo(16, -42);
    ctx.quadraticCurveTo(23, -10, 26, 26);
    ctx.quadraticCurveTo(0, 31, -26, 26);
    ctx.quadraticCurveTo(-23, -10, -16, -42);
    ctx.closePath();
    ctx.fill();

    // Subtle fabric fold shading
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8, -20);
    ctx.lineTo(-12, 24);
    ctx.moveTo(8, -20);
    ctx.lineTo(12, 24);
    ctx.stroke();

    // Muted olive-gold honor stole
    ctx.fillStyle = '#8B9A6E';
    ctx.beginPath();
    ctx.roundRect(-10, -43, 5.5, 42, 2);
    ctx.roundRect(4.5, -43, 5.5, 42, 2);
    ctx.fill();

    // Crisp white collar peek
    ctx.fillStyle = '#F5F3EE';
    ctx.beginPath();
    ctx.moveTo(-7, -43);
    ctx.lineTo(0, -35);
    ctx.lineTo(7, -43);
    ctx.closePath();
    ctx.fill();
  } else {
    // Casual / Professional cartoon outfit
    ctx.fillStyle = c.shirt;
    ctx.beginPath();
    ctx.roundRect(-16, -43, 32, 46, 10);
    ctx.fill();

    // Jacket / cardigan lapel stripe
    ctx.fillStyle = c.accentCloth;
    ctx.beginPath();
    ctx.roundRect(-16, -43, 9, 44, 6);
    ctx.roundRect(7, -43, 9, 44, 6);
    ctx.fill();

    // Collar
    ctx.fillStyle = '#F5F3EE';
    ctx.beginPath();
    ctx.moveTo(-6, -43);
    ctx.lineTo(0, -35);
    ctx.lineTo(6, -43);
    ctx.closePath();
    ctx.fill();
  }

  // ---- NECK & HEAD ----
  ctx.save();
  ctx.translate(0, -46);
  ctx.rotate((opts.headTilt ?? 0) - (opts.lookUp ?? 0) * 0.18);

  // Neck
  ctx.fillStyle = c.skinShadow;
  ctx.beginPath();
  ctx.roundRect(-5, -8, 10, 11, 4);
  ctx.fill();

  // Back hair for female styles
  if (c.hairStyle === 'braid') {
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.roundRect(-17, -34, 8, 34, 4);
    ctx.fill();
  } else if (c.hairStyle === 'layered') {
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.roundRect(-19, -36, 38, 32, 12);
    ctx.fill();
  } else if (c.hairStyle === 'ponytail') {
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.ellipse(-18, -28, 7, 13, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head oval with warm cheek shading
  const headGrad = ctx.createRadialGradient(-4, -27, 4, 0, -23, 22);
  headGrad.addColorStop(0, c.skin);
  headGrad.addColorStop(1, c.skinShadow);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(0, -23, 16.5, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = c.skinShadow;
  ctx.beginPath();
  ctx.arc(-16.5, -22, 3.2, 0, Math.PI * 2);
  ctx.arc(16.5, -22, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Soft cheek blush
  ctx.fillStyle = 'rgba(218, 112, 98, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-9, -18, 3.8, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(9, -18, 3.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive Eyes
  const eyeY = -24 - (opts.lookUp ?? 0) * 2.5;
  const drawEye = (ex: number) => {
    if (opts.blink) {
      ctx.strokeStyle = '#1E1C1D';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ex - 3.2, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + 2.2, ex + 3.2, eyeY);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 3.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#201C1B';
    ctx.beginPath();
    ctx.arc(ex + 0.4, eyeY - (opts.lookUp ?? 0) * 1.1, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Eye catchlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + 1.1, eyeY - 1.1, 0.85, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(-6.2);
  drawEye(6.2);

  // Glasses for Kabir
  if (c.glasses) {
    ctx.strokeStyle = '#242725';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-11, eyeY - 4.8, 9.5, 8.8, 2.5);
    ctx.roundRect(1.5, eyeY - 4.8, 9.5, 8.8, 2.5);
    ctx.moveTo(-1.5, eyeY - 1);
    ctx.lineTo(1.5, eyeY - 1);
    ctx.stroke();
  }

  // Eyebrows
  ctx.strokeStyle = c.hair;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  const browLift = opts.expression === 'excited' ? -2 : opts.expression === 'focused' ? 1 : 0;
  ctx.beginPath();
  ctx.moveTo(-9.5, eyeY - 6 + browLift);
  ctx.quadraticCurveTo(-6, eyeY - 7.5 + browLift, -2.5, eyeY - 6 + browLift);
  ctx.moveTo(2.5, eyeY - 6 + browLift);
  ctx.quadraticCurveTo(6, eyeY - 7.5 + browLift, 9.5, eyeY - 6 + browLift);
  ctx.stroke();

  // Nose
  ctx.strokeStyle = c.skinShadow;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, eyeY + 2);
  ctx.quadraticCurveTo(1.8, eyeY + 5, -0.5, eyeY + 6.5);
  ctx.stroke();

  // Mouth (Smile, Excited, Focused, or Speaking)
  const mouthY = -12.5;
  if (opts.expression === 'excited') {
    ctx.fillStyle = '#8F3E3A';
    ctx.beginPath();
    ctx.arc(0, mouthY - 1, 5.2, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-3.6, mouthY - 1, 7.2, 1.8);
  } else if (opts.expression === 'speaking') {
    const open = 1.4 + Math.abs(Math.sin(opts.speakPhase ?? 0)) * 3.2;
    ctx.fillStyle = '#8F3E3A';
    ctx.beginPath();
    ctx.ellipse(0, mouthY, 3.8, open, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.expression === 'focused') {
    ctx.strokeStyle = '#7D4B43';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-3.8, mouthY);
    ctx.quadraticCurveTo(0, mouthY + 1.5, 4.2, mouthY - 0.5);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#7D4B43';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-5, mouthY - 1);
    ctx.quadraticCurveTo(0, mouthY + 4, 5, mouthY - 1);
    ctx.stroke();
  }

  // Front Hair Silhouette
  ctx.fillStyle = c.hair;
  if (c.hairStyle === 'curly') {
    for (let hx = -14; hx <= 14; hx += 6) {
      ctx.beginPath();
      ctx.arc(hx, -39 + Math.abs(hx) * 0.25, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (c.hairStyle === 'parted' || c.hairStyle === 'layered') {
    ctx.beginPath();
    ctx.arc(0, -28, 17, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(6, -34, -2, -31);
    ctx.quadraticCurveTo(-12, -33, -17, -26);
    ctx.fill();
  } else if (c.hairStyle === 'fade') {
    ctx.beginPath();
    ctx.arc(0, -28, 16.6, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(15, -35);
    ctx.lineTo(-15, -35);
    ctx.closePath();
    ctx.fill();
  } else {
    // braid / ponytail smooth front parting
    ctx.beginPath();
    ctx.arc(0, -27, 17, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(8, -36, 0, -32);
    ctx.quadraticCurveTo(-8, -36, -17, -27);
    ctx.fill();
  }

  // Optional Graduation Cap on head
  if (opts.wearingCap) {
    drawGraduationCap(ctx, 0, -44, 1, -0.04, opts.tasselSwing ?? 0);
  }

  ctx.restore(); // end head

  // Front arm drawn last for crisp overlap
  drawArm(16, frontArmAngle, false);

  ctx.restore(); // end torso
  ctx.restore(); // end character
}
