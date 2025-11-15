import { httpClient } from './httpClient'

export interface TelegramBotStatus {
  isConnected: boolean
  botInfo?: {
    id: number
    username: string
    first_name: string
    can_join_groups: boolean
    can_read_all_group_messages: boolean
    supports_inline_queries: boolean
  }
  error?: string
}

export interface TelegramChannel {
  id: number
  title: string
  username?: string | null
  type: 'channel' | 'group' | 'supergroup'
  member_count?: number | null
  description?: string | null
}

export const telegramApi = {
  async getBotStatus(): Promise<TelegramBotStatus> {
    return await httpClient.get<TelegramBotStatus>('/telegram/status')
  },

  async getChannels(): Promise<TelegramChannel[]> {
    return await httpClient.get<TelegramChannel[]>('/telegram/channels')
  },

  async addChannel(channel: TelegramChannel): Promise<void> {
    const payload = {
      telegram_id: channel.id,
      title: channel.title,
      username: channel.username,
      type: channel.type,
      member_count: channel.member_count,
      description: channel.description
    }
    await httpClient.post('/telegram/channels', payload)
  },

  async removeChannel(channelId: number): Promise<void> {
    await httpClient.delete(`/telegram/channels/${channelId}`)
  },

  async getChannelInfo(username: string): Promise<TelegramChannel> {
    return await httpClient.get<TelegramChannel>(`/telegram/channels/info/${username}`)
  }
}