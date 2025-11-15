import React, { useEffect, useState } from 'react'
import { Bot, Settings as SettingsIcon, Users, Link, CheckCircle, Loader, Power, Plus, Save, Trash2, Search } from 'lucide-react'
import { useDatabase } from '../contexts/DatabaseContext'
import { telegramApi, type TelegramBotStatus, type TelegramChannel } from '../lib/telegramApi'

export function Settings() {
  const { isInitialized } = useDatabase()
  
  // Telegram bot state
  const [botStatus, setBotStatus] = useState<TelegramBotStatus | null>(null)
  const [connectedChannels, setConnectedChannels] = useState<TelegramChannel[]>([])
  const [isLoadingBot, setIsLoadingBot] = useState(false)
  const [isLoadingChannels, setIsLoadingChannels] = useState(false)
  
  // Manual channel addition state
  const [isAddingChannel, setIsAddingChannel] = useState(false)
  const [isLoadingChannelInfo, setIsLoadingChannelInfo] = useState(false)
  const [channelUsername, setChannelUsername] = useState('')
  const [channelInfo, setChannelInfo] = useState<TelegramChannel | null>(null)

  useEffect(() => {
    if (isInitialized) {
      loadBotStatus()
      loadConnectedChannels()
    }
  }, [isInitialized])

  const loadBotStatus = async () => {
    setIsLoadingBot(true)
    try {
      const status = await telegramApi.getBotStatus()
      setBotStatus(status)
    } catch (error) {
      console.error('Failed to load bot status:', error)
      setBotStatus({ isConnected: false, error: 'Ошибка загрузки статуса бота' })
    } finally {
      setIsLoadingBot(false)
    }
  }

  const loadConnectedChannels = async () => {
    setIsLoadingChannels(true)
    try {
      const channels = await telegramApi.getChannels()
      setConnectedChannels(channels)
    } catch (error) {
      console.error('Failed to load channels:', error)
      setConnectedChannels([])
    } finally {
      setIsLoadingChannels(false)
    }
  }

  const handleLoadChannelInfo = async () => {
    if (!channelUsername.trim()) {
      return
    }

    setIsLoadingChannelInfo(true)
    try {
      const info = await telegramApi.getChannelInfo(channelUsername)
      setChannelInfo(info)
    } catch (error) {
      console.error('Failed to load channel info:', error)
      setChannelInfo(null)
    } finally {
      setIsLoadingChannelInfo(false)
    }
  }

  const handleAddChannel = async () => {
    if (!channelInfo) {
      return
    }

    setIsAddingChannel(true)
    try {
      await telegramApi.addChannel(channelInfo)
      await loadConnectedChannels()
      
      // Reset form
      setChannelUsername('')
      setChannelInfo(null)
    } catch (error) {
      console.error('Failed to add channel:', error)
    } finally {
      setIsAddingChannel(false)
    }
  }

  const handleRemoveChannel = async (channelId: number) => {
    try {
      await telegramApi.removeChannel(channelId)
      await loadConnectedChannels()
    } catch (error) {
      console.error('Failed to remove channel:', error)
    }
  }

  const handleRefreshChannels = async () => {
    await loadConnectedChannels()
  }

  const handleRefreshBotStatus = async () => {
    await loadBotStatus()
  }


  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">Настройки</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">Управление фильтрами и конфигурацией бота</p>
      </div>

      {/* Telegram Bot Status */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">Telegram Bot</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">Статус подключения к Telegram API</p>
          </div>
          <button
            onClick={handleRefreshBotStatus}
            disabled={isLoadingBot}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed text-neutral-700 dark:text-neutral-300 font-medium transition-colors"
            title="Обновить статус бота"
          >
            {isLoadingBot ? (
              <Loader size={16} className="animate-spin" />
            ) : (
              <SettingsIcon size={16} />
            )}
          </button>
        </div>

        {isLoadingBot ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
          </div>
        ) : botStatus?.isConnected && botStatus.botInfo ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <span className="text-sm text-neutral-600 dark:text-neutral-400">Имя бота</span>
              <span className="text-sm font-medium text-neutral-900 dark:text-white">@{botStatus.botInfo.username}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <span className="text-sm text-neutral-600 dark:text-neutral-400">ID</span>
              <span className="text-sm font-medium text-neutral-900 dark:text-white">{botStatus.botInfo.id}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <span className="text-sm text-neutral-600 dark:text-neutral-400">Статус</span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 text-xs font-medium">
                <CheckCircle size={12} className="mr-1" />
                Подключен
              </span>
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <Bot size={48} className="mx-auto text-neutral-400 mb-3" />
            <p className="text-neutral-600 dark:text-neutral-400">
              {botStatus?.error || 'Telegram бот не подключен'}
            </p>
            <p className="text-sm text-neutral-500 dark:text-neutral-500 mt-1">
              Настройте TELEGRAM_BOT_TOKEN в переменных окружения сервера
            </p>
          </div>
        )}
      </div>

      {/* Add Channel */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">Добавить канал</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">Ручное добавление Telegram канала</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Username input */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              Username канала *
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={channelUsername}
                onChange={(e) => setChannelUsername(e.target.value)}
                placeholder="channel_username (без @)"
                className="flex-1 px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-500 dark:placeholder-neutral-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <button
                onClick={handleLoadChannelInfo}
                disabled={isLoadingChannelInfo || !channelUsername.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/30 dark:hover:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoadingChannelInfo ? (
                  <Loader size={16} className="animate-spin" />
                ) : (
                  <Search size={16} />
                )}
                Найти
              </button>
            </div>
          </div>

          {/* Channel info preview */}
          {channelInfo && (
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400">
                  <Power size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-neutral-900 dark:text-white">{channelInfo.title}</span>
                    {channelInfo.username && (
                      <span className="text-xs text-neutral-500 dark:text-neutral-400">@{channelInfo.username}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 capitalize">{channelInfo.type}</span>
                    {channelInfo.member_count && (
                      <span className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                        <Users size={10} />
                        {channelInfo.member_count}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {channelInfo.description && (
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mb-3">{channelInfo.description}</p>
              )}
              <div className="flex justify-end">
                <button
                  onClick={handleAddChannel}
                  disabled={isAddingChannel}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-50 hover:bg-green-100 dark:bg-green-950/30 dark:hover:bg-green-950/50 text-green-600 dark:text-green-400 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isAddingChannel ? (
                    <Loader size={16} className="animate-spin" />
                  ) : (
                    <Plus size={16} />
                  )}
                  Добавить канал
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Connected Channels */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">Сохраненные каналы</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">Каналы для мониторинга активности</p>
          </div>
          <button
            onClick={handleRefreshChannels}
            disabled={isLoadingChannels}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed text-neutral-700 dark:text-neutral-300 font-medium transition-colors"
            title="Обновить список каналов"
          >
            {isLoadingChannels ? (
              <Loader size={16} className="animate-spin" />
            ) : (
              <SettingsIcon size={16} />
            )}
          </button>
        </div>

        {isLoadingChannels ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
          </div>
        ) : (connectedChannels || []).length > 0 ? (
          <div className="space-y-2">
            {(connectedChannels || []).map((channel) => (
              <div
                key={channel.id}
                className="flex items-center justify-between p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400">
                    <Power size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-neutral-900 dark:text-white">{channel.title}</span>
                      {channel.username && (
                        <span className="text-xs text-neutral-500 dark:text-neutral-400">@{channel.username}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-neutral-500 dark:text-neutral-400 capitalize">{channel.type}</span>
                      {channel.member_count && (
                        <span className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                          <Users size={10} />
                          {channel.member_count}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleRemoveChannel(channel.id)}
                  className="p-2 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 transition-colors"
                  title="Удалить канал"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Link size={48} className="mx-auto text-neutral-400 mb-3" />
            <p className="text-neutral-600 dark:text-neutral-400">Нет сохраненных каналов</p>
            <p className="text-sm text-neutral-500 dark:text-neutral-500 mt-1">Используйте поиск каналов выше для добавления</p>
          </div>
        )}
      </div>

      {/* System Information */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">Информация о системе</h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <span className="text-sm text-neutral-600 dark:text-neutral-400">Версия</span>
            <span className="text-sm font-medium text-neutral-900 dark:text-white">1.0.0</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <span className="text-sm text-neutral-600 dark:text-neutral-400">База данных</span>
            <span className="text-sm font-medium text-neutral-900 dark:text-white">PostgreSQL</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <span className="text-sm text-neutral-600 dark:text-neutral-400">Статус системы</span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 text-xs font-medium">
              Активна
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
