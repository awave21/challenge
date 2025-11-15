-- Migration: Add telegram_channels table
-- This migration adds support for storing Telegram channels/groups information

CREATE TABLE IF NOT EXISTS telegram_channels (
    id SERIAL PRIMARY KEY,
    telegram_id BIGINT UNIQUE NOT NULL,
    title VARCHAR(500) NOT NULL,
    username VARCHAR(255),
    type VARCHAR(50) NOT NULL CHECK (type IN ('channel', 'group', 'supergroup')),
    member_count INTEGER,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_activity TIMESTAMP WITH TIME ZONE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_telegram_channels_telegram_id ON telegram_channels(telegram_id);
CREATE INDEX IF NOT EXISTS idx_telegram_channels_type ON telegram_channels(type);
CREATE INDEX IF NOT EXISTS idx_telegram_channels_is_active ON telegram_channels(is_active);
CREATE INDEX IF NOT EXISTS idx_telegram_channels_username ON telegram_channels(username) WHERE username IS NOT NULL;

-- Comments
COMMENT ON TABLE telegram_channels IS 'Telegram channels and groups where the bot is active';
COMMENT ON COLUMN telegram_channels.telegram_id IS 'Unique Telegram channel/group ID';
COMMENT ON COLUMN telegram_channels.type IS 'Type of chat: channel, group, or supergroup';
COMMENT ON COLUMN telegram_channels.is_active IS 'Whether the bot is still active in this channel';