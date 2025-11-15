import React, { useEffect, useState } from 'react'
import { Trophy, Medal, Crown } from 'lucide-react'
import { userApi } from '../lib/api'
import type { User } from '../types/database'
import { useDatabase } from '../contexts/DatabaseContext'
import { ResponsiveTable } from '../components/ResponsiveTable'

export function Leaderboard() {
  const { isInitialized } = useDatabase()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (isInitialized) {
      loadLeaderboard()
    }
  }, [isInitialized])

  const loadLeaderboard = async () => {
    try {
      setLoading(true)
      const data = await userApi.getLeaderboard(50)
      setUsers(data)
    } catch (error) {
      console.error('Failed to load leaderboard:', error)
    } finally {
      setLoading(false)
    }
  }

  const getRankIcon = (index: number) => {
    if (index === 0) return <Crown size={20} className="text-amber-500" />
    if (index === 1) return <Medal size={20} className="text-neutral-400" />
    if (index === 2) return <Medal size={20} className="text-amber-700" />
    return null
  }

  const getRankClass = (index: number) => {
    if (index === 0) return 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
    if (index === 1) return 'bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-700'
    if (index === 2) return 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30'
    return 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">Таблица лидеров</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">Рейтинг участников по баллам</p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-3 text-neutral-600 dark:text-neutral-400">Загрузка рейтинга...</span>
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-12">
          <Trophy size={48} className="mx-auto text-neutral-400 mb-4" />
          <h3 className="text-lg font-medium text-neutral-900 dark:text-white mb-2">Пока нет участников</h3>
          <p className="text-neutral-600 dark:text-neutral-400">Рейтинг появится после первых участий в челленджах</p>
        </div>
      ) : (
        <>
          {users.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {users.slice(0, 3).map((user, index) => (
          <div
            key={user.id}
            className={`rounded-2xl p-6 border ${getRankClass(index)} transition-all`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {getRankIcon(index)}
                <span className="text-2xl font-bold text-neutral-900 dark:text-white">#{index + 1}</span>
              </div>
              <Trophy size={24} className="text-neutral-400" />
            </div>
            <div className="mb-2">
              <p className="text-lg font-semibold text-neutral-900 dark:text-white">
                {user.first_name || 'Unknown'}
                {user.last_name && ` ${user.last_name}`}
              </p>
              {user.username && (
                <p className="text-sm text-neutral-600 dark:text-neutral-400">@{user.username}</p>
              )}
            </div>
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-700">
              <span className="text-sm text-neutral-600 dark:text-neutral-400">Баллы</span>
              <span className="text-2xl font-bold text-blue-500">{user.points}</span>
            </div>
            </div>
          ))}
        </div>
      )}

      <ResponsiveTable minWidth="600px">
        <thead className="bg-neutral-50 dark:bg-neutral-800/50 border-b border-neutral-200 dark:border-neutral-800">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Место</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Пользователь</th>
            <th className="px-6 py-3 text-right text-xs font-medium text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">Баллы</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {users.slice(3).map((user, idx) => {
            const rank = idx + 4; // Correct rank calculation for users starting from 4th position
            return (
              <tr key={user.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/30 transition-colors">
                <td className="px-6 py-4">
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">#{rank}</span>
                </td>
              <td className="px-6 py-4">
                <div>
                  <p className="text-sm font-medium text-neutral-900 dark:text-white">
                    {user.first_name || 'Unknown'}
                    {user.last_name && ` ${user.last_name}`}
                  </p>
                  {user.username && (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">@{user.username}</p>
                  )}
                </div>
              </td>
              <td className="px-6 py-4 text-right">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-sm font-medium">
                  {user.points}
                </span>
              </td>
            </tr>
          );
        })}
        </tbody>
      </ResponsiveTable>
        </>
      )}
    </div>
  )
}
