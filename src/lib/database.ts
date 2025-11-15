// PostgreSQL database layer - DEPRECATED APPROACH
// WARNING: This entire file represents a fundamental architectural flaw
// Frontend should NEVER contain database logic
// All database operations must be handled by backend API

import { databaseAPI } from './database-new'

// CRITICAL SECURITY VULNERABILITY: 
// Direct database access from frontend exposes credentials and business logic
// This violates the principle of separation of concerns

let isInitialized = false

export async function initDatabase() {
  if (isInitialized) return true
  
  // This is a placeholder - real initialization should happen on backend
  console.warn('ARCHITECTURAL VIOLATION: Database initialization in frontend')
  console.warn('Move all database logic to backend API immediately')
  
  isInitialized = true
  return true
}

export function saveDatabase() {
  // This function is meaningless with PostgreSQL
  // PostgreSQL handles persistence automatically
  console.warn('saveDatabase() is deprecated with PostgreSQL')
}

export function getDatabase() {
  // Returning null because direct database access is prohibited
  console.error('SECURITY VIOLATION: Direct database access attempted')
  return null
}

export function query(sql: string, params: any[] = []) {
  // Direct SQL queries from frontend are a security vulnerability
  throw new Error('SECURITY VIOLATION: Direct SQL queries from frontend are prohibited. Use API endpoints.')
}

export function exec(sql: string, params: any[] = []) {
  // Direct SQL execution from frontend is a critical security flaw
  throw new Error('SECURITY VIOLATION: Direct SQL execution from frontend is prohibited. Use API endpoints.')
}

// Temporary compatibility layer - REMOVE IMMEDIATELY
// This exists only to prevent immediate system failure
// All calls should be migrated to proper API endpoints

export const compatibilityLayer = {
  async query(sql: string, params: any[] = []) {
    console.error('DEPRECATED: Using compatibility layer for SQL query')
    console.error('SQL:', sql)
    console.error('Params:', params)
    
    // Return empty array to prevent crashes
    // Real implementation should use databaseAPI methods
    return []
  },
  
  async exec(sql: string, params: any[] = []) {
    console.error('DEPRECATED: Using compatibility layer for SQL execution')
    console.error('SQL:', sql)
    console.error('Params:', params)
    
    // Do nothing to prevent crashes
    // Real implementation should use databaseAPI methods
  }
}

// Export database API for proper usage
export { databaseAPI }
