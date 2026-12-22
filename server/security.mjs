import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const SECRET_PATH = path.join(DATA_DIR, 'session.secret');

let cachedSecret = null;

export function getSessionSecret() {
  if (process.env.MERIDIAN_SESSION_SECRET) {
    return process.env.MERIDIAN_SESSION_SECRET;
  }
  if (cachedSecret) return cachedSecret;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(SECRET_PATH)) {
    cachedSecret = fs.readFileSync(SECRET_PATH, 'utf8').trim();
  } else {
    cachedSecret = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(SECRET_PATH, cachedSecret, { mode: 0o600 });
  }
  return cachedSecret;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function constantTimeEqualStrings(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateOtpCode() {
  const num = crypto.randomInt(100000, 1000000);
  return String(num);
}

export function signSessionCookie(rawToken) {
  const secret = getSessionSecret();
  const sig = crypto.createHmac('sha256', secret).update(rawToken).digest('base64url');
  return `${rawToken}.${sig}`;
}

export function verifySessionCookie(cookieValue) {
  if (!cookieValue || typeof cookieValue !== 'string') return null;
  const dotIdx = cookieValue.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const rawToken = cookieValue.slice(0, dotIdx);
  const sig = cookieValue.slice(dotIdx + 1);
  const secret = getSessionSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(rawToken).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return rawToken;
}

const APPROVED_SRM_DOMAINS = new Set([
  'srmist.edu.in',
  'srmuniv.edu.in',
  'srmap.edu.in',
  'srmuniversity.ac.in',
  'ktr.srmist.edu.in',
]);

const APPROVED_PERSONAL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
]);

export function validateStudentEmail(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  const basicRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
  if (!basicRegex.test(email)) {
    return {
      valid: false,
      email,
      isSrmInstitutional: false,
      reason: 'Please enter a valid Gmail or SRM institutional email address.',
    };
  }

  const [, domain] = email.split('@');
  const isSrm =
    APPROVED_SRM_DOMAINS.has(domain) ||
    domain.endsWith('.srmist.edu.in') ||
    domain.endsWith('.srmap.edu.in');

  if (isSrm) {
    // Reject obvious placeholder local parts
    const localPart = email.split('@')[0];
    if (localPart.length < 3) {
      return {
        valid: false,
        email,
        isSrmInstitutional: true,
        reason: 'SRM institutional email identifier appears incomplete.',
      };
    }
    return {
      valid: true,
      email,
      isSrmInstitutional: true,
      eligibilityLabel: 'SRM Institutional Account Eligible',
    };
  }

  if (APPROVED_PERSONAL_DOMAINS.has(domain)) {
    return {
      valid: true,
      email,
      isSrmInstitutional: false,
      eligibilityLabel: 'Gmail Account Eligible',
    };
  }

  return {
    valid: false,
    email,
    isSrmInstitutional: false,
    reason:
      'Use an approved SRM institutional email (@srmist.edu.in, @srmap.edu.in, @srmuniv.edu.in) or a Gmail address (@gmail.com).',
  };
}

export function validatePasswordStrength(password) {
  const pw = String(password || '');
  if (pw.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return {
      valid: false,
      reason: 'Password must include both letters and at least one number.',
    };
  }
  return { valid: true };
}

export function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}
