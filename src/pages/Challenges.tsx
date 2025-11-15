import React, { useEffect, useState } from 'react'
import { Plus, Trash2, Edit2, Power, PowerOff, Target } from 'lucide-react'
import { challengeApi, submissionApi } from '../lib/api'
import type { Challenge, Submission } from '../types/database'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { useDatabase } from '../contexts/DatabaseContext'
import { useAuth, AuthUtils } from '../contexts/AuthContext'

export function Challenges() {
  const { isInitialized } = useDatabase()
  const { user } = useAuth()
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [userSubmissions, setUserSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    hashtag: '',
    points: '10',
    date: format(new Date(), 'yyyy-MM-dd')
  })

  // Проверяем роли пользователя
  const isOwner = AuthUtils.isOwner(user)
  const isAdmin = AuthUtils.isAdmin(user)
  const canManage = isOwner || isAdmin

  // Функция для проверки, выполнил ли пользователь задание
  const isCompletedByUser = (challengeId: number) => {
    return userSubmissions.some(submission => submission.challenge_id === challengeId)
  }

  useEffect(() => {
    if (isInitialized) {
      loadChallenges()
    }
  }, [isInitialized])

  const loadChallenges = async () => {
    setLoading(true)
    try {
      // Для админов загружаем все задания (включая неопубликованные)
      // Для пользователей загружаем только опубликованные
      const challengesData = await challengeApi.getAll(100, 0, canManage)
      console.log('📊 Challenges loaded:', challengesData.length, challengesData)
      setChallenges(challengesData)
      
      // Загружаем submissions только для обычных пользователей (не админов)
      if (user?.id && !canManage) {
        try {
          const submissionsData = await submissionApi.getByUser(user.id, 50)
          setUserSubmissions(submissionsData || [])
        } catch (submissionError) {
          console.error('❌ Failed to load user submissions:', submissionError)
          setUserSubmissions([])
        }
      } else {
        setUserSubmissions([])
      }
    } catch (error) {
      console.error('Failed to load challenges:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Показываем предупреждение только при создании нового задания
    if (!editingChallenge) {
      const confirmMessage = `⚠️ ВНИМАНИЕ!\n\nПосле создания задание будет немедленно отправлено ВСЕМ подписчикам Telegram канала.\n\nВы уверены, что хотите создать и опубликовать это задание?`
      
      if (!window.confirm(confirmMessage)) {
        return // Отменяем создание если пользователь не подтвердил
      }
    }

    try {
      if (editingChallenge) {
        await challengeApi.update(
          editingChallenge.id,
          formData.title,
          formData.description,
          formData.hashtag,
          parseInt(formData.points)
        )
      } else {
        await challengeApi.create(
          formData.title,
          formData.description,
          formData.hashtag,
          parseInt(formData.points),
          formData.date
        )
      }

      setShowModal(false)
      setEditingChallenge(null)
      setFormData({
        title: '',
        description: '',
        hashtag: '',
        points: '10',
        date: format(new Date(), 'yyyy-MM-dd')
      })
      loadChallenges()
    } catch (error) {
      console.error('Failed to save challenge:', error)
    }
  }

  const handleEdit = (challenge: Challenge) => {
    setEditingChallenge(challenge)
    setFormData({
      title: challenge.title,
      description: challenge.description,
      hashtag: challenge.hashtag,
      points: challenge.points.toString(),
      date: challenge.date
    })
    setShowModal(true)
  }

  const handleDelete = async (id: number) => {
    try {
      // Сначала пытаемся обычное удаление
      await challengeApi.delete(id, false)
      loadChallenges()
    } catch (error: any) {
      console.error('Failed to delete challenge:', error)
      
      // Если ошибка 409 (конфликт) - есть связанные решения
      if (error.response?.status === 409) {
        const submissionCount = error.response?.data?.submissionCount || 0
        const confirmMessage = `⚠️ ВНИМАНИЕ!\n\nЭто задание имеет ${submissionCount} связанных решений.\n\nПри принудительном удалении:\n• Будут удалены ВСЕ решения пользователей\n• Пользователи потеряют заработанные баллы\n• Это действие НЕОБРАТИМО\n\nВы уверены, что хотите продолжить?`
        
        if (window.confirm(confirmMessage)) {
          try {
            const result = await challengeApi.delete(id, true)
            alert(`✅ ${result.message}`)
            loadChallenges()
          } catch (forceError) {
            console.error('Failed to force delete challenge:', forceError)
            alert('❌ Ошибка при принудительном удалении')
          }
        }
      } else {
        alert('❌ Ошибка при удалении задания')
      }
    }
  }

  const handleToggleActive = async (id: number) => {
    try {
      await challengeApi.toggleActive(id)
      loadChallenges()
    } catch (error) {
      console.error('Failed to toggle challenge status:', error)
    }
  }

  // Фильтруем задания для пользователей - временно показываем все задания
  const filteredChallenges = (challenges || []) // .filter(challenge => canManage || challenge.is_active)
  
  // Отладочная информация
  console.log('🔍 Debug Challenges:', {
    totalChallenges: challenges?.length || 0,
    activeChallenges: challenges?.filter(c => c.is_active).length || 0,
    userRole: user?.role,
    canManage,
    filteredCount: filteredChallenges.length,
    challenges: challenges?.map(c => ({ id: c.id, title: c.title, is_active: c.is_active }))
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">Задания</h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            {canManage ? 'Управление ежедневными челленджами' : 'Доступные задания для выполнения'}
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-medium transition-colors w-full sm:w-auto"
          >
            <Plus size={18} />
            Создать задание
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      ) : filteredChallenges.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
            <Target size={32} className="text-neutral-400" />
          </div>
          <h3 className="text-lg font-medium text-neutral-900 dark:text-white mb-2">
            {canManage ? 'Нет заданий' : 'Нет активных заданий'}
          </h3>
          <p className="text-neutral-600 dark:text-neutral-400 mb-4">
            {canManage 
              ? 'Создайте первое задание для участников'
              : 'Активные задания появятся здесь, когда администратор их создаст'
            }
          </p>
          {canManage && (
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-medium transition-colors"
            >
              <Plus size={16} />
              Создать задание
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredChallenges.map((challenge) => {
            const isCompleted = isCompletedByUser(challenge.id)
            
            return (
              <div
                key={challenge.id}
                className={`rounded-2xl p-5 border transition-all duration-300 ${
                  isCompleted && !canManage
                    ? 'bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/20 border-green-300 dark:border-green-700/50 shadow-lg shadow-green-100/50 dark:shadow-green-900/20'
                    : challenge.is_active
                      ? 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:shadow-lg hover:shadow-neutral-100/50 dark:hover:shadow-neutral-900/20'
                      : canManage
                        ? 'bg-neutral-50 dark:bg-neutral-800/50 border-neutral-300 dark:border-neutral-700 opacity-75'
                        : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:shadow-lg hover:shadow-neutral-100/50 dark:hover:shadow-neutral-900/20'
                }`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">{challenge.title}</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                      {format(new Date(challenge.date), 'dd MMMM yyyy', { locale: ru })}
                    </p>
                  </div>
                  {canManage && (
                    <button
                      onClick={() => handleToggleActive(challenge.id)}
                      className={`p-2 rounded-lg transition-colors min-h-touch min-w-touch ${
                        challenge.is_active
                          ? 'bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400'
                      }`}
                      title={challenge.is_active ? 'Активно' : 'Неактивно'}
                    >
                      {challenge.is_active ? <Power size={16} /> : <PowerOff size={16} />}
                    </button>
                  )}
                  {!canManage && isCompleted && (
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 text-xs font-semibold border border-green-200 dark:border-green-700/50">
                        ✓ Выполнено
                      </span>
                    </div>
                  )}
                </div>

                <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4 line-clamp-2">{challenge.description}</p>

                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-xs font-semibold border border-blue-200 dark:border-blue-800/50">
                    {challenge.hashtag}
                  </span>
                  <div className="flex items-center gap-2">
                    {!canManage && !challenge.is_active && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 text-xs font-medium">
                        Неактивно
                      </span>
                    )}
                    <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 text-xs font-semibold border border-amber-200 dark:border-amber-800/50">
                      {challenge.points} баллов
                    </span>
                  </div>
                </div>

                {canManage ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleEdit(challenge)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-3 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors text-sm font-medium min-h-touch"
                    >
                      <Edit2 size={14} />
                      Редактировать
                    </button>
                    <button
                      onClick={() => handleDelete(challenge.id)}
                      className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors min-h-touch min-w-touch"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : challenge.is_active && (
                  <div className="mt-4">
                    {isCompleted ? (
                      <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 font-medium border border-green-200 dark:border-green-700/50">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        Задание выполнено
                      </div>
                    ) : (
                      <button
                        onClick={() => window.open(import.meta.env.VITE_TELEGRAM_CHANNEL_URL, '_blank')}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-medium transition-all duration-200 hover:shadow-lg hover:shadow-blue-500/25"
                      >
                        <span>📝</span>
                        Выполнить задание
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showModal && canManage && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl p-4 sm:p-6 w-full sm:max-w-md max-h-[90vh] sm:max-h-[80vh] overflow-y-auto border-t sm:border border-neutral-200 dark:border-neutral-800 transform transition-transform duration-300 ease-out">
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white mb-4">
              {editingChallenge ? 'Редактировать задание' : 'Создать задание'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Название
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-touch"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Описание
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-touch"
                  rows={3}
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Хэштег
                  </label>
                  <input
                    type="text"
                    value={formData.hashtag}
                    onChange={(e) => setFormData({ ...formData, hashtag: e.target.value })}
                    placeholder="#задание"
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-touch"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Баллы
                  </label>
                  <input
                    type="number"
                    value={formData.points}
                    onChange={(e) => setFormData({ ...formData, points: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-touch"
                    required
                    min="1"
                  />
                </div>
              </div>
              {!editingChallenge && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Дата
                  </label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-touch"
                    required
                  />
                </div>
              )}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    setEditingChallenge(null)
                    setFormData({
                      title: '',
                      description: '',
                      hashtag: '',
                      points: '10',
                      date: format(new Date(), 'yyyy-MM-dd')
                    })
                  }}
                  className="flex-1 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors min-h-touch"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-medium transition-colors min-h-touch"
                >
                  {editingChallenge ? 'Сохранить' : 'Создать'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
