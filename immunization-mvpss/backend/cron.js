const cron = require('node-cron');
const db = require('./config/db');

// Mock SMS Gateway
const sendSMS = async (phone, message) => {
    console.log(`[SMS MOCK] To: ${phone} | Message: ${message}`);
    // In a real scenario, integrate with Twilio or Termii here.
    return true;
};

const templates = {
    English: (name, vaccine, date) => `Your child ${name} is due for ${vaccine} on ${date}.`,
    Yoruba: (name, vaccine, date) => `Ọmọ rẹ ${name} yẹ fun ${vaccine} ni ${date}.`,
    Hausa: (name, vaccine, date) => `Yaronku ${name} ya kamata ya karbi ${vaccine} a ranar ${date}.`,
    Igbo: (name, vaccine, date) => `Nwa gị ${name} kwesịrị ịnata ${vaccine} na ${date}.`
};

const resolveTemplate = (language) => templates[language] || templates.English;

const createPendingAlerts = async () => {
    const result = await db.query(`
      SELECT c.id as child_id, c.full_name, c.guardian_phone, c.preferred_language, c.date_of_birth,
             v.id as vaccine_id, v.name as vaccine_name, v.days_after_birth
      FROM children c
      JOIN users u ON c.parent_id = u.id
      CROSS JOIN vaccines v
      LEFT JOIN vaccinations vac ON c.id = vac.child_id AND v.id = vac.vaccine_id
      WHERE vac.id IS NULL
      AND u.sms_notifications_enabled = TRUE
      AND (c.date_of_birth + (v.days_after_birth || ' days')::interval)::date <= (CURRENT_DATE + INTERVAL '7 days')
      AND (c.date_of_birth + (v.days_after_birth || ' days')::interval)::date >= CURRENT_DATE
    `);

    for (const row of result.rows) {
        const dueDate = new Date(new Date(row.date_of_birth).getTime() + row.days_after_birth * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);
        const message = resolveTemplate(row.preferred_language)(row.full_name, row.vaccine_name, dueDate);

        const alertCheck = await db.query(
            `SELECT id
             FROM alerts
             WHERE child_id = $1
               AND vaccine_id = $2
               AND created_at::date = CURRENT_DATE`,
            [row.child_id, row.vaccine_id]
        );

        if (!alertCheck.rows.length) {
            await db.query(
                'INSERT INTO alerts (child_id, vaccine_id, status, message) VALUES ($1, $2, $3, $4)',
                [row.child_id, row.vaccine_id, 'pending', message]
            );
        }
    }
};

const processPendingAlerts = async () => {
    const pendingResult = await db.query(
        `SELECT a.id, a.message, c.guardian_phone
         FROM alerts a
         JOIN children c ON c.id = a.child_id
         WHERE a.status = 'pending'
         ORDER BY a.created_at ASC
         LIMIT 500`
    );

    for (const alert of pendingResult.rows) {
        const sent = await sendSMS(alert.guardian_phone, alert.message);
        await db.query(
            'UPDATE alerts SET status = $1, sent_at = $2 WHERE id = $3',
            [sent ? 'sent' : 'failed', sent ? new Date() : null, alert.id]
        );
    }
};

// Daily job at 08:00 WAT
cron.schedule('0 8 * * *', async () => {
    console.log('Running daily immunization reminder check...');

    try {
        await createPendingAlerts();
        await processPendingAlerts();
    } catch (err) {
        console.error('Error in cron job:', err);
    }
});

console.log('Cron scheduler initialized.');
