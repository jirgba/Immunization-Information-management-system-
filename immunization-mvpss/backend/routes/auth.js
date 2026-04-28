const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const { authenticateToken } = require('../middleware/auth');

const ALLOWED_ROLES = ['doctor', 'nurse', 'parent'];
const ALLOWED_LANGUAGES = ['English', 'Yoruba', 'Hausa', 'Igbo'];
const validatePhone = (phone) => typeof phone === 'string' && /^\+?\d{10,15}$/.test(phone.trim());

// Register a new user
router.post('/register', async (req, res) => {
    const { role, name, phone, password, preferred_language, sms_notifications_enabled } = req.body;
    console.log(req.body)

    if (!role || !name || !phone || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    if (!ALLOWED_ROLES.includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
    }

    if (!validatePhone(phone)) {
        return res.status(400).json({ error: 'Phone must be a valid phone number' });
    }

    if (typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    if (preferred_language && !ALLOWED_LANGUAGES.includes(preferred_language)) {
        return res.status(400).json({ error: 'Invalid preferred language' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const query = `
INSERT INTO users (
    role,
    name,
    phone,
    password_hash,
    preferred_language,
    sms_notifications_enabled
)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING id;
`;

console.log("QUERY:", JSON.stringify(query));

const values = [
    role,
    name.trim(),
    phone.trim(),
    hashedPassword,
    preferred_language || 'English',
    sms_notifications_enabled ?? true
];

const result = await db.query(query, values);

        res.status(201).json({ message: 'User registered successfully', userId: result.rows[0].id });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(400).json({ error: 'Phone number already registered' });
        }
        console.log(err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Login
router.post('/login', async (req, res) => {
    const { phone, password } = req.body;

    if (!phone || !password) {
        return res.status(400).json({ error: 'Phone and password are required' });
    }

    if (!validatePhone(phone)) {
        return res.status(400).json({ error: 'Phone must be a valid phone number' });
    }

    try {
        const result = await db.query('SELECT * FROM users WHERE phone = $1', [phone.trim()]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid phone or password' });
        }

        const user = result.rows[0];
        const passwordMatch = await bcrypt.compare(password, user.password_hash);

        if (!passwordMatch) {
            return res.status(401).json({ error: 'Invalid phone or password' });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role, name: user.name },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            role: user.role,
            name: user.name,
            id: user.id,
            preferred_language: user.preferred_language,
            sms_notifications_enabled: user.sms_notifications_enabled
        });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get profile
router.get('/profile', authenticateToken, async (req, res) => {
    try {
        const result = await db.query(
            'SELECT id, role, name, phone, preferred_language, sms_notifications_enabled FROM users WHERE id = $1',
            [req.user.id]
        );
        if (!result.rows.length) return res.status(404).json({ error: 'User not found' });
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update profile
router.put('/profile', authenticateToken, async (req, res) => {
    const { name, preferred_language, sms_notifications_enabled } = req.body;

    if (preferred_language && !ALLOWED_LANGUAGES.includes(preferred_language)) {
        return res.status(400).json({ error: 'Invalid preferred language' });
    }

    try {
        await db.query(
            `UPDATE users 
             SET name = COALESCE($1, name),
                 preferred_language = COALESCE($2, preferred_language),
                 sms_notifications_enabled = COALESCE($3, sms_notifications_enabled)
             WHERE id = $4`,
            [
                name ? name.trim() : null,
                preferred_language || null,
                sms_notifications_enabled !== undefined ? sms_notifications_enabled : null,
                req.user.id
            ]
        );
        res.json({ message: 'Profile updated successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
