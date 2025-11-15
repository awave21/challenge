import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Trophy,
  Target,
  TrendingUp,
  UserCheck,
  UserX,
  Shield,
  AlertTriangle,
  CheckCircle,
  Clock,
  BarChart3,
  Activity,
  Database,
  Settings,
  Award,
  Calendar,
  User,
  Loader2
} from 'lucide-react';
import { useAuth, AuthUtils } from '../contexts/AuthContext';
import { getStats, getUserStats } from '../lib/api';
import { StatsCard } from '../components/StatsCard';

/**
 * Единая панель управления с адаптивным контентом
 * Показывает разные секции в зависимости от роли пользователя
 */
export function RoleDashboard() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading, error: authError } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [userStats, setUserStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Определяем роли пользователя
  const isOwner = AuthUtils.isOwner(user);
  const isAdmin = AuthUtils.isAdmin(user);
  const isAuthenticated = AuthUtils.isAuthenticated(user);
  const canAccess = AuthUtils.canAccess(user);

  useEffect(() => {
    if (user && canAccess) {
      loadStats();
    }
  }, [user, canAccess]);

  const loadStats = async () => {
    try {
      setStatsLoading(true);
      console.log('🔄 Loading dashboard stats...');
      const [generalData, userStatsData] = await Promise.all([
        getStats(),
        user?.id && !isOwner && !isAdmin ? getUserStats(user.id) : null
      ]);
      console.log('✅ Dashboard stats loaded:', generalData);
      setStats(generalData);
      if (userStatsData) {
        console.log('✅ User stats loaded:', userStatsData);
        setUserStats(userStatsData);
      }
    } catch (error) {
      console.error('❌ Failed to load dashboard stats:', error);
      setStatsError('Не удалось загрузить статистику');
    } finally {
      setStatsLoading(false);
    }
  };

  // Показываем загрузку во время инициализации
  if (authLoading || statsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mx-auto" />
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Загрузка панели управления...
          </p>
        </div>
      </div>
    );
  }

  // Показываем ошибку если что-то пошло не так
  if (authError || statsError) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            Ошибка загрузки
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            {authError || statsError}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
          >
            Обновить страницу
          </button>
        </div>
      </div>
    );
  }

  // Проверяем наличие пользователя
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            Пользователь не найден
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Не удалось получить информацию о пользователе
          </p>
        </div>
      </div>
    );
  }

  // Проверяем доступ
  if (!isAuthenticated || !canAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            Доступ запрещен
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            {user.is_blocked ? 'Ваш аккаунт заблокирован' : 'Недостаточно прав доступа'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">
            {isOwner ? 'Панель владельца' : isAdmin ? 'Панель администратора' : 'Личная панель'}
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            {isOwner
              ? 'Добро пожаловать! Полный контроль над системой.'
              : isAdmin
              ? `Добро пожаловать, ${user?.first_name}! Управление пользователями и контентом.`
              : `Добро пожаловать, ${user?.first_name}! Ваша личная панель участника челленджей.`}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {isOwner && <Shield className="h-5 w-5 text-indigo-600" />}
          {isAdmin && !isOwner && <Shield className="h-5 w-5 text-purple-600" />}
          {!isOwner && !isAdmin && <User className="h-5 w-5 text-blue-600" />}
          <span className="text-sm font-medium">
            {isOwner ? 'Владелец' : isAdmin ? 'Администратор' : 'Участник'}
          </span>
        </div>
      </div>

      {/* Основная статистика */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isOwner || isAdmin ? (
          // Статистика для владельца и администратора
          <>
            <StatsCard
              title="Всего пользователей"
              value={stats?.users.total || 0}
              icon={Users}
              color="blue"
            />
            <StatsCard
              title="Активные задания"
              value={stats?.challenges.active || 0}
              icon={Target}
              color="green"
            />
            <StatsCard
              title="Отчёты сегодня"
              value={stats?.submissions.today || 0}
              icon={TrendingUp}
              color="purple"
            />
            <StatsCard
              title="Всего баллов"
              value={stats?.points.total || 0}
              icon={Trophy}
              color="amber"
            />
          </>
        ) : (
          // Статистика для обычного пользователя
          <>
            <StatsCard
              title="Мои баллы"
              value={userStats?.stats?.total_points_earned || user?.points || 0}
              icon={Trophy}
              color="amber"
            />
            <StatsCard
              title="Новые задания"
              value={Math.max(0, (stats?.challenges.active || 0) - (userStats?.stats?.total_submissions || 0))}
              icon={Target}
              color="blue"
            />
            <StatsCard
              title="Отчёты сегодня"
              value={stats?.submissions.today || 0}
              icon={TrendingUp}
              color="green"
            />
            <StatsCard
              title="Выполнено заданий"
              value={userStats?.stats?.total_submissions || 0}
              icon={CheckCircle}
              color="green"
            />
          </>
        )}
      </div>

      {/* Дополнительная статистика для владельца и администратора */}
      {(isOwner || isAdmin) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Активные пользователи"
            value={stats?.users.active || 0}
            icon={Activity}
            color="green"
          />
          <StatsCard
            title="Заблокированные"
            value={stats?.users.blocked || 0}
            icon={AlertTriangle}
            color="purple"
          />
          <StatsCard
            title="Всего заданий"
            value={stats?.challenges.total || 0}
            icon={Database}
            color="blue"
          />
          <StatsCard
            title="Баллов сегодня"
            value={stats?.submissions.today_points || 0}
            icon={BarChart3}
            color="amber"
          />
        </div>
      )}

      {/* Панель управления для владельца и администратора */}
      {(isOwner || isAdmin) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Управление пользователями */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
            <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4 flex items-center">
              <Users className="h-5 w-5 mr-2" />
              Управление пользователями
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
                <div className="flex items-center">
                  <UserCheck className="h-4 w-4 text-green-600 mr-3" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">
                    Активные пользователи
                  </span>
                </div>
                <span className="text-sm font-bold text-green-600">
                  {stats?.users.active || 0}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
                <div className="flex items-center">
                  <UserX className="h-4 w-4 text-red-600 mr-3" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">
                    Заблокированные
                  </span>
                </div>
                <span className="text-sm font-bold text-red-600">
                  {stats?.users.blocked || 0}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
                <div className="flex items-center">
                  <Clock className="h-4 w-4 text-blue-600 mr-3" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">
                    Активность за неделю
                  </span>
                </div>
                <span className="text-sm font-bold text-blue-600">
                  {stats?.activity?.active_users_week || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Управление контентом */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
            <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4 flex items-center">
              <Target className="h-5 w-5 mr-2" />
              Управление контентом
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
                <div className="flex items-center">
                  <CheckCircle className="h-4 w-4 text-green-600 mr-3" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">
                    Активные задания
                  </span>
                </div>
                <span className="text-sm font-bold text-green-600">
                  {stats?.challenges.active || 0}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
                <div className="flex items-center">
                  <AlertTriangle className="h-4 w-4 text-amber-600 mr-3" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">
                    Неактивные задания
                  </span>
                </div>
                <span className="text-sm font-bold text-amber-600">
                  {stats?.challenges.inactive || 0}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50">
                <div className="flex items-center">
                  <AlertTriangle className="h-4 w-4 text-purple-600 mr-3" />
                  <span className="text-sm font-medium text-neutral-900 dark:text-white">
                    Фильтры слов
                  </span>
                </div>
                <span className="text-sm font-bold text-purple-600">
                  {stats?.banned_words?.active || 0}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Личный прогресс для обычных пользователей */}
      {!isOwner && !isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
            <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4 flex items-center">
              <Activity className="h-5 w-5 mr-2" />
              Мой прогресс
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Trophy className="h-4 w-4 text-amber-600 mr-3" />
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">Всего баллов</span>
                </div>
                <span className="text-sm font-bold text-amber-600">
                  {userStats?.stats?.total_points_earned || user?.points || 0}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Award className="h-4 w-4 text-purple-600 mr-3" />
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">Место в рейтинге</span>
                </div>
                <span className="text-sm font-bold text-purple-600">
                  {userStats?.stats?.rank !== null && userStats?.stats?.rank !== undefined ? `#${userStats.stats.rank}` : 'Не в рейтинге'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <CheckCircle className="h-4 w-4 text-green-600 mr-3" />
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">Выполнено заданий</span>
                </div>
                <span className="text-sm font-bold text-green-600">
                  {userStats?.stats?.total_submissions || 0}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
            <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4 flex items-center">
              <Target className="h-5 w-5 mr-2" />
              Новые задания
            </h2>
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/30">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-green-900 dark:text-green-300">
                    Новые задания
                  </span>
                  <span className="text-lg font-bold text-green-600">
                    {Math.max(0, (stats?.challenges.active || 0) - (userStats?.stats?.total_submissions || 0))}
                  </span>
                </div>
                <p className="text-xs text-green-700 dark:text-green-400 mt-1">
                  Участвуйте в челленджах и зарабатывайте баллы!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Быстрые действия */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4">
          Быстрые действия
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {isOwner || isAdmin ? (
            // Действия для владельца и администратора
            <>
              <button
                onClick={() => navigate('/users')}
                className="flex flex-col items-center p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-colors"
              >
                <Users className="h-6 w-6 text-blue-600 mb-2" />
                <span className="text-sm font-medium text-blue-900 dark:text-blue-300">
                  Управление пользователями
                </span>
              </button>

              <button
                onClick={() => navigate('/challenges')}
                className="flex flex-col items-center p-4 rounded-xl bg-green-50 dark:bg-green-950/30 hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors"
              >
                <Target className="h-6 w-6 text-green-600 mb-2" />
                <span className="text-sm font-medium text-green-900 dark:text-green-300">
                  Создать задание
                </span>
              </button>

              <button
                onClick={() => navigate('/moderation')}
                className="flex flex-col items-center p-4 rounded-xl bg-purple-50 dark:bg-purple-950/30 hover:bg-purple-100 dark:hover:bg-purple-950/50 transition-colors"
              >
                <AlertTriangle className="h-6 w-6 text-purple-600 mb-2" />
                <span className="text-sm font-medium text-purple-900 dark:text-purple-300">
                  Модерация контента
                </span>
              </button>

              <button
                onClick={() => navigate('/settings')}
                className="flex flex-col items-center p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors"
              >
                <Settings className="h-6 w-6 text-amber-600 mb-2" />
                <span className="text-sm font-medium text-amber-900 dark:text-amber-300">
                  Системные настройки
                </span>
              </button>
            </>
          ) : (
            // Действия для обычного пользователя
            <>
              <button
                onClick={() => navigate('/challenges')}
                className="flex flex-col items-center p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-colors"
              >
                <Target className="h-6 w-6 text-blue-600 mb-2" />
                <span className="text-sm font-medium text-blue-900 dark:text-blue-300">
                  Просмотреть задание
                </span>
              </button>

              <button
                onClick={() => navigate('/leaderboard')}
                className="flex flex-col items-center p-4 rounded-xl bg-green-50 dark:bg-green-950/30 hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors"
              >
                <Trophy className="h-6 w-6 text-green-600 mb-2" />
                <span className="text-sm font-medium text-green-900 dark:text-green-300">
                  Рейтинг участников
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Мотивационная секция для обычных пользователей */}
      {!isOwner && !isAdmin && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-2xl p-6 border border-blue-200 dark:border-blue-800">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-medium text-blue-900 dark:text-blue-300 mb-2">
                Продолжайте участвовать!
              </h3>
              <p className="text-sm text-blue-700 dark:text-blue-400">
                Выполняйте ежедневные задания, зарабатывайте баллы и поднимайтесь в рейтинге участников.
              </p>
            </div>
            <div className="flex-shrink-0">
              <Award className="h-12 w-12 text-blue-600" />
            </div>
          </div>

          {(user?.points || 0) === 0 && (
            <div className="mt-4 p-3 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
              <p className="text-sm text-blue-800 dark:text-blue-200">
                💡 <strong>Совет:</strong> Начните с выполнения первого задания, чтобы заработать свои первые баллы!
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}