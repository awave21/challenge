import { httpClient } from './httpClient';
import type {
  ModerationStats,
  ModerationWhitelist,
  ModerationViolation,
  SpamPattern,
  ModerationSettings,
  ModerationQueue,
  SpamDetectionResult,
  ModerationAction,
  ModerationApiToken,
  ModerationApiConnectionStatus,
  ModerationApiTokenValidationResult
} from '../types/telegram';

export const moderationApi = {
  // Статистика модерации
  async getStats(): Promise<ModerationStats> {
    return httpClient.get<ModerationStats>('/moderation/stats');
  },

  // Проверка сообщения на спам
  async checkMessage(messageText: string, telegramId?: number): Promise<SpamDetectionResult> {
    return httpClient.post<SpamDetectionResult>('/moderation/check-message', {
      message_text: messageText,
      telegram_id: telegramId
    });
  },

  // Белый список
  async getWhitelist(page = 1, limit = 50, activeOnly = true) {
    return httpClient.get<{
      data: ModerationWhitelist[];
      total: number;
      page: number;
      limit: number;
    }>('/moderation/whitelist', {
      page, limit, active_only: activeOnly
    });
  },

  async addToWhitelist(data: {
    telegram_id: number;
    username?: string;
    first_name?: string;
    last_name?: string;
    reason?: string;
  }) {
    return httpClient.post<{ success: boolean; message: string }>('/moderation/whitelist', data);
  },

  async removeFromWhitelist(id: number) {
    return httpClient.delete<{ success: boolean; message: string }>(`/moderation/whitelist/${id}`);
  },

  // История нарушений
  async getViolations(params: {
    page?: number;
    limit?: number;
    telegram_id?: number;
    violation_type?: string;
    action_taken?: string;
    days?: number;
  } = {}) {
    return httpClient.get<{
      data: ModerationViolation[];
      total: number;
      page: number;
      limit: number;
    }>('/moderation/violations', params);
  },

  // Паттерны спама
  async getPatterns(activeOnly = true, patternType?: string) {
    return httpClient.get<SpamPattern[]>('/moderation/patterns', {
      active_only: activeOnly,
      pattern_type: patternType
    });
  },

  async addPattern(data: {
    pattern_type: 'url' | 'keyword' | 'regex' | 'phone' | 'email';
    pattern_value: string;
    description?: string;
    severity?: 1 | 2 | 3;
  }) {
    return httpClient.post<{ success: boolean; message: string }>('/moderation/patterns', data);
  },

  async updatePattern(id: number, data: {
    pattern_value?: string;
    description?: string;
    severity?: 1 | 2 | 3;
    is_active?: boolean;
  }) {
    return httpClient.put<{ success: boolean; message: string }>(`/moderation/patterns/${id}`, data);
  },

  async deletePattern(id: number) {
    return httpClient.delete<{ success: boolean; message: string }>(`/moderation/patterns/${id}`);
  },

  // Настройки модерации
  async getSettings(): Promise<ModerationSettings[]> {
    return httpClient.get<ModerationSettings[]>('/moderation/settings');
  },

  async updateSetting(key: string, value: string) {
    return httpClient.put<{ success: boolean; message: string }>(`/moderation/settings/${key}`, { value });
  },

  // Очередь модерации
  async getQueue(page = 1, limit = 50, status = 'pending') {
    return httpClient.get<{
      data: ModerationQueue[];
      total: number;
      page: number;
      limit: number;
    }>('/moderation/queue', {
      page, limit, status
    });
  },

  async reviewMessage(id: number, action: 'approved' | 'rejected', comment?: string) {
    return httpClient.post<{ success: boolean; message: string }>(`/moderation/queue/${id}/review`, {
      action,
      comment
    });
  },

  // API токены для внешних сервисов модерации
  async getApiTokens(): Promise<ModerationApiToken[]> {
    return httpClient.get<ModerationApiToken[]>('/moderation/api-tokens');
  },

  async saveApiToken(data: {
    provider: 'proxyapi';
    token: string;
    description?: string;
  }) {
    return httpClient.post<{ success: boolean; message: string }>('/moderation/api-tokens', data);
  },

  async updateApiToken(id: number, data: {
    token?: string;
    description?: string;
    is_active?: boolean;
  }) {
    return httpClient.put<{ success: boolean; message: string }>(`/moderation/api-tokens/${id}`, data);
  },

  async deleteApiToken(id: number) {
    return httpClient.delete<{ success: boolean; message: string }>(`/moderation/api-tokens/${id}`);
  },

  async validateApiToken(provider: 'proxyapi', token: string): Promise<ModerationApiTokenValidationResult> {
    return httpClient.post<ModerationApiTokenValidationResult>('/moderation/api-tokens/validate', {
      provider,
      token
    });
  },

  async getApiConnectionStatus(): Promise<ModerationApiConnectionStatus[]> {
    return httpClient.get<ModerationApiConnectionStatus[]>('/moderation/api-connection-status');
  },

  async testApiConnection(provider: 'proxyapi'): Promise<ModerationApiConnectionStatus> {
    return httpClient.post<ModerationApiConnectionStatus>('/moderation/api-connection-test', { provider });
  },

  // Получить доступные модели через ProxyAPI
  async getAvailableModels(): Promise<{
    success: boolean;
    models: Array<{
      id: string;
      name: string;
      provider: string;
      description?: string;
      context_length?: number | null;
      pricing?: any;
    }>;
    total: number;
    providers: string[];
    error?: string;
  }> {
    return httpClient.get<{
      success: boolean;
      models: Array<{
        id: string;
        name: string;
        provider: string;
        description?: string;
        context_length?: number | null;
        pricing?: any;
      }>;
      total: number;
      providers: string[];
      error?: string;
    }>('/moderation/available-models');
  },

  // Получить статистику использования API
  async getApiUsageStats(days: number = 30): Promise<{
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
    return httpClient.get<{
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
    }>('/moderation/api-usage', { days });
  },

  // Получить проанализированные сообщения
  async getAnalyzedMessages(page = 1, limit = 20, days = 7) {
    return httpClient.get<{
      data: Array<{
        id: number;
        telegram_id: number;
        username?: string;
        message_text: string;
        is_spam: boolean;
        is_advertisement: boolean;
        contains_banned_words: boolean;
        detected_patterns: any;
        severity_score: number;
        recommended_action: string;
        ai_model_used?: string;
        ai_confidence?: number;
        tokens_used?: number;
        cost_usd?: number;
        analysis_timestamp: string;
      }>;
      total: number;
      page: number;
      limit: number;
    }>('/moderation/analyzed-messages', {
      page,
      limit,
      days
    });
  },

  // Очистить историю проанализированных сообщений
  async clearAnalyzedMessages() {
    return httpClient.delete<{ success: boolean; message: string }>('/moderation/analyzed-messages');
  }
};