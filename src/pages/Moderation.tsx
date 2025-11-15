import React, { useEffect, useState } from 'react';
import { Shield, AlertTriangle, Users, Clock, Settings, History, Eye, BarChart3, MessageSquare, Database } from 'lucide-react';
import { bannedWordApi } from '../lib/api';
import { moderationApi } from '../lib/moderationApi';
import { WhitelistManagement } from '../components/WhitelistManagement';
import { ViolationsHistory } from '../components/ViolationsHistory';
import { ModerationQueue } from '../components/ModerationQueue';
import { ModerationSettings } from '../components/ModerationSettings';
import ApiUsageStats from '../components/ApiUsageStats';
import { AnalyzedMessages } from '../components/AnalyzedMessages';
import { useAuth } from '../contexts/AuthContext';
import type { BannedWord } from '../types/database';
import type { ModerationStats } from '../types/telegram';

export function Moderation() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('messages');
  const [stats, setStats] = useState({
    banned_words: {
      total: 0,
      active: 0
    }
  });
  const [moderationStats, setModerationStats] = useState<ModerationStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadModerationStats();
  }, []);

  const loadModerationStats = async () => {
    try {
      setLoading(true);
      
      // Загружаем статистику модерации
      const modStats = await moderationApi.getStats();
      setModerationStats(modStats);

      // Загружаем статистику запрещенных слов
      const allWords = await bannedWordApi.getAll(1000);
      const activeWords = await bannedWordApi.getActive();
      setStats({
        banned_words: {
          total: allWords.length,
          active: activeWords.length
        }
      });

    } catch (error) {
      console.error('Failed to load moderation stats:', error);
      throw error;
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


  const tabs = [
    { id: 'messages', label: 'История сообщений', icon: Database },
    { id: 'whitelist', label: 'Белый список', icon: Users },
    { id: 'violations', label: 'История нарушений', icon: History },
    { id: 'queue', label: 'Очередь модерации', icon: Clock },
    { id: 'settings', label: 'Настройки AI модерации', icon: Settings },
    { id: 'stats', label: 'Статистика API', icon: BarChart3 }
  ];

  return (
    <div className="space-y-6">
      {/* Заголовок страницы модерации */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">
            Система модерации
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            AI модерация через ProxyAPI и управление нарушениями
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Shield className="h-5 w-5 text-purple-600" />
          <span className="text-sm font-medium text-purple-600">
            {user?.role === 'owner' ? 'Владелец' : 'Администратор'}
          </span>
        </div>
      </div>

      {/* Статистика модерации */}
      {moderationStats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <Users className="h-8 w-8 text-green-600" />
              <div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                  {moderationStats.whitelist_count}
                </p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Белый список
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-8 w-8 text-red-600" />
              <div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                  {moderationStats.violations_today}
                </p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Нарушений сегодня
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <History className="h-8 w-8 text-orange-600" />
              <div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                  {moderationStats.violations_week}
                </p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  За неделю
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <Shield className="h-8 w-8 text-blue-600" />
              <div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                  AI
                </p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Модерация через ProxyAPI
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <Clock className="h-8 w-8 text-purple-600" />
              <div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                  {moderationStats.pending_reviews}
                </p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Ожидают проверки
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <Eye className="h-8 w-8 text-indigo-600" />
              <div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                  {moderationStats.unique_violators_today}
                </p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Уникальных нарушителей
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Навигационные вкладки */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-2 border border-neutral-200 dark:border-neutral-800">
        <div className="flex flex-wrap gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-blue-500 text-white'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                <Icon size={18} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Содержимое вкладок */}
      {activeTab === 'whitelist' && (
        <WhitelistManagement onStatsUpdate={loadModerationStats} />
      )}

      {activeTab === 'violations' && (
        <ViolationsHistory onStatsUpdate={loadModerationStats} />
      )}

      {activeTab === 'queue' && (
        <ModerationQueue onStatsUpdate={loadModerationStats} />
      )}

      {activeTab === 'settings' && (
        <ModerationSettings />
      )}

      {activeTab === 'stats' && (
        <ApiUsageStats />
      )}

      {activeTab === 'messages' && (
        <AnalyzedMessages />
      )}
    </div>
  );
}