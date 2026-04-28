-- Immunization Reminder System Schema (PostgreSQL)

-- Users table for authentication and RBAC
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    role VARCHAR(20) NOT NULL CHECK (role IN ('doctor', 'nurse', 'parent')),
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    preferred_language VARCHAR(20) DEFAULT 'English' CHECK (preferred_language IN ('English', 'Yoruba', 'Hausa', 'Igbo')),
    sms_notifications_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Children table
CREATE TABLE IF NOT EXISTS children (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    date_of_birth DATE NOT NULL,
    guardian_phone VARCHAR(20) NOT NULL,
    preferred_language VARCHAR(20) DEFAULT 'English' CHECK (preferred_language IN ('English', 'Yoruba', 'Hausa', 'Igbo')),
    parent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'defaulted', 'completed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_age CHECK (date_of_birth <= CURRENT_DATE AND date_of_birth >= CURRENT_DATE - INTERVAL '12 months')
);

-- Vaccines master data
CREATE TABLE IF NOT EXISTS vaccines (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    dose_number INTEGER NOT NULL,
    days_after_birth INTEGER NOT NULL,
    UNIQUE(name, dose_number)
);

-- Vaccination records
CREATE TABLE IF NOT EXISTS vaccinations (
    id SERIAL PRIMARY KEY,
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    vaccine_id INTEGER NOT NULL REFERENCES vaccines(id),
    administered_date DATE NOT NULL,
    notes TEXT,
    administered_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(child_id, vaccine_id)
);

-- Alert logs
CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    child_id INTEGER NOT NULL REFERENCES children(id) ON DELETE CASCADE,
    vaccine_id INTEGER NOT NULL REFERENCES vaccines(id),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
    sent_at TIMESTAMP WITH TIME ZONE,
    message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_children_parent_id ON children(parent_id);
CREATE INDEX IF NOT EXISTS idx_children_status ON children(status);
CREATE INDEX IF NOT EXISTS idx_vaccinations_child_id ON vaccinations(child_id);
CREATE INDEX IF NOT EXISTS idx_alerts_status_created ON alerts(status, created_at DESC);

-- Seed vaccine data
INSERT INTO vaccines (name, dose_number, days_after_birth) VALUES
('OPV', 0, 0),
('OPV', 1, 42),
('OPV', 2, 70),
('OPV', 3, 98)
ON CONFLICT DO NOTHING;
