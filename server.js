import express from 'express';
import twilio from 'twilio';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dir = dirname(fileURLToPath(import.meta.url));

// ── CONFIG ────────────────────────────────────────────────────────────────────
// Fill these in, or set as environment variables
const config = {
  port: process.env.PORT || 3000,

  // Twilio credentials — get from https://console.twilio.com
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  twilioAuthToken:  process.env.TWILIO_AUTH_TOKEN  || 'your_auth_token',

  // Your Twilio number (SMS) or WhatsApp sandbox number
  // SMS:      '+61400000000'
  // WhatsApp: 'whatsapp:+14155238886'  (Twilio sandbox)
  fromNumber: process.env.FROM_NUMBER || '+61400000000',

  // Your deployed site URL (included in SMS so recipients can tap to change status)
  siteUrl: process.env.SITE_URL || 'https://dishwasher-status.netlify.app',

  // Numbers to notify. Each entry can be:
  //   { to: '+61411111111' }              → SMS
  //   { to: 'whatsapp:+61411111111' }     → WhatsApp
  recipients: [
    // { to: '+61411111111' },
    // { to: 'whatsapp:+61422222222' },
  ],
};
// ─────────────────────────────────────────────────────────────────────────────

const app = express();
app.use(express.json());

// Serve the HTML page
app.get('/', (req, res) => {
  res.sendFile(join(__dir, 'index.html'));
});

// Notification endpoint
app.post('/notify', async (req, res) => {
  const { status } = req.body;
  if (!status) return res.status(400).json({ error: 'missing status' });

  const emoji   = status === 'clean' ? '✨' : '🍽️';
  const message = `${emoji} Dishwasher is now ${status.toUpperCase()}\n${config.siteUrl}`;

  if (config.recipients.length === 0) {
    console.log('[notify] No recipients configured — skipping send');
    return res.json({ sent: 0 });
  }

  const client = twilio(config.twilioAccountSid, config.twilioAuthToken);

  const results = await Promise.allSettled(
    config.recipients.map(({ to }) =>
      client.messages.create({ body: message, from: config.fromNumber, to })
    )
  );

  let sent = 0, failed = 0;
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      sent++;
      console.log(`[notify] Sent to ${config.recipients[i].to} — SID ${r.value.sid}`);
    } else {
      failed++;
      console.error(`[notify] Failed for ${config.recipients[i].to}:`, r.reason?.message);
    }
  });

  res.json({ sent, failed });
});

app.listen(config.port, () => {
  console.log(`Dishwasher running at http://localhost:${config.port}`);
});
