const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { calculateAgeInMonths, toDateOnly } = require('../utils/date');

const ALLOWED_LANGUAGES = ['English', 'Yoruba', 'Hausa', 'Igbo'];
const ALLOWED_STATUSES = ['active', 'defaulted', 'completed'];

const validatePhone = (phone) => typeof phone === 'string' && /^\+?\d{10,15}$/.test(phone.trim());

const buildChildSchedule = async (childId, dob) => {
    const vaccineResult = await db.query('SELECT * FROM vaccines ORDER BY days_after_birth');
    const vaccinationResult = await db.query(
        `SELECT vaccine_id, administered_date, notes
         FROM vaccinations
         WHERE child_id = $1`,
        [childId]
    );

    const completedByVaccineId = new Map(
        vaccinationResult.rows.map((record) => [record.vaccine_id, record])
    );

    return vaccineResult.rows.map((vaccine) => {
        const dueDate = new Date(dob);
        dueDate.setDate(dueDate.getDate() + vaccine.days_after_birth);

        const record = completedByVaccineId.get(vaccine.id);
        const dueDateOnly = toDateOnly(dueDate);
        const todayOnly = toDateOnly(new Date());

        let status = 'pending';
        if (record) {
            status = 'completed';
        } else if (dueDateOnly && todayOnly && dueDateOnly < todayOnly) {
            status = 'overdue';
        }

        return {
            ...vaccine,
            due_date: dueDate.toISOString().slice(0, 10),
            administered_date: record ? record.administered_date : null,
            notes: record ? record.notes : null,
            status
        };
    });
};

// Register a new child
router.post('/', authenticateToken, authorizeRoles('doctor', 'nurse'), async (req, res) => {
    const { full_name, date_of_birth, guardian_phone, preferred_language, parent_id } = req.body;

    if (!full_name || !date_of_birth || !guardian_phone || !parent_id) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    if (!validatePhone(guardian_phone)) {
        return res.status(400).json({ error: 'guardian_phone must be a valid phone number' });
    }

    if (preferred_language && !ALLOWED_LANGUAGES.includes(preferred_language)) {
        return res.status(400).json({ error: 'preferred_language is invalid' });
    }

    try {
        const dob = toDateOnly(date_of_birth);
        const now = toDateOnly(new Date());
        const ageInMonths = calculateAgeInMonths(date_of_birth);

        if (!dob) {
            return res.status(400).json({ error: 'date_of_birth must be a valid date' });
        }

        if (ageInMonths > 12) {
            return res.status(400).json({ error: 'Child must be 12 months or younger for registration' });
        }
        if (dob > now) {
            return res.status(400).json({ error: 'Date of birth cannot be in the future' });
        }

        const parentResult = await db.query(
            'SELECT id, role, phone FROM users WHERE id = $1',
            [parent_id]
        );

        if (!parentResult.rows.length || parentResult.rows[0].role !== 'parent') {
            return res.status(400).json({ error: 'parent_id must reference an existing parent user' });
        }

        const result = await db.query(
            'INSERT INTO children (full_name, date_of_birth, guardian_phone, preferred_language, parent_id) VALUES ($1, $2, $3, $4, $5) RETURNING id',
            [full_name.trim(), date_of_birth, guardian_phone.trim(), preferred_language || 'English', parent_id]
        );

        res.status(201).json({ message: 'Child registered successfully', childId: result.rows[0].id });
    } catch (err) {
        if (err.code === '23514') {
            return res.status(400).json({ error: 'Invalid registration input values' });
        }
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/vaccines/schedule', authenticateToken, async (req, res) => {
    try {
        const result = await db.query('SELECT * FROM vaccines ORDER BY days_after_birth');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// List children
router.get('/', authenticateToken, async (req, res) => {
    try {
        let result;
        if (req.user.role === 'parent') {
            result = await db.query('SELECT * FROM children WHERE parent_id = $1', [req.user.id]);
        } else {
            result = await db.query('SELECT * FROM children');
        }
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get child details
router.get('/:id', authenticateToken, async (req, res) => {
    const childId = req.params.id;

    try {
        const childResult = await db.query('SELECT * FROM children WHERE id = $1', [childId]);
        if (childResult.rows.length === 0) {
            return res.status(404).json({ error: 'Child not found' });
        }

        const child = childResult.rows[0];
        if (req.user.role === 'parent' && child.parent_id !== req.user.id) {
            return res.status(403).json({ error: 'Access denied' });
        }

        res.json(child);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get vaccination schedule and records for a child
router.get('/:id/vaccines', authenticateToken, async (req, res) => {
    const childId = req.params.id;

    try {
        const childResult = await db.query('SELECT * FROM children WHERE id = $1', [childId]);
        if (!childResult.rows.length) {
            return res.status(404).json({ error: 'Child not found' });
        }

        const child = childResult.rows[0];
        if (req.user.role === 'parent' && child.parent_id !== req.user.id) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const schedule = await buildChildSchedule(child.id, child.date_of_birth);
        res.json({ child_id: child.id, child_name: child.full_name, schedule });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Parent updates own child language/phone preferences
router.put('/:id', authenticateToken, authorizeRoles('parent'), async (req, res) => {
    const childId = req.params.id;
    const { preferred_language, guardian_phone } = req.body;

    if (!preferred_language && !guardian_phone) {
        return res.status(400).json({ error: 'No updatable fields provided' });
    }

    if (preferred_language && !ALLOWED_LANGUAGES.includes(preferred_language)) {
        return res.status(400).json({ error: 'preferred_language is invalid' });
    }

    if (guardian_phone && !validatePhone(guardian_phone)) {
        return res.status(400).json({ error: 'guardian_phone must be a valid phone number' });
    }

    try {
        const childResult = await db.query('SELECT * FROM children WHERE id = $1', [childId]);
        if (!childResult.rows.length) {
            return res.status(404).json({ error: 'Child not found' });
        }

        const child = childResult.rows[0];
        if (child.parent_id !== req.user.id) {
            return res.status(403).json({ error: 'Access denied' });
        }

        await db.query(
            `UPDATE children
             SET preferred_language = COALESCE($1, preferred_language),
                 guardian_phone = COALESCE($2, guardian_phone)
             WHERE id = $3`,
            [preferred_language || null, guardian_phone ? guardian_phone.trim() : null, childId]
        );

        res.json({ message: 'Child preferences updated successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Mark vaccine as administered
router.post('/:id/vaccines/:vid', authenticateToken, authorizeRoles('doctor'), async (req, res) => {
    const childId = req.params.id;
    const vaccineId = req.params.vid;
    const { administered_date, notes } = req.body;

    if (!administered_date) {
        return res.status(400).json({ error: 'Administered date is required' });
    }

    try {
        const childResult = await db.query('SELECT id FROM children WHERE id = $1', [childId]);
        if (!childResult.rows.length) {
            return res.status(404).json({ error: 'Child not found' });
        }

        const vaccineResult = await db.query('SELECT id FROM vaccines WHERE id = $1', [vaccineId]);
        if (!vaccineResult.rows.length) {
            return res.status(404).json({ error: 'Vaccine not found' });
        }

        const duplicateCheck = await db.query(
            'SELECT id FROM vaccinations WHERE child_id = $1 AND vaccine_id = $2',
            [childId, vaccineId]
        );
        if (duplicateCheck.rows.length) {
            return res.status(409).json({ error: 'This vaccine has already been marked as administered for the child' });
        }

        await db.query(
            'INSERT INTO vaccinations (child_id, vaccine_id, administered_date, notes, administered_by) VALUES ($1, $2, $3, $4, $5)',
            [childId, vaccineId, administered_date, notes, req.user.id]
        );

        res.json({ message: 'Vaccine record updated successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update child status
router.put('/:id/status', authenticateToken, authorizeRoles('doctor'), async (req, res) => {
    const childId = req.params.id;
    const { status } = req.body;

    if (!status) {
        return res.status(400).json({ error: 'Status is required' });
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
    }

    try {
        const result = await db.query('UPDATE children SET status = $1 WHERE id = $2 RETURNING id', [status, childId]);
        if (!result.rows.length) {
            return res.status(404).json({ error: 'Child not found' });
        }
        res.json({ message: 'Child status updated successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
