import React, { useEffect, useState } from 'react'
import { Users, Trophy, Target, TrendingUp } from 'lucide-react'
import { getStats } from '../lib/api'
import { StatsCard } from '../components/StatsCard'
import { useDatabase } from '../contexts/DatabaseContext'

export function Dashboard() {
  const { isInitialized } = useDatabase()
  const [stats, setStats] = useState<{
    totalUsers: number
    activeChallenges: number
    todaySubmissions: number
    totalPoints: number
    realtime: any
  }>({
    totalUsers: 0,
    activeChallenges: 0,
    todaySubmissions: 0,
    totalPoints: 0,
    realtime: null
  })

  useEffect(() => {
    if (isInitialized) {
      loadStats()
    }
  }, [isInitialized])

  const loadStats = async () => {
    try {
      const data = await getStats()
      setStats({
        totalUsers: data.users.total,
        activeChallenges: data.challenges.active,
        todaySubmissions: data.submissions.today,
        totalPoints: data.points.total,
        realtime: null // Remove telegram-specific realtime data
      })
    } catch (error) {
      console.error('Failed to load stats:', error)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">Панель управления</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">Обзор активности бота</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Участники"
          value={stats.totalUsers}
          icon={Users}
          color="blue"
        />
        <StatsCard
          title="Активные задания"
          value={stats.activeChallenges}
          icon={Target}
          color="green"
        />
        <StatsCard
          title="Отчёты сегодня"
          value={stats.todaySubmissions}
          icon={TrendingUp}
          color="purple"
        />
        <StatsCard
          title="Всего баллов"
          value={stats.totalPoints}
          icon={Trophy}
          color="amber"
        />
      </div>

      {stats.realtime && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800 mb-6">
          <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4">Telegram Bot Status</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <p className="text-xs text-neutral-600 dark:text-neutral-400">Bot Username</p>
              <p className="text-sm font-medium text-neutral-900 dark:text-white">@{stats.realtime.botInfo?.username}</p>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <p className="text-xs text-neutral-600 dark:text-neutral-400">Connected Channels</p>
              <p className="text-sm font-medium text-neutral-900 dark:text-white">{stats.realtime.connectedChannels}</p>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <p className="text-xs text-neutral-600 dark:text-neutral-400">Active Channels</p>
              <p className="text-sm font-medium text-neutral-900 dark:text-white">{stats.realtime.activeChannels}</p>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
              <p className="text-xs text-neutral-600 dark:text-neutral-400">Total Members</p>
              <p className="text-sm font-medium text-neutral-900 dark:text-white">{stats.realtime.totalMembers}</p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4">Быстрый старт</h2>
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">1</div>
            <div>
              <p className="text-sm font-medium text-neutral-900 dark:text-white">Создайте задания</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">Перейдите в раздел "Задания" и создайте ежедневные челленджи</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">2</div>
            <div>
              <p className="text-sm font-medium text-neutral-900 dark:text-white">Настройте фильтры</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">Добавьте запрещённые слова для контроля рекламы</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
            <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">3</div>
            <div>
              <p className="text-sm font-medium text-neutral-900 dark:text-white">Управляйте участниками</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">Следите за активностью и начисляйте баллы вручную при необходимости</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
