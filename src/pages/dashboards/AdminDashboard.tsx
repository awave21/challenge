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
  Clock
} from 'lucide-react';
import { getStats } from '../../lib/api';
import { StatsCard } from '../../components/StatsCard';
import { ModerationSection } from '../../components/ModerationSection';
import { useAuth } from '../../contexts/AuthContext';

interface AdminStats {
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
}

export function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAdminStats();
  }, []);

  const loadAdminStats = async () => {
    try {
      setLoading(true);
      console.log('🔄 Loading admin stats...');
      const data = await getStats();
      console.log('✅ Admin stats loaded:', data);
      setStats({
        users: data.users,
        challenges: data.challenges,
        submissions: data.submissions,
        points: data.points,
        activity: data.activity,
        banned_words: data.banned_words
      });
    } catch (error) {
      console.error('❌ Failed to load admin stats:', error);
      setError('Не удалось загрузить статистику');
    } finally {
      setLoading(false);
    }
  };

  const handleNavigateToUsers = () => {
    navigate('/users');
  };

  const handleNavigateToChallenges = () => {
    navigate('/challenges');
  };

  const handleNavigateToModeration = () => {
    navigate('/moderation');
  };

  const handleAwardPoints = () => {
    // TODO: Implement points awarding functionality
    console.log('Award points functionality not implemented yet');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-2"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="bg-gray-200 dark:bg-gray-700 rounded-2xl h-24"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">
            Панель администратора
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Добро пожаловать, {user?.first_name}!
          </p>
        </div>
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <div className="flex items-center">
            <AlertTriangle className="h-5 w-5 text-red-400 mr-3" />
            <p className="text-red-800 dark:text-red-200">{error}</p>
          </div>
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
            Панель администратора
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Добро пожаловать, {user?.first_name}! Управление пользователями и контентом.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Shield className="h-5 w-5 text-purple-600" />
          <span className="text-sm font-medium text-purple-600">Администратор</span>
        </div>
      </div>

      {/* Основная статистика */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Всего пользователей"
          value={stats?.users.total || 0}
          icon={Users}
          color="blue"
        />
        <StatsCard
          title="Активные пользователи"
          value={stats?.users.active || 0}
          icon={UserCheck}
          color="green"
        />
        <StatsCard
          title="Заблокированные"
          value={stats?.users.blocked || 0}
          icon={UserX}
          color="purple"
        />
        <StatsCard
          title="Активные задания"
          value={stats?.challenges.active || 0}
          icon={Target}
          color="amber"
        />
      </div>

      {/* Статистика контента */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Отчёты сегодня"
          value={stats?.submissions.today || 0}
          icon={TrendingUp}
          color="green"
        />
        <StatsCard
          title="Баллов сегодня"
          value={stats?.submissions.today_points || 0}
          icon={Trophy}
          color="amber"
        />
        <StatsCard
          title="Всего заданий"
          value={stats?.challenges.total || 0}
          icon={Target}
          color="blue"
        />
        <StatsCard
          title="Запрещённые слова"
          value={stats?.banned_words.active || 0}
          icon={AlertTriangle}
          color="purple"
        />
      </div>

      {/* Панель управления */}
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
                {stats?.activity.active_users_week || 0}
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
                {stats?.banned_words.active || 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Раздел модерации */}
      <ModerationSection
        bannedWordsCount={stats?.banned_words.total || 0}
        activeBannedWordsCount={stats?.banned_words.active || 0}
      />

      {/* Быстрые действия */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4">
          Быстрые действия администратора
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <button
            onClick={handleNavigateToUsers}
            className="flex flex-col items-center p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-colors"
          >
            <Users className="h-6 w-6 text-blue-600 mb-2" />
            <span className="text-sm font-medium text-blue-900 dark:text-blue-300">
              Управление пользователями
            </span>
          </button>
          
          <button
            onClick={handleNavigateToChallenges}
            className="flex flex-col items-center p-4 rounded-xl bg-green-50 dark:bg-green-950/30 hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors"
          >
            <Target className="h-6 w-6 text-green-600 mb-2" />
            <span className="text-sm font-medium text-green-900 dark:text-green-300">
              Создать задание
            </span>
          </button>

          <button
            onClick={handleNavigateToModeration}
            className="flex flex-col items-center p-4 rounded-xl bg-purple-50 dark:bg-purple-950/30 hover:bg-purple-100 dark:hover:bg-purple-950/50 transition-colors"
          >
            <AlertTriangle className="h-6 w-6 text-purple-600 mb-2" />
            <span className="text-sm font-medium text-purple-900 dark:text-purple-300">
              Модерация контента
            </span>
          </button>

          <button
            onClick={handleAwardPoints}
            className="flex flex-col items-center p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors"
          >
            <Trophy className="h-6 w-6 text-amber-600 mb-2" />
            <span className="text-sm font-medium text-amber-900 dark:text-amber-300">
              Начислить баллы
            </span>
          </button>
        </div>
      </div>

      {/* Аналитика активности */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4">
          Аналитика активности
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600 mb-1">
              {((stats?.users.active || 0) / (stats?.users.total || 1) * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-neutral-600 dark:text-neutral-400">
              Активность пользователей
            </div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600 mb-1">
              {Math.round((stats?.submissions.today_points || 0) / (stats?.submissions.today || 1))}
            </div>
            <div className="text-sm text-neutral-600 dark:text-neutral-400">
              Средние баллы за отчёт
            </div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600 mb-1">
              {((stats?.users.blocked || 0) / (stats?.users.total || 1) * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-neutral-600 dark:text-neutral-400">
              Заблокированные пользователи
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}