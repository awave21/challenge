// SECURE API IMPLEMENTATION
// This file now uses proper HTTP API calls instead of direct database access
// All operations are handled by secure backend endpoints

import {
  userApi as secureUserApi,
  challengeApi as secureChallengeApi,
  submissionApi as secureSubmissionApi,
  bannedWordApi as secureBannedWordApi,
  getStats as secureGetStats,
  getUserStats as secureGetUserStats
} from './apiClient'

// Re-export secure API implementations
export const userApi = secureUserApi
export const challengeApi = secureChallengeApi
export const submissionApi = secureSubmissionApi
export const bannedWordApi = secureBannedWordApi
export const getStats = secureGetStats
export const getUserStats = secureGetUserStats

// ARCHITECTURAL IMPROVEMENT COMPLETE
// All database operations now use secure HTTP API endpoints
// Frontend no longer has direct database access
