import React, { useEffect, useState } from 'react';
import { 
  Trophy, 
  Target, 
  TrendingUp, 
  User,
  Calendar,
  Award,
  Activity,
  Clock
} from 'lucide-react';
import { getStats, getUserStats } from '../../lib/api';
import { StatsCard } from '../../components/StatsCard';
import { useAuth } from '../../contexts/AuthContext';

interface UserStats {
  challenges: {
    total: number;
    active: number;
  };
  submissions: {
    today: number;
    today_points: number;
  };
  points: {
    total: number;
  };
  personal: {
    user_points: number;
    user_submissions: number;
    user_rank: number | null;
    days_active: number;
  };
}

export function UserDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      loadUserStats();
    }
  }, [user?.id]);

  const loadUserStats = async () => {
    try {
      setLoading(true);
      const [generalData, userStatsData] = await Promise.all([
        getStats(),
        user?.id ? getUserStats(user.id) : null
      ]);
      
      // Для обычного пользователя показываем ограниченную статистику
      setStats({
        challenges: {
          total: generalData.challenges.total,
          active: generalData.challenges.active
        },
        submissions: {
          today: generalData.submissions.today,
          today_points: generalData.submissions.today_points
        },
        points: {
          total: generalData.points.total
        },
        personal: {
          user_points: userStatsData?.stats.total_points_earned || user?.points || 0,
          user_submissions: userStatsData?.stats.total_submissions || 0,
          user_rank: userStatsData?.stats.rank ?? null,
          days_active: 0 // TODO: Получать количество активных дней
        }
      });
    } catch (error) {
      console.error('Failed to load user stats:', error);
      setError('Не удалось загрузить статистику');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-2"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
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
            Личная панель
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Добро пожаловать, {user?.first_name}!
          </p>
        </div>
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <div className="flex items-center">
            <Target className="h-5 w-5 text-red-400 mr-3" />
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
            Добро пожаловать, {user?.first_name}!
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Ваша личная панель участника челленджей
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <User className="h-5 w-5 text-blue-600" />
          <span className="text-sm font-medium text-blue-600">Участник</span>
        </div>
      </div>

      {/* Личная статистика */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Мои баллы"
          value={stats?.personal.user_points || 0}
          icon={Trophy}
          color="amber"
        />
        <StatsCard
          title="Мои отчёты"
          value={stats?.personal.user_submissions || 0}
          icon={TrendingUp}
          color="green"
        />
        <StatsCard
          title="Доступные задания"
          value={stats?.challenges.active || 0}
          icon={Target}
          color="blue"
        />
        <StatsCard
          title="Дней активности"
          value={stats?.personal.days_active || 0}
          icon={Calendar}
          color="purple"
        />
      </div>

      {/* Достижения и прогресс */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Мой прогресс */}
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
                {stats?.personal.user_points || 0}
              </span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <TrendingUp className="h-4 w-4 text-green-600 mr-3" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Выполнено заданий</span>
              </div>
              <span className="text-sm font-bold text-green-600">
                {stats?.personal.user_submissions || 0}
              </span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <Award className="h-4 w-4 text-purple-600 mr-3" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Место в рейтинге</span>
              </div>
              <span className="text-sm font-bold text-purple-600">
                {stats?.personal.user_rank !== null && stats?.personal.user_rank !== undefined ? `#${stats.personal.user_rank}` : 'Не в рейтинге'}
              </span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <Clock className="h-4 w-4 text-blue-600 mr-3" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Дней активности</span>
              </div>
              <span className="text-sm font-bold text-blue-600">
                {stats?.personal.days_active || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Активные задания */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
          <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4 flex items-center">
            <Target className="h-5 w-5 mr-2" />
            Активные задания
          </h2>
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/30">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-green-900 dark:text-green-300">
                  Доступно заданий
                </span>
                <span className="text-lg font-bold text-green-600">
                  {stats?.challenges.active || 0}
                </span>
              </div>
              <p className="text-xs text-green-700 dark:text-green-400 mt-1">
                Участвуйте в челленджах и зарабатывайте баллы!
              </p>
            </div>
            
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900 dark:text-blue-300">
                  Отчётов сегодня
                </span>
                <span className="text-lg font-bold text-blue-600">
                  {stats?.submissions.today || 0}
                </span>
              </div>
              <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                Общая активность участников сегодня
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Быстрые действия */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4">
          Быстрые действия
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <button className="flex flex-col items-center p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-colors">
            <Target className="h-6 w-6 text-blue-600 mb-2" />
            <span className="text-sm font-medium text-blue-900 dark:text-blue-300">
              Посмотреть задания
            </span>
          </button>
          
          <button className="flex flex-col items-center p-4 rounded-xl bg-green-50 dark:bg-green-950/30 hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors">
            <Trophy className="h-6 w-6 text-green-600 mb-2" />
            <span className="text-sm font-medium text-green-900 dark:text-green-300">
              Рейтинг участников
            </span>
          </button>
          
          <button className="flex flex-col items-center p-4 rounded-xl bg-purple-50 dark:bg-purple-950/30 hover:bg-purple-100 dark:hover:bg-purple-950/50 transition-colors">
            <User className="h-6 w-6 text-purple-600 mb-2" />
            <span className="text-sm font-medium text-purple-900 dark:text-purple-300">
              Мой профиль
            </span>
          </button>
        </div>
      </div>

      {/* Мотивационная секция */}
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
        
        {stats?.personal.user_points === 0 && (
          <div className="mt-4 p-3 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              💡 <strong>Совет:</strong> Начните с выполнения первого задания, чтобы заработать свои первые баллы!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}