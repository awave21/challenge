const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'challengearsenbot',
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

const migration = `
-- API Usage Tracking Tables
CREATE TABLE IF NOT EXISTS api_usage_logs (
    id SERIAL PRIMARY KEY,
    provider VARCHAR(50) NOT NULL,
    endpoint VARCHAR(100),
    request_data JSONB,
    response_data JSONB,
    tokens_used INTEGER DEFAULT 0,
    cost_usd DECIMAL(10, 6) DEFAULT 0,
    success BOOLEAN DEFAULT true,
    error_message TEXT,
    processing_time_ms INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS moderation_prompts (
    id SERIAL PRIMARY KEY,
    provider VARCHAR(50) NOT NULL,
    prompt_type VARCHAR(50) NOT NULL DEFAULT 'system',
    content TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, prompt_type)
);

-- Insert default prompts
INSERT INTO moderation_prompts (provider, prompt_type, content) VALUES
('huggingface', 'system', 'Analyze this message for toxicity, spam, and inappropriate content. Return a JSON response with toxicity score (0-1), spam probability (0-1), and explanation.'),
('openai', 'system', 'You are a content moderation assistant. Analyze messages for harmful content including spam, toxicity, harassment, and inappropriate material.'),
('yandex', 'system', 'Проанализируйте сообщение на предмет спама, токсичности и неприемлемого контента. Верните оценку от 0 до 1 и объяснение.'),
('local', 'system', 'Local rule-based analysis for spam patterns, banned words, and suspicious content.')
ON CONFLICT (provider, prompt_type) DO NOTHING;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_api_usage_logs_provider ON api_usage_logs(provider);
CREATE INDEX IF NOT EXISTS idx_api_usage_logs_created_at ON api_usage_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_api_usage_logs_success ON api_usage_logs(success);
CREATE INDEX IF NOT EXISTS idx_moderation_prompts_provider ON moderation_prompts(provider);
CREATE INDEX IF NOT EXISTS idx_moderation_prompts_active ON moderation_prompts(is_active);
`;

async function applyMigration() {
  try {
    console.log('Applying API usage tracking migration...');
    await pool.query(migration);
    console.log('✅ Migration applied successfully!');
    
    // Verify tables were created
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('api_usage_logs', 'moderation_prompts')
      ORDER BY table_name;
    `);
    
    console.log('Created tables:', result.rows.map(r => r.table_name));
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

applyMigration();