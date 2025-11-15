import React, { useEffect, useState } from 'react';
import {
  Users,
  Trophy,
  Target,
  TrendingUp,
  Shield,
  Settings,
  Database,
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  BarChart3
} from 'lucide-react';
import { getStats } from '../../lib/api';
import { StatsCard } from '../../components/StatsCard';
import { SimpleUserManagement } from '../../components/SimpleUserManagement';
import { useAuth } from '../../contexts/AuthContext';

interface OwnerStats {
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
  system: {
    uptime: number;
    database_status: string;
    api_calls_today: number;
  };
}

export function OwnerDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<OwnerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'roles'>('dashboard');

  useEffect(() => {
    loadOwnerStats();
  }, []);

  const loadOwnerStats = async () => {
    try {
      setLoading(true);
      console.log('🔄 Loading owner stats...');
      const data = await getStats();
      console.log('✅ Owner stats loaded:', data);
      setStats({
        users: data.users,
        challenges: data.challenges,
        submissions: data.submissions,
        points: data.points,
        activity: data.activity,
        system: {
          uptime: 0, // TODO: Implement system uptime
          database_status: 'healthy',
          api_calls_today: 0 // TODO: Implement API calls tracking
        }
      });
    } catch (error) {
      console.error('❌ Failed to load owner stats:', error);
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
          {[...Array(8)].map((_, i) => (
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
            Панель владельца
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
      {/* Заголовок с табами */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">
            Панель владельца
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Добро пожаловать, {user?.first_name}! Полный контроль над системой.
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Shield className="h-5 w-5 text-indigo-600" />
            <span className="text-sm font-medium text-indigo-600">Владелец</span>
          </div>
          <div className="flex space-x-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Дашборд
            </button>
            <button
              onClick={() => setActiveTab('roles')}
              className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'roles'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Роли
            </button>
          </div>
        </div>
      </div>

      {/* Контент в зависимости от активной вкладки */}
      {activeTab === 'dashboard' ? (
        <>

      {/* Основная статистика */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
      </div>

      {/* Дополнительная статистика */}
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

      {/* Панель управления */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Быстрые действия */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
          <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4 flex items-center">
            <Settings className="h-5 w-5 mr-2" />
            Быстрые действия
          </h2>
          <div className="space-y-3">
            <button
              onClick={() => setActiveTab('roles')}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <div className="flex items-center">
                <Users className="h-4 w-4 text-blue-600 mr-3" />
                <span className="text-sm font-medium text-neutral-900 dark:text-white">
                  Управление пользователями
                </span>
              </div>
              <span className="text-xs text-neutral-500">→</span>
            </button>
            
            <button className="w-full flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors">
              <div className="flex items-center">
                <Target className="h-4 w-4 text-green-600 mr-3" />
                <span className="text-sm font-medium text-neutral-900 dark:text-white">
                  Создать задание
                </span>
              </div>
              <span className="text-xs text-neutral-500">→</span>
            </button>
            
            <button className="w-full flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors">
              <div className="flex items-center">
                <Settings className="h-4 w-4 text-purple-600 mr-3" />
                <span className="text-sm font-medium text-neutral-900 dark:text-white">
                  Системные настройки
                </span>
              </div>
              <span className="text-xs text-neutral-500">→</span>
            </button>
          </div>
        </div>

        {/* Системный статус */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
          <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4 flex items-center">
            <Activity className="h-5 w-5 mr-2" />
            Системный статус
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">API сервер</span>
              </div>
              <span className="text-xs text-green-600 bg-green-100 dark:bg-green-900/20 px-2 py-1 rounded">
                Работает
              </span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">База данных</span>
              </div>
              <span className="text-xs text-green-600 bg-green-100 dark:bg-green-900/20 px-2 py-1 rounded">
                {stats?.system.database_status === 'healthy' ? 'Подключена' : 'Ошибка'}
              </span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <Clock className="h-4 w-4 text-blue-500 mr-2" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Время работы</span>
              </div>
              <span className="text-xs text-neutral-600 dark:text-neutral-400">
                {Math.floor((stats?.system.uptime || 0) / 3600)}ч
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Детальная аналитика */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 border border-neutral-200 dark:border-neutral-800">
        <h2 className="text-lg font-medium text-neutral-900 dark:text-white mb-4">
          Детальная аналитика
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
              {((stats?.challenges.active || 0) / (stats?.challenges.total || 1) * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-neutral-600 dark:text-neutral-400">
              Активные задания
            </div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600 mb-1">
              {Math.round((stats?.points.total || 0) / (stats?.users.total || 1))}
            </div>
            <div className="text-sm text-neutral-600 dark:text-neutral-400">
              Средние баллы на пользователя
            </div>
          </div>
        </div>
      </div>
        </>
      ) : (
        <SimpleUserManagement />
      )}
    </div>
  );
}