-- Migration: Add role column to users table
-- This fixes the fundamental architectural issue where roles existed only in code

-- Add role column with default 'user' value
ALTER TABLE users ADD COLUMN role VARCHAR(20) DEFAULT 'user' NOT NULL;

-- Add constraint to ensure only valid roles
ALTER TABLE users ADD CONSTRAINT chk_users_role_valid 
  CHECK (role IN ('user', 'admin', 'owner'));

-- Create index for role-based queries
CREATE INDEX idx_users_role ON users(role);

-- Update existing users to have 'user' role (they're already defaulted, but explicit is better)
UPDATE users SET role = 'user' WHERE role IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN users.role IS 'User role: user, admin, or owner';

-- Show current state
SELECT 'Migration completed. Current users:' as status;
SELECT id, telegram_id, username, role FROM users ORDER BY id;