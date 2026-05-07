const request = require('supertest');
const app = require('../app');
const db = require('../config/db');

jest.mock('../config/db');

describe('Auth API', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('POST /api/v1/auth/register', () => {
        test('should register a new user successfully', async () => {
            db.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });

            const response = await request(app)
                .post('/api/v1/auth/register')
                .send({
                    role: 'doctor',
                    name: 'Dr. Smith',
                    phone: '+1234567890',
                    password: 'password123'
                });

            expect(response.statusCode).toBe(201);
            expect(response.body.message).toBe('User registered successfully');
            expect(db.query).toHaveBeenCalledTimes(1);
        });

        test('should return 400 for missing fields', async () => {
            const response = await request(app)
                .post('/api/v1/auth/register')
                .send({
                    role: 'doctor'
                });

            expect(response.statusCode).toBe(400);
            expect(response.body.error).toBe('All fields are required');
        });
    });
});
