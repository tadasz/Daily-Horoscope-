import { Router } from 'express';
import crypto from 'crypto';
import { query } from '../db.js';
import { generateFollowup } from '../services/horoscope.js';
import { sendFollowupEmail, sendPaywallReply } from '../services/email.js';
import {
  loadMemoryContext, planMemoryChanges, saveMemories,
} from '../services/memory.js';
import config from '../config.js';

const router = Router();

// POST /webhook/email — inbound email replies (existing functionality)
export async function webhookRoute(req, res) {
  try {
    // Sweego inbound webhook delivers parsed email data
    const { from, text, subject } = req.body;
    const senderEmail = from?.email || from;

    if (!senderEmail || !text) {
      return res.status(400).json({ error: 'Invalid webhook payload' });
    }

    console.log(`📩 Reply from: ${senderEmail}`);

    // Find user
    const userResult = await query('SELECT * FROM users WHERE email = $1 AND subscribed = TRUE', [senderEmail]);
    if (userResult.rows.length === 0) {
      console.log(`Unknown sender: ${senderEmail}`);
      return res.json({ status: 'ignored', reason: 'unknown sender' });
    }

    const user = userResult.rows[0];

    // Free users get the paywall reply
    if (user.subscription !== 'premium') {
      console.log(`Free user reply — sending paywall: ${user.email}`);
      await sendPaywallReply(user);
      return res.json({ status: 'paywall_sent' });
    }

    // Premium users: process the reply
    // Find the most recent email we sent them
    const lastEmail = await query(
      'SELECT * FROM emails_sent WHERE user_id = $1 ORDER BY sent_at DESC LIMIT 1',
      [user.id]
    );

    // Load what we remember (with refs so the model can update existing memories)
    const { text: memoryText, refMap } = await loadMemoryContext(user, { withRefs: true });

    // Generate AI follow-up + memories to save
    const { followup, memories } = await generateFollowup(
      user,
      text,
      lastEmail.rows[0] || null,
      memoryText
    );
    const planned = planMemoryChanges(memories, refMap);

    // Store the reply (key_insight kept as a readable summary for admin)
    const replyResult = await query(`
      INSERT INTO replies (user_id, email_id, reply_text, ai_followup, key_insight)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `, [
      user.id,
      lastEmail.rows[0]?.id || null,
      text,
      followup,
      planned.map(m => m.content).join(' | ') || null,
    ]);

    // Save memories — a failure here must not block the user's reply
    try {
      const saved = await saveMemories(user.id, planned, {
        source: 'reply',
        replyId: replyResult.rows[0].id,
      });
      if (saved.length) console.log(`🧠 Saved ${saved.length} memories for ${user.email}`);
    } catch (memErr) {
      console.error('Memory save failed:', memErr.message);
    }

    // Send follow-up email
    await sendFollowupEmail(user, followup);

    console.log(`✨ Follow-up sent to ${user.email}`);
    res.json({ status: 'followup_sent' });

  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).json({ error: 'Processing failed' });
  }
}

// POST /webhook/sweego — receive Sweego email events
router.post('/sweego', async (req, res) => {
  try {
    // Verify Sweego signature if secret is configured
    const secret = config.sweego.webhookSecret;
    if (secret) {
      const signature = req.headers['x-webhook-signature'] || req.headers['x-sweego-signature'];
      if (signature) {
        const rawBody = JSON.stringify(req.body);
        const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
        if (signature !== expected) {
          console.warn('⚠️ Sweego webhook signature mismatch');
          return res.status(401).json({ error: 'Invalid signature' });
        }
      }
    }

    const events = Array.isArray(req.body) ? req.body : [req.body];
    
    for (const event of events) {
      // Try to find the email by sweego_id or recipient
      const eventType = event.event || event.type || event.event_type || 'unknown';
      const recipientEmail = event.email || event.recipient || (event.recipients && event.recipients[0]?.email);
      const messageId = event.message_id || event.sweego_id || event['message-id'];
      
      // Find user
      let userId = null;
      let emailId = null;
      
      if (messageId) {
        const emailRow = await query('SELECT id, user_id FROM emails_sent WHERE sweego_id = $1', [messageId]);
        if (emailRow.rows.length > 0) {
          emailId = emailRow.rows[0].id;
          userId = emailRow.rows[0].user_id;
        }
      }
      
      if (!userId && recipientEmail) {
        const userRow = await query('SELECT id FROM users WHERE email = $1', [recipientEmail]);
        if (userRow.rows.length > 0) userId = userRow.rows[0].id;
      }
      
      // Store the event
      await query(
        'INSERT INTO email_events (user_id, email_id, event_type, event_data) VALUES ($1, $2, $3, $4)',
        [userId, emailId, eventType, JSON.stringify(event)]
      );
      
      console.log(`📬 Webhook event: ${eventType} for ${recipientEmail || messageId || 'unknown'}`);
    }
    
    res.json({ status: 'ok' });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
