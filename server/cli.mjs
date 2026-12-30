import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { getDb, logAuditEvent } from './db.mjs';
import { generateOpaqueToken, hashToken } from './security.mjs';

const db = getDb();
const [, , cmd, arg1, arg2] = process.argv;

async function main() {
  if (cmd === 'create-invite') {
    const devCode = String(arg1 || 'MER-FOUNDER-001').toUpperCase();
    const ttlMinutes = Math.max(5, Math.min(180, Number(arg2) || 30));
    const dev = db.prepare('SELECT * FROM developer_accounts WHERE developer_code = ?').get(devCode);
    if (!dev) {
      console.error(`Developer account "${devCode}" not found.`);
      process.exit(1);
    }

    const isClaimedDeveloper = Boolean(dev.claimed_at && dev.user_id);
    const rawToken = generateOpaqueToken(28);
    const invId = `inv-${crypto.randomUUID()}`;
    const now = new Date();
    const expiresAt = isClaimedDeveloper
      ? null
      : new Date(now.getTime() + ttlMinutes * 60 * 1000).toISOString();
    const singleUse = isClaimedDeveloper ? 0 : 1;

    db.prepare(`
      INSERT INTO developer_invitations (id, developer_account_id, token_hash, token_prefix, label, created_by, single_use, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, 'CLI_ADMIN', ?, ?, ?)
    `).run(
      invId,
      dev.id,
      hashToken(rawToken),
      rawToken.slice(0, 8),
      isClaimedDeveloper ? 'Reusable Developer Login QR (CLI)' : `CLI Invite (${ttlMinutes}m)`,
      singleUse,
      expiresAt,
      now.toISOString()
    );

    logAuditEvent(db, {
      actorIdentifier: 'CLI_ADMIN',
      eventType: 'dev_qr_invitation_issued',
      status: 'success',
      metadata: { targetDeveloper: devCode, singleUse: Boolean(singleUse), ttlMinutes: isClaimedDeveloper ? null : ttlMinutes },
    });

    const url = `http://localhost:5173/?devToken=${rawToken}`;
    const ascii = await QRCode.toString(url, { type: 'terminal', small: true });
    console.log(`\nMERIDIAN Developer QR Invitation Issued`);
    console.log(`Developer: ${dev.full_name} (${dev.developer_code})`);
    console.log(`Mode:      ${isClaimedDeveloper ? 'Reusable Developer Login (until revoked/deactivated)' : `Single-use onboarding (${ttlMinutes}m)`}`);
    if (expiresAt) console.log(`Expires:   ${expiresAt}`);
    console.log(`QR URL:    ${url}`);
    console.log(`Opaque Token: ${rawToken}\n`);
    console.log(ascii);
    return;
  }

  if (cmd === 'list-devs') {
    const rows = db.prepare('SELECT developer_code, full_name, designation, team_id, account_status FROM developer_accounts').all();
    console.table(rows);
    return;
  }

  if (cmd === 'revoke-invite' && arg1) {
    db.prepare('UPDATE developer_invitations SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), arg1);
    console.log(`Revoked invitation ${arg1}`);
    return;
  }

  console.log('Usage:');
  console.log('  node server/cli.mjs create-invite [MER-FOUNDER-001] [ttlMinutes]');
  console.log('  node server/cli.mjs list-devs');
  console.log('  node server/cli.mjs revoke-invite <invitationId>');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
