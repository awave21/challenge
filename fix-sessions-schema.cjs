const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function fixSessionsSchema() {
  const client = await pool.connect();
  
  try {
    console.log('🔧 FIXING: Database schema for user_sessions');
    
    // Check if user_sessions table exists
    const tableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'user_sessions'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('📋 CREATING: user_sessions table');
      await client.query(`
        CREATE TABLE user_sessions (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          session_token VARCHAR(64) UNIQUE NOT NULL,
          ip_address INET,
          user_agent TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
          last_used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
          expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
          is_active BOOLEAN DEFAULT TRUE NOT NULL,
          revoked_at TIMESTAMP WITH TIME ZONE,
          revoked_reason VARCHAR(255)
        );
      `);
      
      console.log('📊 CREATING: Indexes for user_sessions');
      await client.query(`
        CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
        CREATE INDEX idx_user_sessions_token ON user_sessions(session_token);
        CREATE INDEX idx_user_sessions_active ON user_sessions(is_active, expires_at);
        CREATE INDEX idx_user_sessions_expires ON user_sessions(expires_at);
      `);
    } else {
      console.log('📋 CHECKING: user_sessions columns');
      
      // Check if last_used_at column exists
      const columnCheck = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.columns 
          WHERE table_schema = 'public' 
          AND table_name = 'user_sessions'
          AND column_name = 'last_used_at'
        );
      `);
      
      if (!columnCheck.rows[0].exists) {
        console.log('🔧 ADDING: last_used_at column');
        await client.query(`
          ALTER TABLE user_sessions 
          ADD COLUMN last_used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL;
        `);
      }
    }
    
    // Check if security_events table exists
    const securityTableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'security_events'
      );
    `);
    
    if (!securityTableCheck.rows[0].exists) {
      console.log('🔒 CREATING: security_events table');
      await client.query(`
        CREATE TABLE security_events (
          id SERIAL PRIMARY KEY,
          event_type VARCHAR(100) NOT NULL,
          ip_address INET,
          user_agent TEXT,
          details JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
        );
      `);
      
      await client.query(`
        CREATE INDEX idx_security_events_type ON security_events(event_type);
        CREATE INDEX idx_security_events_created_at ON security_events(created_at);
        CREATE INDEX idx_security_events_ip ON security_events(ip_address);
      `);
    }
    
    console.log('✅ SUCCESS: Database schema fixed');
    console.log('🔄 RESTART: Server to apply changes');
    
  } catch (error) {
    console.error('❌ ERROR:', error.message);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

fixSessionsSchema().catch(console.error);