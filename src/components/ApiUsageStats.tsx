import React, { useState, useEffect } from 'react';
import { Activity, DollarSign, Clock, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { moderationApi } from '../lib/moderationApi';

interface ApiStats {
  provider: string;
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  total_tokens: number;
  total_cost_usd: number;
  avg_processing_time_ms: number;
}

interface ApiError {
  provider: string;
  error_message: string;
  created_at: string;
  error_count: number;
}

interface ApiUsageData {
  total_stats: ApiStats[];
  recent_errors: ApiError[];
  period_days: number;
}

const ApiUsageStats: React.FC = () => {
  const [data, setData] = useState<ApiUsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState('7');

  const fetchStats = async () => {
    try {
      setLoading(true);
      const days = parseInt(selectedPeriod);
      
      const result = await moderationApi.getApiUsageStats(days);
      setData(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Неизвестная ошибка');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [selectedPeriod]);

  const getProviderColor = (provider: string) => {
    const colors = {
      huggingface: 'bg-yellow-100 text-yellow-800',
      openai: 'bg-green-100 text-green-800',
      yandex: 'bg-blue-100 text-blue-800',
      local: 'bg-gray-100 text-gray-800'
    };
    return colors[provider as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const formatCurrency = (amount: number) => {
    // Проверяем на NaN и некорректные значения
    if (isNaN(amount) || amount === null || amount === undefined) {
      return '$0.0000';
    }
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4
    }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('ru-RU').format(num);
  };

  const getSuccessRate = (successful: number, total: number) => {
    return total > 0 ? ((successful / total) * 100).toFixed(1) : '0';
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center space-x-2 text-red-600">
          <AlertTriangle className="h-5 w-5" />
          <span>{error}</span>
        </div>
        <button
          onClick={fetchStats}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Повторить попытку
        </button>
      </div>
    );
  }

  const totalRequests = data?.total_stats.reduce((sum, stat) => sum + stat.total_requests, 0) || 0;
  const totalCost = data?.total_stats.reduce((sum, stat) => sum + stat.total_cost_usd, 0) || 0;
  const totalSuccessful = data?.total_stats.reduce((sum, stat) => sum + stat.successful_requests, 0) || 0;
  const totalFailed = data?.total_stats.reduce((sum, stat) => sum + stat.failed_requests, 0) || 0;

  return (
    <div className="space-y-6">
      {/* Фильтры */}
      <div className="flex flex-wrap gap-4 items-center">
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium">Период:</label>
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="7">7 дней</option>
            <option value="30">30 дней</option>
            <option value="90">90 дней</option>
          </select>
        </div>
        
        <button
          onClick={fetchStats}
          className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Обновить
        </button>
      </div>

      {/* Общая статистика */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Всего запросов</p>
              <p className="text-2xl font-bold">{formatNumber(totalRequests)}</p>
            </div>
            <Activity className="h-8 w-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Успешность</p>
              <p className="text-2xl font-bold text-green-600">
                {getSuccessRate(totalSuccessful, totalRequests)}%
              </p>
            </div>
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Общая стоимость</p>
              <p className="text-2xl font-bold">{formatCurrency(totalCost)}</p>
            </div>
            <DollarSign className="h-8 w-8 text-yellow-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Ошибки</p>
              <p className="text-2xl font-bold text-red-600">{formatNumber(totalFailed)}</p>
            </div>
            <XCircle className="h-8 w-8 text-red-600" />
          </div>
        </div>
      </div>

      {/* Статистика по провайдерам */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Статистика по провайдерам</h3>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {data?.total_stats.map((stat) => (
              <div key={stat.provider} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getProviderColor(stat.provider)}`}>
                      {stat.provider}
                    </span>
                    <span className="text-sm text-gray-600">
                      {getSuccessRate(stat.successful_requests, stat.total_requests)}% успешность
                    </span>
                  </div>
                  <div className="text-sm text-gray-600">
                    {formatNumber(stat.total_requests)} запросов
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Успешных</p>
                    <p className="font-semibold text-green-600">
                      {formatNumber(stat.successful_requests)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600">Ошибок</p>
                    <p className="font-semibold text-red-600">
                      {formatNumber(stat.failed_requests)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600">Стоимость</p>
                    <p className="font-semibold">{formatCurrency(stat.total_cost_usd)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Среднее время</p>
                    <p className="font-semibold">
                      {Math.round(stat.avg_processing_time_ms)}мс
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Последние ошибки */}
      {data?.recent_errors && data.recent_errors.length > 0 && (
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <span>Последние ошибки</span>
            </h3>
          </div>
          <div className="p-6">
            <div className="space-y-3">
              {data.recent_errors.map((error, index) => (
                <div key={index} className="border-l-4 border-red-400 pl-4 py-2">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getProviderColor(error.provider)}`}>
                      {error.provider}
                    </span>
                    <div className="text-sm text-gray-500">
                      {new Date(error.created_at).toLocaleString('ru-RU')}
                    </div>
                  </div>
                  <p className="text-sm text-red-600 mt-1">{error.error_message}</p>
                  <p className="text-xs text-gray-500">
                    Повторений: {error.error_count}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApiUsageStats;