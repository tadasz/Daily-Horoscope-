import express from 'express';
import config from './config.js';
import pool from './db.js';
import { subscribeRoute, welcomeStatusRoute } from './routes/subscribe.js';
import { webhookRoute } from './routes/webhook.js';
import webhookRouter from './routes/webhook.js';
import { unsubscribeRoute } from './routes/unsubscribe.js';
import { testDailyRoute } from './routes/test.js';
import {
  getSettingsRoute, updateSettingsRoute, deleteAccountRoute,
  listMemoriesRoute, deleteMemoryRoute, deleteAllMemoriesRoute,
} from './routes/settings.js';
import adminRouter from './routes/admin.js';
import feedbackRouter from './routes/feedback.js';
import checkoutRouter from './routes/checkout.js';
import chatRouter from './routes/chat.js';
import creemWebhookRouter from './routes/creem-webhook.js';
import { yearlyRouter, yearlyAdminRouter, yearlyPagesRouter, startYearlySweep } from './routes/yearly.js';
import { signPagesRouter, signAdminRouter } from './routes/signs.js';
import { startSignSweep } from './services/sign-horoscopes.js';
import { rateLimit, clientIp } from './rate-limit.js';
import { setupDailyCron } from './cron/dailyHoroscope.js';
import path from 'path';

const app = express();

app.use('/webhook/creem', creemWebhookRouter); // before express.json(): the signature covers the raw body
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve landing page
const { landingDir } = config;
// The 2027 reading is what we launch with, so the home page goes there (query kept: invite codes, campaign tags).
// The daily-horoscope page is still at /?lang=lt and /?lang=en.
app.get('/', (req, res, next) => {
  if (req.query.lang) return next();
  const i = req.originalUrl.indexOf('?');
  res.redirect(302, `/2027${i < 0 ? '' : req.originalUrl.slice(i)}`);
});
app.use(yearlyPagesRouter); // before the static files, which hold the raw page templates
app.use(signPagesRouter);
app.use(express.static(landingDir));
app.get('/', (req, res) => res.sendFile('index.html', { root: landingDir }));

// Serve Lithuanian page
app.use('/lt', express.static(path.join(landingDir, 'lt')));
app.get('/lt', (req, res) => res.redirect('/?lang=lt'));

// API routes
// Every daily signup costs a welcome reading now and an email a day after that
const subscribePerIp = rateLimit({ max: parseInt(process.env.DAILY_SIGNUPS_PER_IP_HOUR || '5', 10), windowMs: 60 * 60 * 1000 });
const subscribeTotal = rateLimit({ max: parseInt(process.env.DAILY_SIGNUPS_PER_DAY || '50', 10), windowMs: 24 * 60 * 60 * 1000 });
app.post('/subscribe', (req, res, next) => {
  if (!subscribePerIp(clientIp(req)) || !subscribeTotal('all')) return res.status(429).json({ error: 'Too many signups right now. Please try again later.' });
  next();
}, subscribeRoute);
app.post('/webhook/email', webhookRoute);
app.use('/webhook', webhookRouter);
app.use('/admin/yearly', yearlyAdminRouter);
app.use('/admin/signs', signAdminRouter);
app.use('/admin', adminRouter);
app.use('/api/yearly', yearlyRouter);
app.use('/api/feedback', feedbackRouter);
app.use('/api/chat', chatRouter);
app.use('/checkout', checkoutRouter);
app.get('/unsubscribe/:token', unsubscribeRoute);
app.post('/test/daily', testDailyRoute);
app.get('/api/settings/:token', getSettingsRoute);
app.put('/api/settings/:token', updateSettingsRoute);
app.delete('/api/settings/:token', deleteAccountRoute);
app.get('/api/settings/:token/memories', listMemoriesRoute);
app.delete('/api/settings/:token/memories', deleteAllMemoriesRoute);
app.delete('/api/settings/:token/memories/:id', deleteMemoryRoute);
app.get('/api/welcome-status/:token', welcomeStatusRoute);

// Quiz
app.get('/quiz', (req, res) => {
  res.sendFile('quiz.html', { root: landingDir });
});

// Welcome progress page
app.get('/welcome/:token', (req, res) => {
  res.sendFile('welcome.html', { root: landingDir });
});

// Premium welcome page
app.get('/premium/welcome', (req, res) => {
  res.sendFile('premium-welcome.html', { root: landingDir });
});

// Settings page
app.get('/settings/:token', (req, res) => {
  res.sendFile('settings.html', { root: landingDir });
});

// Decision chat
app.get('/chat/:token', (req, res) => {
  res.sendFile('chat.html', { root: landingDir });
});

// Feedback page
app.get('/feedback/:token', (req, res) => {
  res.sendFile('feedback.html', { root: landingDir });
});

// Admin dashboard
app.get('/admin/dashboard', (req, res) => {
  if (req.query.token !== (process.env.ADMIN_TOKEN || 'gato-admin-2026')) {
    return res.status(401).send('Unauthorized');
  }
  res.sendFile('admin.html', { root: landingDir });
});

// Health check
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', version: process.env.DEPLOYED_SHA || 'dev', time: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ status: 'error', message: e.message });
  }
});

// Start
app.listen(config.port, () => {
  console.log(`🔮 Horoscope API running on port ${config.port}`);
  setupDailyCron();
  startYearlySweep();
  startSignSweep();
});
