import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle, Settings, MessageSquare } from 'lucide-react';

interface ChatInfo {
  id: string;
  title: string;
  username?: string;
  type: string;
}

interface AdminChatData {
  configured: boolean;
  chat_id?: string;
  chat_info?: ChatInfo;
  message?: string;
}

const AdminChatSettings: React.FC = () => {
  const [adminChat, setAdminChat] = useState<AdminChatData | null>(null);
  const [channelUsername, setChannelUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminChat();
  }, []);

  const fetchAdminChat = async () => {
    try {
      const response = await fetch('/api/telegram/admin-chat', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setAdminChat(data);
      }
    } catch (error) {
      console.error('Error fetching admin chat:', error);
    }
  };

  const handleSetAdminChat = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch('/api/telegram/set-admin-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          channel_username: channelUsername
        })
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess('Chat ID администратора успешно установлен');
        setChannelUsername('');
        await fetchAdminChat();
      } else {
        setError(data.error || 'Ошибка установки chat ID');
      }
    } catch (error) {
      setError('Ошибка сети');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
      <div className="flex items-center gap-3 mb-6">
        <MessageSquare className="w-6 h-6 text-blue-600" />
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          Настройки уведомлений администратора
        </h2>
      </div>

      {/* Текущий статус */}
      <div className="mb-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Текущий статус
        </h3>
        
        {adminChat ? (
          <div className={`p-4 rounded-lg border ${
            adminChat.configured 
              ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800'
              : 'bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800'
          }`}>
            <div className="flex items-center gap-2 mb-2">
              {adminChat.configured ? (
                <CheckCircle className="w-5 h-5 text-green-600" />
              ) : (
                <AlertCircle className="w-5 h-5 text-yellow-600" />
              )}
              <span className={`font-medium ${
                adminChat.configured ? 'text-green-800 dark:text-green-200' : 'text-yellow-800 dark:text-yellow-200'
              }`}>
                {adminChat.configured ? 'Настроено' : 'Не настроено'}
              </span>
            </div>
            
            {adminChat.chat_info && (
              <div className="text-sm text-gray-600 dark:text-gray-300">
                <p><strong>Канал:</strong> {adminChat.chat_info.title}</p>
                <p><strong>Username:</strong> {adminChat.chat_info.username ? `@${adminChat.chat_info.username}` : 'Не установлен'}</p>
                <p><strong>Chat ID:</strong> <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">{adminChat.chat_info.id}</code></p>
                <p><strong>Тип:</strong> {adminChat.chat_info.type}</p>
              </div>
            )}
            
            {adminChat.message && (
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-2">
                {adminChat.message}
              </p>
            )}
          </div>
        ) : (
          <div className="animate-pulse bg-gray-200 dark:bg-gray-700 h-20 rounded-lg"></div>
        )}
      </div>

      {/* Форма установки нового канала */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">
          Установить канал для уведомлений
        </h3>
        
        <form onSubmit={handleSetAdminChat} className="space-y-4">
          <div>
            <label htmlFor="channelUsername" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Username канала
            </label>
            <input
              type="text"
              id="channelUsername"
              value={channelUsername}
              onChange={(e) => setChannelUsername(e.target.value)}
              placeholder="@my_admin_channel"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
              required
            />
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Введите username канала (например, @my_admin_channel). Бот должен быть добавлен в канал как администратор.
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md dark:bg-red-900/20 dark:border-red-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600" />
                <span className="text-sm text-red-800 dark:text-red-200">{error}</span>
              </div>
            </div>
          )}

          {success && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md dark:bg-green-900/20 dark:border-green-800">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm text-green-800 dark:text-green-200">{success}</span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !channelUsername.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Проверка канала...
              </>
            ) : (
              <>
                <Settings className="w-4 h-4" />
                Установить канал
              </>
            )}
          </button>
        </form>
      </div>

      {/* Инструкции */}
      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg dark:bg-blue-900/20 dark:border-blue-800">
        <h4 className="font-medium text-blue-900 dark:text-blue-200 mb-2">
          Инструкции по настройке:
        </h4>
        <ol className="text-sm text-blue-800 dark:text-blue-300 space-y-1 list-decimal list-inside">
          <li>Создайте канал в Telegram для получения уведомлений</li>
          <li>Добавьте бота в канал как администратора</li>
          <li>Введите username канала в форму выше</li>
          <li>Нажмите "Установить канал" для сохранения настроек</li>
        </ol>
        
        <div className="mt-3 p-2 bg-blue-100 dark:bg-blue-800/30 rounded text-xs text-blue-700 dark:text-blue-300">
          <strong>Альтернативный способ:</strong> Используйте скрипт <code>node get-admin-chat-id.cjs @channel_username</code> для настройки через командную строку.
        </div>
      </div>
    </div>
  );
};

export default AdminChatSettings;