// New PostgreSQL-based database layer
// WARNING: This is a conceptual implementation
// In production, all database operations must be handled by backend API

import type { User, Challenge, Submission, BannedWord } from '../types/database'

// Mock API endpoints - these should point to actual backend
const API_BASE = '/api'

class DatabaseAPI {
  private async request(endpoint: string, options: RequestInit = {}) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    })

    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`)
    }

    return response.json()
  }

  // Users API
  async getUsers(): Promise<User[]> {
    return this.request('/users')
  }

  async getUserById(id: number): Promise<User | null> {
    try {
      return await this.request(`/users/${id}`)
    } catch {
      return null
    }
  }

  async getUserByTelegramId(telegramId: number): Promise<User | null> {
    try {
      return await this.request(`/users/telegram/${telegramId}`)
    } catch {
      return null
    }
  }

  async getLeaderboard(limit: number = 10): Promise<User[]> {
    return this.request(`/users/leaderboard?limit=${limit}`)
  }

  async updateUserPoints(userId: number, points: number): Promise<void> {
    await this.request(`/users/${userId}/points`, {
      method: 'PATCH',
      body: JSON.stringify({ points })
    })
  }

  async blockUser(userId: number): Promise<void> {
    await this.request(`/users/${userId}/block`, { method: 'POST' })
  }

  async unblockUser(userId: number): Promise<void> {
    await this.request(`/users/${userId}/unblock`, { method: 'POST' })
  }

  async createUser(telegramId: number, username: string | null, firstName: string | null, lastName: string | null): Promise<void> {
    await this.request('/users', {
      method: 'POST',
      body: JSON.stringify({ telegramId, username, firstName, lastName })
    })
  }

  // Challenges API
  async getChallenges(): Promise<Challenge[]> {
    return this.request('/challenges')
  }

  async getActiveChallenges(): Promise<Challenge[]> {
    return this.request('/challenges/active')
  }

  async getChallengeById(id: number): Promise<Challenge | null> {
    try {
      return await this.request(`/challenges/${id}`)
    } catch {
      return null
    }
  }

  async createChallenge(title: string, description: string, hashtag: string, points: number, date: string): Promise<void> {
    await this.request('/challenges', {
      method: 'POST',
      body: JSON.stringify({ title, description, hashtag, points, date })
    })
  }

  // Submissions API
  async getSubmissions(): Promise<Submission[]> {
    return this.request('/submissions')
  }

  async getSubmissionsByUser(userId: number): Promise<Submission[]> {
    return this.request(`/submissions/user/${userId}`)
  }

  async createSubmission(userId: number, challengeId: number, messageText: string, hashtags: string, pointsAwarded: number): Promise<void> {
    await this.request('/submissions', {
      method: 'POST',
      body: JSON.stringify({ userId, challengeId, messageText, hashtags, pointsAwarded })
    })
  }

  // Banned Words API
  async getBannedWords(): Promise<BannedWord[]> {
    return this.request('/banned-words')
  }

  async getActiveBannedWords(): Promise<BannedWord[]> {
    return this.request('/banned-words/active')
  }

  async createBannedWord(word: string): Promise<void> {
    await this.request('/banned-words', {
      method: 'POST',
      body: JSON.stringify({ word })
    })
  }

  // Stats API
  async getStats() {
    return this.request('/stats')
  }
}

export const databaseAPI = new DatabaseAPI()

// Temporary fallback to old SQLite system until backend is ready
let useFallback = true

export function setUseFallback(value: boolean) {
  useFallback = value
}

// Import old database functions as fallback
import { query as sqliteQuery, exec as sqliteExec } from './database'

export async function query(sql: string, params: any[] = []) {
  if (useFallback) {
    return sqliteQuery(sql, params)
  }
  throw new Error('Direct SQL queries not supported with PostgreSQL. Use API methods.')
}

export async function exec(sql: string, params: any[] = []) {
  if (useFallback) {
    return sqliteExec(sql, params)
  }
  throw new Error('Direct SQL execution not supported with PostgreSQL. Use API methods.')
}