const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// View alert logs (admin equivalent: doctor)
router.get('/', authenticateToken, authorizeRoles('doctor'), async (req, res) => {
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

module.exports = router;
