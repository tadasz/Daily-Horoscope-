import cron from 'node-cron';
import { query } from '../db.js';
import { getDailyTransits, getCurrentSky } from '../services/astrology.js';
import { generateDailyHoroscope } from '../services/horoscope.js';
import { loadMemoryContext, touchMemories } from '../services/memory.js';
import { sendHoroscopeEmail } from '../services/email.js';
import { dailyNumbers, NUMBER_MEANINGS, NUMBER_MEANINGS_LT } from '../services/numerology.js';
import config from '../config.js';

export function setupDailyCron() {
  const hour = config.cronHourUtc;
  const cronExpr = `0 ${hour} * * *`; // Every day at configured hour UTC
  
  console.log(`⏰ Daily horoscope cron scheduled: ${cronExpr} UTC`);
  
  cron.schedule(cronExpr, () => {
    console.log(`🌅 Running daily horoscope generation...`);
    runDailyHoroscopes().catch(err => {
      console.error('Daily cron failed:', err);
    });
  });
}


export async function runDailyHoroscopes(testEmail = null) {
  const startTime = Date.now();
  
  // Get subscribed users (filter to single email in test mode)
  const users = testEmail 
    ? await query('SELECT * FROM users WHERE subscribed = TRUE AND email = $1', [testEmail])
    : await query('SELECT * FROM users WHERE subscribed = TRUE');
  console.log(`Found ${users.rows.length} subscribed users`);

  // Get current sky (same for everyone)
  let currentSky;
  try {
    currentSky = await getCurrentSky();
  } catch (err) {
    console.error('Failed to get current sky:', err.message);
    return;
  }

  let sent = 0;
  let failed = 0;

  for (const user of users.rows) {
    try {
      // Get personalized transits if natal chart exists
      let transitData;
      if (user.natal_chart) {
        transitData = await getDailyTransits(user.natal_chart);
      } else {
        // Fallback: just use current sky data
        transitData = {
          moon_sign: currentSky.moon_sign,
          moon_phase: currentSky.moon_phase,
          summary: `Moon in ${currentSky.moon_sign} (${currentSky.moon_phase})\nSun in ${currentSky.sun_sign}`,
        };
      }

      // Fetch last 7 days of emails for this user (to avoid repetition)
      const prevEmails = await query(
        `SELECT subject FROM emails_sent WHERE user_id = $1 AND email_type = 'daily' ORDER BY sent_at DESC LIMIT 7`,
        [user.id]
      );

      // What we remember about them (upcoming/recent dated events are always included)
      const { rows: memoryRows, text: memoryText } = await loadMemoryContext(user);

      // Generate horoscope via LLM
      const horoscope = await generateDailyHoroscope(user, transitData, prevEmails.rows, memoryText);
      await touchMemories(memoryRows.map(m => m.id)).catch(() => {});

      // Prepend today's date to subject (e.g. "Feb 1 · ☽ Your career focus today")
      const now = new Date();
      const monthNames = user.language === 'lt' 
        ? ['Sau', 'Vas', 'Kov', 'Bal', 'Geg', 'Bir', 'Lie', 'Rgp', 'Rgs', 'Spa', 'Lap', 'Grd']
        : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const datePrefix = `${monthNames[now.getUTCMonth()]} ${now.getUTCDate()}`;
      horoscope.subject = `${datePrefix} · ${horoscope.subject}`;

      // Calculate numerology for today
      const birthDate = new Date(user.birth_date);
      const numData = dailyNumbers(
        birthDate.getUTCMonth() + 1, birthDate.getUTCDate(),
        now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()
      );
      const meanings = user.language === 'lt' ? NUMBER_MEANINGS_LT : NUMBER_MEANINGS;
      numData.personalDayMeaning = meanings[numData.personalDay] || '';
      numData.universalDayMeaning = meanings[numData.universalDay] || '';

      // Send email with technical transit data + numerology
      const emailResult = await sendHoroscopeEmail(user, horoscope, transitData.summary || '', numData);

      // Log sent email
      await query(`
        INSERT INTO emails_sent (user_id, email_type, subject, body_text, question_asked, transit_summary, sweego_id)
        VALUES ($1, 'daily', $2, $3, $4, $5, $6)
      `, [
        user.id,
        horoscope.subject,
        horoscope.horoscope,
        '',
        transitData.summary || '',
        emailResult?.id || null,
      ]);

      sent++;
      console.log(`  ✅ Sent to ${user.email} (${user.sun_sign})`);
      
      // Small delay between users to be nice to APIs
      await new Promise(r => setTimeout(r, 500));

    } catch (err) {
      failed++;
      console.error(`  ❌ Failed for ${user.email}: ${err.message}`);
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`🌅 Daily horoscope complete: ${sent} sent, ${failed} failed (${elapsed}s)`);
}
