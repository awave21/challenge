import httpClient from './httpClient';
import type { User, Challenge, Submission, BannedWord } from '../types/database';

// API Response types with proper type safety
interface ApiResponse<T> {
  [key: string]: T;
}

interface UsersPaginatedResponse {
  users: User[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

interface ChallengesPaginatedResponse {
  challenges: Challenge[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

interface SubmissionsPaginatedResponse {
  submissions: Submission[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

interface BannedWordsPaginatedResponse {
  banned_words: BannedWord[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

interface StatsResponse {
  stats: {
    users: {
      total: number;
      active: number;
      blocked: number;
    };
    challenges: {
      total: number;
      active: number;
      inactive: number;
    };
    submissions: {
      total: number;
      today: number;
      today_points: number;
    };
    points: {
      total: number;
    };
    activity: {
      active_users_week: number;
    };
    banned_words: {
      total: number;
      active: number;
    };
  };
  generated_at: string;
}

// User API - Secure HTTP-based implementation
export const userApi = {
  async getAll(limit = 10, offset = 0, search?: string): Promise<User[]> {
    const params: any = { limit, offset };
    if (search && search.trim()) {
      params.search = search.trim();
    }
    console.log('userApi.getAll called with params:', params);
    
    // Используем roles API для получения пользователей с ролями
    try {
      const rolesResponse = await httpClient.get<{
        success: boolean;
        data: {
          users: User[];
          pagination: any;
        };
      }>('/roles/users', params);
      
      console.log('Roles API response:', rolesResponse);
      
      if (rolesResponse.success && rolesResponse.data && rolesResponse.data.users) {
        console.log('Using roles API data, users count:', rolesResponse.data.users.length);
        return rolesResponse.data.users;
      }
    } catch (error) {
      console.warn('Failed to get users with roles, falling back to basic users API:', error);
    }
    
    // Fallback к обычному API пользователей
    const response = await httpClient.get<UsersPaginatedResponse>('/users', params);
    return response.users;
  },

  async getById(id: number): Promise<User | null> {
    try {
      const response = await httpClient.get<ApiResponse<User>>(`/users/${id}`);
      return response.user;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async getByTelegramId(telegramId: number): Promise<User | null> {
    try {
      const response = await httpClient.get<ApiResponse<User>>(`/users/telegram/${telegramId}`);
      return response.user;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async getLeaderboard(limit = 10): Promise<User[]> {
    const response = await httpClient.get<{ leaderboard: User[] }>('/users/leaderboard', { limit });
    return response.leaderboard;
  },

  async updatePoints(userId: number, points: number): Promise<User> {
    const response = await httpClient.patch<ApiResponse<User>>(`/users/${userId}/points`, { points });
    return response.user;
  },

  async addPoints(userId: number, points: number): Promise<User> {
    const response = await httpClient.patch<ApiResponse<User>>(`/users/${userId}/points/add`, { points });
    return response.user;
  },

  async block(userId: number): Promise<User> {
    const response = await httpClient.post<ApiResponse<User>>(`/users/${userId}/block`);
    return response.user;
  },

  async unblock(userId: number): Promise<User> {
    const response = await httpClient.post<ApiResponse<User>>(`/users/${userId}/unblock`);
    return response.user;
  },

  async create(telegramId: number, username: string | null, firstName: string | null, lastName: string | null): Promise<User> {
    const response = await httpClient.post<ApiResponse<User>>('/users', {
      telegram_id: telegramId,
      username,
      first_name: firstName,
      last_name: lastName
    });
    return response.user;
  },

  async update(id: number, username: string | null, firstName: string | null, lastName: string | null): Promise<User> {
    const response = await httpClient.put<ApiResponse<User>>(`/users/${id}`, {
      username,
      first_name: firstName,
      last_name: lastName
    });
    return response.user;
  },

  async updateByTelegramId(telegramId: number, username: string | null, firstName: string | null, lastName: string | null): Promise<User> {
    const response = await httpClient.put<ApiResponse<User>>(`/users/telegram/${telegramId}`, {
      username,
      first_name: firstName,
      last_name: lastName
    });
    return response.user;
  },

  async delete(userId: number): Promise<{ message: string; deletedUser: any }> {
    const response = await httpClient.delete<{ message: string; deletedUser: any }>(`/users/${userId}`);
    return response;
  }
};

// Challenge API - Secure HTTP-based implementation
export const challengeApi = {
  async getAll(limit = 10, offset = 0, includeUnpublished = false): Promise<Challenge[]> {
    const params: any = { limit, offset };
    if (includeUnpublished) {
      params.include_unpublished = 'true';
    }
    const response = await httpClient.get<ChallengesPaginatedResponse>('/challenges', params);
    return response.challenges;
  },

  async getActive(limit = 10): Promise<Challenge[]> {
    const response = await httpClient.get<{ challenges: Challenge[] }>('/challenges/active', { limit });
    return response.challenges;
  },

  async getById(id: number): Promise<Challenge | null> {
    try {
      const response = await httpClient.get<ApiResponse<Challenge>>(`/challenges/${id}`);
      return response.challenge;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async create(title: string, description: string, hashtag: string, points: number, date: string): Promise<Challenge> {
    const payload = {
      title,
      description,
      hashtag,
      points,
      date
    };
    
    const response = await httpClient.post<ApiResponse<Challenge>>('/challenges', payload);
    return response.challenge;
  },

  async update(id: number, title: string, description: string, hashtag: string, points: number): Promise<Challenge> {
    const response = await httpClient.put<ApiResponse<Challenge>>(`/challenges/${id}`, {
      title,
      description,
      hashtag,
      points
    });
    return response.challenge;
  },

  async delete(id: number, force = false): Promise<{ message: string; deletedSubmissions?: number }> {
    const params = force ? { force: 'true' } : undefined;
    return await httpClient.delete(`/challenges/${id}`, params);
  },

  async toggleActive(id: number): Promise<Challenge> {
    const response = await httpClient.patch<ApiResponse<Challenge>>(`/challenges/${id}/toggle`);
    return response.challenge;
  }
};

// Submission API - Secure HTTP-based implementation
export const submissionApi = {
  async getAll(limit = 10, offset = 0): Promise<Submission[]> {
    const response = await httpClient.get<SubmissionsPaginatedResponse>('/submissions', { limit, offset });
    return response.submissions;
  },

  async getByUser(userId: number, limit = 10, offset = 0): Promise<Submission[]> {
    const response = await httpClient.get<SubmissionsPaginatedResponse>(`/submissions/user/${userId}`, { limit, offset });
    return response.submissions;
  },

  async getByChallenge(challengeId: number, limit = 10, offset = 0): Promise<Submission[]> {
    const response = await httpClient.get<SubmissionsPaginatedResponse>(`/submissions/challenge/${challengeId}`, { limit, offset });
    return response.submissions;
  },

  async create(userId: number, challengeId: number, messageText: string, hashtags: string, pointsAwarded: number): Promise<Submission> {
    const response = await httpClient.post<ApiResponse<Submission>>('/submissions', {
      user_id: userId,
      challenge_id: challengeId,
      message_text: messageText,
      hashtags,
      points_awarded: pointsAwarded
    });
    return response.submission;
  },

  async getTodayStats(): Promise<{ count: number; total_points: number }> {
    const response = await httpClient.get<{ today_stats: { submission_count: number; total_points: number } }>('/submissions/stats/today');
    return {
      count: response.today_stats.submission_count,
      total_points: response.today_stats.total_points
    };
  }
};

// Banned Word API - Secure HTTP-based implementation
export const bannedWordApi = {
  async getAll(limit = 1000, offset = 0): Promise<BannedWord[]> {
    return await httpClient.get<BannedWord[]>('/banned-words/all', { limit });
  },

  async getActive(): Promise<BannedWord[]> {
    return await httpClient.get<BannedWord[]>('/banned-words/active');
  },

  async create(word: string): Promise<BannedWord> {
    const response = await httpClient.post<ApiResponse<BannedWord>>('/banned-words', { word });
    return response.banned_word;
  },

  async delete(id: number): Promise<void> {
    await httpClient.delete(`/banned-words/${id}`);
  },

  async toggleActive(id: number): Promise<BannedWord> {
    const response = await httpClient.patch<ApiResponse<BannedWord>>(`/banned-words/${id}/toggle`);
    return response.banned_word;
  },

  async checkText(text: string): Promise<{ contains_banned_words: boolean; banned_words_found: string[]; is_clean: boolean }> {
    return httpClient.post('/banned-words/check', { text });
  }
};

// Stats API - Secure HTTP-based implementation
export async function getStats(): Promise<StatsResponse['stats']> {
  const response = await httpClient.get<StatsResponse>('/stats');
  return response.stats;
}

// User Stats API - Get specific user statistics including rank
export async function getUserStats(userId: number): Promise<{
  user: User;
  stats: {
    total_submissions: number;
    total_points_earned: number;
    challenges_participated: number;
    first_submission: string | null;
    last_submission: string | null;
    rank: number | null;
  };
}> {
  const response = await httpClient.get<{
    user: User;
    stats: {
      total_submissions: number;
      total_points_earned: number;
      challenges_participated: number;
      first_submission: string | null;
      last_submission: string | null;
      rank: number | null;
    };
  }>(`/stats/users/${userId}`);
  return response;
}

// Moderation API - новые методы для мониторинга AI
export const moderationApi = {
  async getApiUsage(days = 30, provider?: string): Promise<{
    total_stats: Array<{
      provider: string;
      total_requests: number;
      successful_requests: number;
      failed_requests: number;
      total_tokens: number;
      total_cost_usd: number;
      avg_processing_time_ms: number;
    }>;
    recent_errors: Array<{
      provider: string;
      error_message: string;
      created_at: string;
      error_count: number;
    }>;
    period_days: number;
  }> {
    const params: any = { days };
    if (provider) params.provider = provider;
    return httpClient.get('/moderation/api-usage', params);
  },

  async getPrompts(provider?: string, activeOnly = true): Promise<Array<{
    id: number;
    provider: string;
    prompt_type: string;
    content: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  }>> {
    const params: any = { active_only: activeOnly };
    if (provider) params.provider = provider;
    return httpClient.get('/moderation/prompts', params);
  },

  async savePrompt(provider: string, promptType: string, content: string): Promise<{ success: boolean; message: string }> {
    return httpClient.post('/moderation/prompts', {
      provider,
      prompt_type: promptType,
      content
    });
  },

  async getAnalyzedMessages(page = 1, limit = 50, provider?: string, successOnly?: boolean, days = 7): Promise<{
    data: Array<{
      id: number;
      provider: string;
      endpoint: string;
      success: boolean;
      error_message?: string;
      tokens_used: number;
      cost_usd: number;
      processing_time_ms: number;
      request_data: any;
      response_data: any;
      created_at: string;
    }>;
    total: number;
    page: number;
    limit: number;
  }> {
    const params: any = { page, limit, days };
    if (provider) params.provider = provider;
    if (successOnly !== undefined) params.success_only = successOnly;
    return httpClient.get('/moderation/analyzed-messages', params);
  }
};

// Health check
export async function healthCheck(): Promise<{ status: string; timestamp: string; uptime: number }> {
  return httpClient.healthCheck();
}