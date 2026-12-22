import net from 'node:net';
import tls from 'node:tls';
import crypto from 'node:crypto';
import { loadEnvFiles } from './env.mjs';

loadEnvFiles();

let customTransport = null;

export function setMailTransportForTests(transportFn) {
  customTransport = transportFn;
}

export function getEmailProviderStatus() {
  if (customTransport) {
    return { configured: true, provider: 'custom' };
  }
  if (process.env.RESEND_API_KEY) {
    return { configured: true, provider: 'resend' };
  }
  if (process.env.SMTP_HOST) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: null };
}

function buildOtpEmailContent({ to, otp, purpose, expiresMinutes }) {
  const isReset = purpose === 'reset_password';
  const subject = isReset
    ? 'MERIDIAN Password Reset Verification Code'
    : 'MERIDIAN Account Verification Code';
  const actionLabel = isReset
    ? 'reset your MERIDIAN account password'
    : 'verify your email address and create your MERIDIAN account';

  const text = [
    'MERIDIAN — TrackMeridian Identity Verification',
    '',
    `Use the verification code below to ${actionLabel}:`,
    '',
    `Verification Code: ${otp}`,
    '',
    `This code expires in ${expiresMinutes} minutes and can only be used once.`,
    'If you did not request this code, you can safely ignore this email.',
  ].join('\n');

  const html = `
<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#F9F7F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1F211D;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E1D8;border-radius:20px;padding:32px;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#626B56;">MERIDIAN · TRACKMERIDIAN</div>
      <h1 style="margin:12px 0 8px;font-size:22px;font-weight:600;color:#1F211D;">${isReset ? 'Reset your password' : 'Verify your email address'}</h1>
      <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#52554D;">
        Use the one-time verification code below to ${actionLabel}.
      </p>
      <div style="background:#F5F2EB;border:1px solid #DDD8CD;border-radius:14px;padding:18px 20px;text-align:center;margin-bottom:24px;">
        <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#1F211D;">${otp}</div>
      </div>
      <p style="margin:0;font-size:12.5px;line-height:1.6;color:#6E7168;">
        This code expires in ${expiresMinutes} minutes and can only be used once. If you did not request this, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`.trim();

  return { to, subject, text, html };
}

function encodeMimeHeader(value) {
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

function buildMimeMessage({ from, to, subject, text, html }) {
  const boundary = `meridian_${crypto.randomBytes(12).toString('hex')}`;
  const messageId = `<${crypto.randomUUID()}@meridian.local>`;
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encodeMimeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${messageId}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(text, 'utf8').toString('base64').replace(/.{1,76}/g, '$&\r\n').trim(),
    `--${boundary}`,
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(html, 'utf8').toString('base64').replace(/.{1,76}/g, '$&\r\n').trim(),
    `--${boundary}--`,
  ];

  return `${headers.join('\r\n')}\r\n\r\n${body.join('\r\n')}\r\n`;
}

function createSmtpReader(socket) {
  let buffer = '';
  const waiters = [];

  function flushWaiters(err) {
    while (waiters.length > 0) {
      const waiter = waiters.shift();
      waiter.reject(err);
    }
  }

  function processBuffer() {
    while (waiters.length > 0) {
      const lines = buffer.split('\r\n');
      if (lines.length < 2) return;
      // Check if we have a complete multiline SMTP reply (line with space after 3-digit code)
      let completeIdx = -1;
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3} /.test(lines[i])) {
          completeIdx = i;
          break;
        }
      }
      if (completeIdx === -1) return;

      const replyLines = lines.slice(0, completeIdx + 1);
      buffer = lines.slice(completeIdx + 1).join('\r\n');
      const lastLine = replyLines[replyLines.length - 1];
      const code = Number(lastLine.slice(0, 3));
      const waiter = waiters.shift();
      waiter.resolve({ code, text: replyLines.join('\n') });
    }
  }

  const onData = (chunk) => {
    buffer += chunk.toString('utf8');
    processBuffer();
  };
  const onError = (err) => flushWaiters(err);
  const onClose = () => flushWaiters(new Error('SMTP connection closed unexpectedly.'));

  socket.on('data', onData);
  socket.on('error', onError);
  socket.on('close', onClose);

  return {
    readReply(timeoutMs = 15000) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('SMTP server response timed out.'));
        }, timeoutMs);
        waiters.push({
          resolve: (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          reject: (err) => {
            clearTimeout(timer);
            reject(err);
          },
        });
        processBuffer();
      });
    },
    detach() {
      socket.off('data', onData);
      socket.off('error', onError);
      socket.off('close', onClose);
    },
  };
}

async function sendViaSmtp({ to, subject, text, html }) {
  const host = String(process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER ? String(process.env.SMTP_USER).trim() : '';
  const pass = process.env.SMTP_PASS ? String(process.env.SMTP_PASS) : '';
  const fromRaw = String(process.env.SMTP_FROM || process.env.EMAIL_FROM || user || 'no-reply@meridian.local').trim();
  const envelopeFromMatch = fromRaw.match(/<([^>]+)>/);
  const envelopeFrom = envelopeFromMatch ? envelopeFromMatch[1] : fromRaw;

  let socket = await new Promise((resolve, reject) => {
    const conn = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });
    const timer = setTimeout(() => {
      conn.destroy();
      reject(new Error('SMTP connection timed out.'));
    }, 15000);
    conn.once(secure ? 'secureConnect' : 'connect', () => {
      clearTimeout(timer);
      resolve(conn);
    });
    conn.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  let reader = createSmtpReader(socket);

  const sendCommand = async (cmd, expectedCodes) => {
    if (cmd !== null) {
      socket.write(`${cmd}\r\n`);
    }
    const reply = await reader.readReply();
    if (!expectedCodes.includes(reply.code)) {
      throw new Error(`SMTP error (${reply.code})`);
    }
    return reply;
  };

  try {
    await sendCommand(null, [220]);
    const ehloHost = 'meridian.local';
    const ehloReply = await sendCommand(`EHLO ${ehloHost}`, [250]);

    if (!secure && /STARTTLS/i.test(ehloReply.text) && process.env.SMTP_IGNORE_TLS !== 'true') {
      await sendCommand('STARTTLS', [220]);
      reader.detach();
      socket = await new Promise((resolve, reject) => {
        const tlsSock = tls.connect({ socket, servername: host }, () => resolve(tlsSock));
        tlsSock.once('error', reject);
      });
      reader = createSmtpReader(socket);
      await sendCommand(`EHLO ${ehloHost}`, [250]);
    }

    if (user && pass) {
      const authPlain = Buffer.from(`\u0000${user}\u0000${pass}`, 'utf8').toString('base64');
      try {
        await sendCommand(`AUTH PLAIN ${authPlain}`, [235]);
      } catch {
        await sendCommand('AUTH LOGIN', [334]);
        await sendCommand(Buffer.from(user, 'utf8').toString('base64'), [334]);
        await sendCommand(Buffer.from(pass, 'utf8').toString('base64'), [235]);
      }
    }

    await sendCommand(`MAIL FROM:<${envelopeFrom}>`, [250]);
    await sendCommand(`RCPT TO:<${to}>`, [250, 251]);
    await sendCommand('DATA', [354]);

    const mime = buildMimeMessage({ from: fromRaw, to, subject, text, html });
    // SMTP dot-stuffing
    const stuffed = mime.replace(/^\./gm, '..');
    socket.write(`${stuffed}\r\n.\r\n`);
    const dataReply = await reader.readReply();
    if (dataReply.code !== 250) {
      throw new Error(`SMTP data rejected (${dataReply.code})`);
    }

    await sendCommand('QUIT', [221]).catch(() => {});
  } finally {
    reader.detach();
    socket.end();
  }
}

async function sendViaResend({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = String(process.env.SMTP_FROM || process.env.EMAIL_FROM || 'MERIDIAN <onboarding@resend.dev>').trim();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
  });

  if (!res.ok) {
    throw new Error(`Email provider rejected delivery (${res.status}).`);
  }
}

export async function sendVerificationOtpEmail({ to, otp, purpose, expiresMinutes }) {
  const status = getEmailProviderStatus();
  if (!status.configured) {
    const err = new Error('EMAIL_NOT_CONFIGURED');
    err.code = 'EMAIL_NOT_CONFIGURED';
    throw err;
  }

  const content = buildOtpEmailContent({ to, otp, purpose, expiresMinutes });

  if (status.provider === 'custom' && customTransport) {
    await customTransport(content);
    return { provider: 'custom' };
  }
  if (status.provider === 'resend') {
    await sendViaResend(content);
    return { provider: 'resend' };
  }
  await sendViaSmtp(content);
  return { provider: 'smtp' };
}
