const cron = require('node-cron');
const db = require('./config/db');
const { sendSMS, resolveTemplate } = require('./services/sms');
require('dotenv').config();

const createPendingAlerts = async () => {
    console.log('[CRON] Starting createPendingAlerts...');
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

    console.log(`[CRON] Found ${result.rows.length} children with due vaccines in next 7 days`);

    for (const row of result.rows) {
        const dueDate = new Date(new Date(row.date_of_birth).getTime() + row.days_after_birth * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);
        const message = resolveTemplate(row.preferred_language)(row.full_name, row.vaccine_name, dueDate);

        console.log(`[CRON] Checking child ${row.child_id} (${row.full_name}), vaccine: ${row.vaccine_name}`);

        const alertCheck = await db.query(
            `SELECT id
             FROM alerts
             WHERE child_id = $1
               AND vaccine_id = $2
               AND created_at::date = CURRENT_DATE`,
            [row.child_id, row.vaccine_id]
        );

        if (!alertCheck.rows.length) {
            console.log(`[CRON] Creating pending alert for ${row.full_name} - ${row.vaccine_name}`);
            await db.query(
                'INSERT INTO alerts (child_id, vaccine_id, status, message) VALUES ($1, $2, $3, $4)',
                [row.child_id, row.vaccine_id, 'pending', message]
            );
        } else {
            console.log(`[CRON] Alert already exists for ${row.full_name} - ${row.vaccine_name}`);
        }
    }
    console.log('[CRON] Completed createPendingAlerts');
};

const processPendingAlerts = async () => {
    console.log('[CRON] Starting processPendingAlerts...');
    const pendingResult = await db.query(
        `SELECT a.id, a.message, c.guardian_phone, c.full_name, c.id as child_id
         FROM alerts a
         JOIN children c ON c.id = a.child_id
         WHERE a.status = 'pending'
         ORDER BY a.created_at ASC
         LIMIT 500`
    );

    console.log(`[CRON] Found ${pendingResult.rows.length} pending alerts to process`);

    for (const alert of pendingResult.rows) {
        console.log(`[CRON] Processing alert for child ${alert.child_id} (${alert.full_name}), phone: ${alert.guardian_phone}`);
        
        if (!alert.guardian_phone) {
            console.error(`[CRON] ERROR: Alert ${alert.id} - no guardian_phone for child ${alert.child_id}`);
            await db.query(
                'UPDATE alerts SET status = $1 WHERE id = $2',
                ['failed', alert.id]
            );
            continue;
        }
        
        const sent = await sendSMS(alert.guardian_phone, alert.message);
        console.log(`[CRON] Alert ${alert.id} SMS result: ${sent ? 'sent' : 'failed'}`);
        
        await db.query(
            'UPDATE alerts SET status = $1, sent_at = $2 WHERE id = $3',
            [sent ? 'sent' : 'failed', sent ? new Date() : null, alert.id]
        );
    }
    console.log('[CRON] Completed processPendingAlerts');
};

cron.schedule('0 8 * * *', async () => {
    console.log('='.repeat(60));
    console.log('[CRON] Running daily immunization reminder check at', new Date().toISOString());

    try {
        await createPendingAlerts();
        await processPendingAlerts();
        console.log('[CRON] Daily check completed successfully');
    } catch (err) {
        console.error('[CRON] Error in cron job:', err);
    }
    console.log('='.repeat(60));
});

console.log('Cron scheduler initialized.');
