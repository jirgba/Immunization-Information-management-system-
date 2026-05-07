const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { sendSMS, resolveTemplate } = require('../services/sms');

router.get('/', authenticateToken, authorizeRoles('doctor', 'nurse'), async (req, res) => {
    try {
        const result = await db.query(
            `SELECT a.*, c.full_name, v.name as vaccine_name 
       FROM alerts a 
       JOIN children c ON a.child_id = c.id 
       JOIN vaccines v ON a.vaccine_id = v.id 
       ORDER BY a.created_at DESC`
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/stats', authenticateToken, authorizeRoles('doctor', 'nurse'), async (req, res) => {
    try {
        const stats = await db.query(`
            SELECT 
                COUNT(*) FILTER (WHERE status = 'sent') as sent_count,
                COUNT(*) FILTER (WHERE status = 'failed') as failed_count,
                COUNT(*) FILTER (WHERE status = 'pending') as pending_count,
                COUNT(*) as total_count
            FROM alerts
        `);
        const todayStats = await db.query(`
            SELECT 
                COUNT(*) FILTER (WHERE status = 'sent') as sent_today,
                COUNT(*) FILTER (WHERE status = 'failed') as failed_today,
                COUNT(*) as total_today
            FROM alerts
            WHERE created_at::date = CURRENT_DATE
        `);
        res.json({
            ...stats.rows[0],
            ...todayStats.rows[0]
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/test-sms', authenticateToken, authorizeRoles('doctor', 'nurse'), async (req, res) => {
    const { phone } = req.body;
    
    if (!phone || typeof phone !== 'string') {
        return res.status(400).json({ error: 'Phone number is required' });
    }
    
    console.log(`[ALERTS] /test-sms request, phone: ${phone}`);
    
    const testMessage = 'This is a test message from Immunize OPV System.';
    console.log(`[ALERTS] Sending test SMS to ${phone}: "${testMessage}"`);
    
    const sent = await sendSMS(phone, testMessage);
    
    console.log(`[ALERTS] Test SMS result: ${sent ? 'sent' : 'failed'}`);
    
    res.json({
        success: sent,
        message: sent ? 'Test SMS sent successfully' : 'Failed to send test SMS',
        phone,
        messagePreview: testMessage
    });
});

router.post('/send-manual', authenticateToken, authorizeRoles('doctor', 'nurse'), async (req, res) => {
    const { childId } = req.body;
    
    if (!childId) {
        return res.status(400).json({ error: 'Child ID is required' });
    }
    
    console.log(`[ALERTS] /send-manual request for childId: ${childId}`);
    
    try {
        const childResult = await db.query(
            `SELECT c.*, u.sms_notifications_enabled 
             FROM children c 
             JOIN users u ON c.parent_id = u.id 
             WHERE c.id = $1`,
            [childId]
        );
        
        if (!childResult.rows.length) {
            console.log(`[ALERTS] Child ${childId} not found`);
            return res.status(404).json({ error: 'Child not found' });
        }
        
        const child = childResult.rows[0];
        console.log(`[ALERTS] Found child: ${child.full_name}, Phone: ${child.guardian_phone}, SMS enabled: ${child.sms_notifications_enabled}`);
        
        if (!child.sms_notifications_enabled) {
            console.log(`[ALERTS] SMS notifications disabled for child ${childId}`);
            return res.status(400).json({ error: 'Parent has disabled SMS notifications' });
        }
        
        if (!child.guardian_phone) {
            console.error(`[ALERTS] ERROR: Child ${childId} has no guardian_phone set`);
            return res.status(400).json({ error: 'Guardian phone number not set for this child' });
        }
        
        const vaccinesResult = await db.query(`
            SELECT v.id, v.name, v.days_after_birth
            FROM vaccines v
            LEFT JOIN vaccinations vac ON $1 = vac.child_id AND v.id = vac.vaccine_id
            WHERE vac.id IS NULL
            ORDER BY v.days_after_birth
        `, [childId]);
        
        console.log(`[ALERTS] Found ${vaccinesResult.rows.length} pending vaccines for child ${childId}`);
        
        if (!vaccinesResult.rows.length) {
            return res.status(400).json({ error: 'No pending vaccines for this child' });
        }
        
        const results = [];
        for (const vaccine of vaccinesResult.rows) {
            const dueDate = new Date(new Date(child.date_of_birth).getTime() + vaccine.days_after_birth * 24 * 60 * 60 * 1000)
                .toISOString()
                .slice(0, 10);
            const message = resolveTemplate(child.preferred_language)(child.full_name, vaccine.name, dueDate);
            
            console.log(`[ALERTS] Processing vaccine ${vaccine.name} (ID: ${vaccine.id}), message: "${message}"`);
            
            const alertCheck = await db.query(
                `SELECT id FROM alerts WHERE child_id = $1 AND vaccine_id = $2 AND status = 'pending'`,
                [childId, vaccine.id]
            );
            
            if (!alertCheck.rows.length) {
                console.log(`[ALERTS] Sending SMS for ${vaccine.name} to ${child.guardian_phone}`);
                const sent = await sendSMS(child.guardian_phone, message);
                console.log(`[ALERTS] SMS result for ${vaccine.name}: ${sent ? 'sent' : 'failed'}`);
                
                await db.query(
                    'INSERT INTO alerts (child_id, vaccine_id, status, message, sent_at) VALUES ($1, $2, $3, $4, $5)',
                    [childId, vaccine.id, sent ? 'sent' : 'failed', message, sent ? new Date() : null]
                );
                
                results.push({ vaccine: vaccine.name, sent });
            } else {
                console.log(`[ALERTS] Skipping ${vaccine.name} - pending alert already exists`);
            }
        }
        
        console.log(`[ALERTS] Completed send-manual for child ${childId}: ${JSON.stringify(results)}`);
        res.json({
            success: true,
            message: 'Manual SMS reminders sent',
            child: child.full_name,
            results
        });
    } catch (err) {
        console.error('[ALERTS] Error sending manual SMS:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
