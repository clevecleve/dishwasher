import twilio from 'twilio';

// ── CONFIG ────────────────────────────────────────────────────────────────────
// Set these in Netlify: Site settings → Environment variables
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN  = process.env.TWILIO_AUTH_TOKEN;
const FROM_NUMBER        = process.env.FROM_NUMBER;   // e.g. '+61400000000' or 'whatsapp:+14155238886'
const SITE_URL           = process.env.SITE_URL || 'https://dishwasher-status.netlify.app';

// Comma-separated list of numbers to notify, e.g.:
//   RECIPIENTS=+61411111111,whatsapp:+61422222222
const RECIPIENTS = (process.env.RECIPIENTS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);
// ─────────────────────────────────────────────────────────────────────────────

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  let status;
  try {
    ({ status } = JSON.parse(event.body));
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'invalid JSON' }) };
  }

  if (!status) return { statusCode: 400, body: JSON.stringify({ error: 'missing status' }) };

  if (RECIPIENTS.length === 0) {
    console.log('[notify] No recipients configured');
    return { statusCode: 200, body: JSON.stringify({ sent: 0 }) };
  }

  const emoji   = status === 'clean' ? '✨' : '🍽️';
  const message = `${emoji} Dishwasher is now ${status.toUpperCase()}\n${SITE_URL}`;

  const client  = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

  const results = await Promise.allSettled(
    RECIPIENTS.map(to => client.messages.create({ body: message, from: FROM_NUMBER, to }))
  );

  let sent = 0, failed = 0;
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') { sent++; }
    else { failed++; console.error(`Failed for ${RECIPIENTS[i]}:`, r.reason?.message); }
  });

  return {
    statusCode: 200,
    body: JSON.stringify({ sent, failed }),
  };
};
