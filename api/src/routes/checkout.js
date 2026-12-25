import { Router } from 'express';
import config from '../config.js';
import { query } from '../db.js';

const router = Router();

const CREEM_API = config.creem.apiKey?.startsWith('creem_test')
  ? 'https://test-api.creem.io'
  : 'https://api.creem.io';

// POST /checkout — create a Creem checkout session for a user
router.post('/', async (req, res) => {
  try {
    const { token } = req.body; // unsub_token identifies the user

    if (!token) {
      return res.status(400).json({ error: 'Missing user token' });
    }

    const result = await query('SELECT * FROM users WHERE unsub_token = $1', [token]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];

    if (user.premium) {
      return res.json({ status: 'already_premium' });
    }

    // Without the secret the payment confirmation is refused: do not take money for Premium we cannot turn on
    if (!config.creem.webhookSecret) {
      console.error('❌ Checkout refused: CREEM_WEBHOOK_SECRET is not set');
      return res.status(500).json({ error: 'Failed to create checkout' });
    }

    const appUrl = config.appUrl.includes('localhost')
      ? 'https://gato.app'
      : config.appUrl;

    const checkoutRes = await fetch(`${CREEM_API}/v1/checkouts`, {
      method: 'POST',
      headers: {
        'x-api-key': config.creem.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        product_id: config.creem.productId,
        success_url: `${appUrl}/checkout/success?token=${token}`,
        customer: {
          email: user.email,
        },
        metadata: {
          user_id: String(user.id),
          unsub_token: token,
          email: user.email,
        },
      }),
    });

    if (!checkoutRes.ok) {
      const err = await checkoutRes.text();
      console.error('Creem checkout error:', err);
      return res.status(500).json({ error: 'Failed to create checkout' });
    }

    const checkout = await checkoutRes.json();
    console.log(`💳 Checkout created for ${user.name} (${user.email}): ${checkout.id}`);

    res.json({
      checkout_url: checkout.checkout_url,
      checkout_id: checkout.id,
    });
  } catch (err) {
    console.error('Checkout error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /checkout/success — where Creem sends people after paying. Anyone can open this address, so it proves nothing:
// Premium is turned on by the signed webhook (creem-webhook.js), and the page waits for it.
router.get('/success', (req, res) => {
  const { token } = req.query;
  res.redirect(`/premium/welcome?token=${typeof token === 'string' ? encodeURIComponent(token) : ''}`);
});

export default router;
