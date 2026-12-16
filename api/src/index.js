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
import creemWebhookRouter from './routes/creem-webhook.js';
import { yearlyRouter, yearlyAdminRouter, resumeYearlyOrders } from './routes/yearly.js';
import { setupDailyCron } from './cron/dailyHoroscope.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve landing page
const landingDir = path.resolve(__dirname, '../landing');
app.use(express.static(landingDir));
app.get('/', (req, res) => res.sendFile('index.html', { root: landingDir }));

// Serve Lithuanian page
app.use('/lt', express.static(path.resolve(__dirname, '../landing/lt')));
app.get('/lt', (req, res) => res.redirect('/?lang=lt'));

// API routes
app.post('/subscribe', subscribeRoute);
app.post('/webhook/email', webhookRoute);
app.use('/webhook', webhookRouter);
app.use('/admin/yearly', yearlyAdminRouter);
app.use('/admin', adminRouter);
app.use('/api/yearly', yearlyRouter);
app.use('/api/feedback', feedbackRouter);
app.use('/checkout', checkoutRouter);
app.use('/webhook/creem', creemWebhookRouter);
app.get('/unsubscribe/:token', unsubscribeRoute);
app.post('/test/daily', testDailyRoute);
app.get('/api/settings/:token', getSettingsRoute);
app.put('/api/settings/:token', updateSettingsRoute);
app.delete('/api/settings/:token', deleteAccountRoute);
app.get('/api/settings/:token/memories', listMemoriesRoute);
app.delete('/api/settings/:token/memories', deleteAllMemoriesRoute);
app.delete('/api/settings/:token/memories/:id', deleteMemoryRoute);
app.get('/api/welcome-status/:token', welcomeStatusRoute);

// 2027 yearly signup page
app.get('/2027', (req, res) => res.sendFile('2027.html', { root: path.resolve(__dirname, '../landing/lt') }));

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
  resumeYearlyOrders();
});
