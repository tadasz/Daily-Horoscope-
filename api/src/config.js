import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export default {
  // Docker image: /app/landing · repo checkout: <repo>/landing
  landingDir: [path.resolve(here, '../landing'), path.resolve(here, '../../landing')].find((d) => fs.existsSync(d)),
  db: process.env.DATABASE_URL || 'postgresql://horoscope:horoscope@db:5432/horoscope',
  port: parseInt(process.env.APP_PORT || '3001'),
  appUrl: process.env.APP_URL || 'http://localhost:3001',

  // Astrology microservice
  astroUrl: process.env.ASTRO_SERVICE_URL || 'http://astro:5000',

  // Sweego (EU email)
  sweego: {
    apiKey: process.env.SWEEGO_API_KEY || '',
    fromEmail: process.env.SWEEGO_FROM_EMAIL || 'stars@example.com',
    fromName: process.env.SWEEGO_FROM_NAME || 'Your Cosmic Friend',
    replyEmail: process.env.SWEEGO_REPLY_EMAIL || 'stars@reply.gato.app',
    webhookSecret: process.env.SWEEGO_WEBHOOK_SECRET || '',
  },

  // Anthropic Claude
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || process.env.APIKEY || '',

  // Creem (EU billing)
  creem: {
    apiKey: process.env.CREEM_API_KEY || '',
    // The old placeholder from .env.example is public, so it counts as not set
    webhookSecret: (process.env.CREEM_WEBHOOK_SECRET || '').trim().replace(/^your_creem_webhook_secret$/, ''),
    productId: process.env.CREEM_PRODUCT_ID || '',
  },

  // Cron
  cronHourUtc: parseInt(process.env.CRON_HOUR_UTC || '6'),
  
  // Admin
  adminToken: process.env.ADMIN_TOKEN || 'gato-admin-2026',
};
