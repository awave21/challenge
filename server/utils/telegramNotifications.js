const axios = require('axios');
const db = require('../config/database');

class TelegramNotifications {
  constructor() {
    this.botToken = process.env.TELEGRAM_BOT_TOKEN;
    this.adminChatId = process.env.ADMIN_CHAT_ID;
    this.channelUrl = process.env.TELEGRAM_CHANNEL_URL;
    this.baseUrl = `https://api.telegram.org/bot${this.botToken}`;
  }

  async getAdminUsers() {
    try {
      // Получаем всех пользователей с ролями admin или owner
      const result = await db.query(`
        SELECT DISTINCT u.telegram_id, u.username, u.first_name
        FROM users u
        JOIN user_roles ur ON u.id = ur.user_id
        JOIN roles r ON ur.role_id = r.id
        WHERE r.name IN ('admin', 'owner')
        AND ur.is_active = true
        AND u.telegram_id IS NOT NULL
        AND NOT u.is_blocked
      `);
      return result.rows;
    } catch (error) {
      console.error('Error getting admin users:', error);
      return [];
    }
  }

  async sendModerationAlert(violationData) {
    if (!this.botToken) {
      console.log('Telegram bot token not configured');
      return false;
    }

    try {
      const adminUsers = await this.getAdminUsers();
      if (adminUsers.length === 0) {
        console.log('No admin users found');
        return false;
      }

      const { user, message, violation } = violationData;
      
      const severityEmoji = {
        1: '⚠️', 2: '⚠️', 3: '⚠️',
        4: '🚨', 5: '🚨', 6: '🚨',
        7: '🔴', 8: '🔴', 9: '🔴', 10: '🔴'
      };

      const actionEmoji = {
        'warning': '⚠️',
        'mute': '🔇',
        'review': '👀',
        'ban': '🚫',
        'none': '✅'
      };

      const text = `${severityEmoji[violation.severity] || '⚠️'} <b>Обнаружено нарушение</b>

<b>Пользователь:</b> ${user.first_name || 'Неизвестно'} ${user.username ? `(@${user.username})` : ''}
<b>ID:</b> <code>${user.id}</code>

<b>Тип нарушения:</b> ${this.getViolationTypeLabel(violation.type)}
<b>Серьезность:</b> ${violation.severity}/10

<b>Сообщение:</b>
<code>${message.text.length > 200 ? message.text.substring(0, 200) + '...' : message.text}</code>

<b>Обнаруженные проблемы:</b>
${violation.patterns.map(issue => `• ${issue}`).join('\n')}

<b>Рекомендуемое действие:</b> ${actionEmoji[violation.recommended_action] || '❓'} ${this.getActionLabel(violation.recommended_action)}

<i>ID нарушения: ${violation.id}</i>`;

      const keyboard = {
        inline_keyboard: [
          [
            { text: '✅ Одобрить', callback_data: `approve_${violation.id}` },
            { text: '❌ Отклонить', callback_data: `reject_${violation.id}` }
          ],
          [
            { text: '🔇 Мут (1ч)', callback_data: `mute_${violation.id}_60` },
            { text: '🚫 Бан', callback_data: `ban_${violation.id}` }
          ],
          [
            { text: '👤 В белый список', callback_data: `whitelist_${violation.id}` }
          ]
        ]
      };

      // Отправляем уведомление каждому админу и сохраняем message_id
      let successCount = 0;
      const sentMessages = []; // Для сохранения в БД
      
      for (const admin of adminUsers) {
        try {
          const response = await axios.post(`${this.baseUrl}/sendMessage`, {
            chat_id: admin.telegram_id,
            text: text,
            parse_mode: 'HTML',
            reply_markup: keyboard,
            disable_web_page_preview: true
          });

          if (response.data.ok) {
            successCount++;
            const messageId = response.data.result.message_id;
            
            // Сохраняем информацию о отправленном сообщении
            sentMessages.push({
              violation_id: violation.id,
              admin_telegram_id: admin.telegram_id,
              message_id: messageId
            });
            
            console.log(`✅ Notification sent to admin ${admin.username || admin.first_name} (${admin.telegram_id}), message_id: ${messageId}`);
          }
        } catch (error) {
          console.error(`❌ Failed to send notification to admin ${admin.telegram_id}:`, error.response?.data || error.message);
        }
      }
      
      // Сохраняем message_id в базу данных для последующего обновления
      if (sentMessages.length > 0) {
        try {
          for (const msgData of sentMessages) {
            await db.query(`
              INSERT INTO moderation_messages (violation_id, admin_telegram_id, message_id)
              VALUES ($1, $2, $3)
              ON CONFLICT (violation_id, admin_telegram_id)
              DO UPDATE SET message_id = EXCLUDED.message_id, sent_at = CURRENT_TIMESTAMP
            `, [msgData.violation_id, msgData.admin_telegram_id, msgData.message_id]);
          }
          console.log(`📝 Saved ${sentMessages.length} message IDs for violation ${violation.id}`);
        } catch (dbError) {
          console.error('Failed to save message IDs:', dbError);
        }
      }

      return successCount > 0;
    } catch (error) {
      console.error('Failed to send Telegram notifications:', error.response?.data || error.message);
      return false;
    }
  }

  async sendModerationSummary(stats) {
    if (!this.botToken) {
      return false;
    }

    try {
      const adminUsers = await this.getAdminUsers();
      if (adminUsers.length === 0) {
        console.log('No admin users found');
        return false;
      }

      const text = `📊 <b>Сводка модерации за сегодня</b>

🚨 <b>Нарушения:</b> ${stats.violations_today}
👥 <b>Уникальных нарушителей:</b> ${stats.unique_violators_today}
⏳ <b>Ожидают проверки:</b> ${stats.pending_reviews}
✅ <b>Пользователей в белом списке:</b> ${stats.whitelist_count}
🛡️ <b>Активных паттернов:</b> ${stats.active_patterns}

${stats.violations_today > 0 ? '⚠️ Требуется внимание администратора' : '✅ Все спокойно'}`;

      let successCount = 0;
      for (const admin of adminUsers) {
        try {
          const response = await axios.post(`${this.baseUrl}/sendMessage`, {
            chat_id: admin.telegram_id,
            text: text,
            parse_mode: 'HTML',
            disable_web_page_preview: true
          });

          if (response.data.ok) {
            successCount++;
          }
        } catch (error) {
          console.error(`Failed to send summary to admin ${admin.telegram_id}:`, error.response?.data || error.message);
        }
      }

      return successCount > 0;
    } catch (error) {
      console.error('Failed to send moderation summary:', error.response?.data || error.message);
      return false;
    }
  }

  async handleCallbackQuery(callbackQuery) {
    const { id, data, from, message } = callbackQuery;
    
    try {
      // Подтверждаем получение callback
      await axios.post(`${this.baseUrl}/answerCallbackQuery`, {
        callback_query_id: id,
        text: 'Обрабатываем...'
      });

      const parts = data.split('_');
      const action = parts[0];
      const violationId = parseInt(parts[1]);
      const params = parts.slice(2);
      
      // Проверяем статус нарушения напрямую
      const violationRecord = await db.query(
        'SELECT admin_action, admin_action_at FROM moderation_violations WHERE id = $1',
        [violationId]
      );
      
      if (violationRecord.rows.length === 0) {
        await axios.post(`${this.baseUrl}/answerCallbackQuery`, {
          callback_query_id: id,
          text: '❌ Нарушение не найдено',
          show_alert: true
        });
        return false;
      }
      
      const violation = violationRecord.rows[0];
      if (violation.admin_action && violation.admin_action !== 'none') {
        const processedAt = new Date(violation.admin_action_at).toLocaleString('ru-RU');
        
        await axios.post(`${this.baseUrl}/answerCallbackQuery`, {
          callback_query_id: id,
          text: `⚠️ Уже обработано (${violation.admin_action}) в ${processedAt}`,
          show_alert: true
        });
        return false;
      }
      
      let responseText = '';
      let success = false;
      let newStatus = 'pending';

      switch (action) {
        case 'approve':
          success = await this.handleApprove(violationId);
          responseText = success ? '✅ Сообщение одобрено' : '❌ Ошибка при одобрении';
          newStatus = success ? 'approved' : 'pending';
          break;
          
        case 'reject':
          success = await this.handleReject(violationId);
          responseText = success ? '❌ Сообщение отклонено' : '❌ Ошибка при отклонении';
          newStatus = success ? 'rejected' : 'pending';
          break;
          
        case 'mute':
          const duration = parseInt(params[0]) || 60;
          success = await this.handleMute(violationId, duration);
          responseText = success ? `🔇 Пользователь заглушен на ${duration} мин` : '❌ Ошибка при заглушении';
          newStatus = success ? 'muted' : 'pending';
          break;
          
        case 'ban':
          success = await this.handleBan(violationId);
          responseText = success ? '🚫 Пользователь заблокирован' : '❌ Ошибка при блокировке';
          newStatus = success ? 'banned' : 'pending';
          break;
          
        case 'whitelist':
          success = await this.handleWhitelist(violationId, from.id);
          responseText = success ? '👤 Пользователь добавлен в белый список' : '❌ Ошибка при добавлении в белый список';
          newStatus = success ? 'whitelisted' : 'pending';
          break;
          
        default:
          responseText = '❓ Неизвестное действие';
      }

      // Обновляем статус в базе данных
      if (success) {
        // Обновляем статус в очереди модерации (если запись существует)
        const queueUpdateResult = await db.query(`
          UPDATE moderation_queue
          SET status = $1, reviewed_by_admin_id = (
            SELECT id FROM users WHERE telegram_id = $2 LIMIT 1
          ), reviewed_at = CURRENT_TIMESTAMP, admin_comment = $3
          WHERE violation_id = $4
        `, [newStatus, from.id, `Telegram: ${responseText}`, violationId]);
        
        console.log(`📝 Updated queue status for violation ${violationId}: ${queueUpdateResult.rowCount} rows affected`);
        
        // Редактируем исходное сообщение - убираем кнопки и добавляем статус
        const statusText = `${responseText}\n\n✅ <b>Модерация выполнена</b>\nАдмин: ${from.first_name} (@${from.username || 'без_username'})\nВремя: ${new Date().toLocaleString('ru-RU')}`;
        
        try {
          await axios.post(`${this.baseUrl}/editMessageText`, {
            chat_id: message.chat.id,
            message_id: message.message_id,
            text: message.text + '\n\n' + statusText,
            parse_mode: 'HTML',
            reply_markup: { inline_keyboard: [] }
          });
        } catch (editError) {
          console.error('Failed to edit message:', editError.response?.data || editError.message);
          // Если не удалось отредактировать, отправляем новое сообщение
          await axios.post(`${this.baseUrl}/sendMessage`, {
            chat_id: message.chat.id,
            text: statusText,
            parse_mode: 'HTML',
            reply_to_message_id: message.message_id
          });
        }
        
        // Уведомляем других админов
        await this.notifyOtherAdmins(violationId, from.id, statusText);
      }

      return true;
    } catch (error) {
      console.error('Failed to handle callback query:', error.response?.data || error.message);
      return false;
    }
  }

  async handleApprove(violationId) {
    try {
      // Получаем информацию о нарушении
      const violation = await db.query(
        'SELECT telegram_id FROM moderation_violations WHERE id = $1',
        [violationId]
      );
      
      if (violation.rows.length === 0) {
        return false;
      }
      
      const telegramId = violation.rows[0].telegram_id;
      console.log(`Approving violation ${violationId} for user ${telegramId}`);
      
      // Обновляем статус нарушения
      await db.query(
        'UPDATE moderation_violations SET admin_action = $1, admin_action_at = NOW() WHERE id = $2',
        ['approved', violationId]
      );
      
      return true;
    } catch (error) {
      console.error('Error approving violation:', error);
      return false;
    }
  }

  async handleReject(violationId) {
    try {
      const violation = await db.query(
        'SELECT telegram_id, chat_id, message_id FROM moderation_violations WHERE id = $1',
        [violationId]
      );
      
      if (violation.rows.length === 0) {
        return false;
      }
      
      const { telegram_id: telegramId, chat_id: chatId, message_id: messageId } = violation.rows[0];
      console.log(`Rejecting violation ${violationId} for user ${telegramId}`);
      
      // Реально удаляем сообщение из Telegram канала
      let telegramDeleteSuccess = false;
      if (chatId && messageId) {
        try {
          telegramDeleteSuccess = await this.deleteMessage(chatId, messageId);
          console.log(`🗑️ Telegram message deletion result: ${telegramDeleteSuccess}`);
        } catch (telegramError) {
          console.error(`❌ Failed to delete message ${messageId} in chat ${chatId}:`, telegramError.response?.data || telegramError.message);
        }
      }
      
      // Обновляем статус нарушения
      await db.query(
        'UPDATE moderation_violations SET admin_action = $1, admin_action_at = NOW() WHERE id = $2',
        ['rejected', violationId]
      );
      
      console.log(`❌ Rejecting violation ${violationId} - DB: ✅, Message deleted: ${telegramDeleteSuccess ? '✅' : '❌'}`);
      return true;
    } catch (error) {
      console.error('Error rejecting violation:', error);
      return false;
    }
  }

  async handleMute(violationId, duration) {
    try {
      const violation = await db.query(
        'SELECT telegram_id, chat_id FROM moderation_violations WHERE id = $1',
        [violationId]
      );
      
      if (violation.rows.length === 0) {
        return false;
      }
      
      const { telegram_id: telegramId, chat_id: chatId } = violation.rows[0];
      
      // Реально мутим пользователя в Telegram канале
      let telegramMuteSuccess = false;
      if (chatId) {
        try {
          const untilDate = Math.floor(Date.now() / 1000) + (duration * 60);
          telegramMuteSuccess = await this.restrictChatMember(chatId, telegramId, untilDate);
          console.log(`🔇 Telegram mute result for user ${telegramId}: ${telegramMuteSuccess} (${duration} min)`);
        } catch (telegramError) {
          console.error(`❌ Failed to mute user ${telegramId} in Telegram:`, telegramError.response?.data || telegramError.message);
        }
      }
      
      // Обновляем статус нарушения
      await db.query(
        'UPDATE moderation_violations SET admin_action = $1, admin_action_at = NOW(), mute_duration_minutes = $2 WHERE id = $3',
        ['muted', duration, violationId]
      );
      
      console.log(`🔇 Muting user ${telegramId} for ${duration} minutes (violation ${violationId}) - DB: ✅, Telegram: ${telegramMuteSuccess ? '✅' : '❌'}`);
      return true; // Возвращаем true даже если Telegram мут не удался, т.к. в БД записали
    } catch (error) {
      console.error('Error muting user:', error);
      return false;
    }
  }

  async handleBan(violationId) {
    try {
      const violation = await db.query(
        'SELECT telegram_id, chat_id FROM moderation_violations WHERE id = $1',
        [violationId]
      );
      
      if (violation.rows.length === 0) {
        return false;
      }
      
      const { telegram_id: telegramId, chat_id: chatId } = violation.rows[0];
      
      // Реально блокируем пользователя в Telegram канале
      let telegramBanSuccess = false;
      if (chatId) {
        try {
          const response = await axios.post(`${this.baseUrl}/banChatMember`, {
            chat_id: chatId,
            user_id: telegramId,
            revoke_messages: true // Удаляем все сообщения пользователя
          });
          telegramBanSuccess = response.data.ok;
          console.log(`🚫 Telegram ban result for user ${telegramId}: ${telegramBanSuccess}`);
        } catch (telegramError) {
          console.error(`❌ Failed to ban user ${telegramId} in Telegram:`, telegramError.response?.data || telegramError.message);
        }
      }
      
      // Блокируем пользователя в БД
      await db.query(
        'UPDATE users SET is_blocked = true WHERE telegram_id = $1',
        [telegramId]
      );
      
      // Обновляем статус нарушения
      await db.query(
        'UPDATE moderation_violations SET admin_action = $1, admin_action_at = NOW() WHERE id = $2',
        ['banned', violationId]
      );
      
      console.log(`🚫 Banning user ${telegramId} (violation ${violationId}) - DB: ✅, Telegram: ${telegramBanSuccess ? '✅' : '❌'}`);
      return true; // Возвращаем true даже если Telegram бан не удался, т.к. в БД заблокировали
    } catch (error) {
      console.error('Error banning user:', error);
      return false;
    }
  }

  async handleWhitelist(violationId, adminTelegramId = null) {
    try {
      const violation = await db.query(
        'SELECT telegram_id FROM moderation_violations WHERE id = $1',
        [violationId]
      );
      
      if (violation.rows.length === 0) {
        return false;
      }
      
      const telegramId = violation.rows[0].telegram_id;
      
      // Получаем ID админа из базы данных по telegram_id
      let adminId = null;
      if (adminTelegramId) {
        const adminResult = await db.query(
          'SELECT id FROM users WHERE telegram_id = $1',
          [adminTelegramId]
        );
        if (adminResult.rows.length > 0) {
          adminId = adminResult.rows[0].id;
        }
      }
      
      // Добавляем в белый список
      await db.query(`
        INSERT INTO moderation_whitelist (telegram_id, added_by_admin_id, is_active)
        VALUES ($1, $2, true)
        ON CONFLICT (telegram_id) DO UPDATE SET
          is_active = true,
          added_by_admin_id = EXCLUDED.added_by_admin_id,
          updated_at = CURRENT_TIMESTAMP
      `, [telegramId, adminId]);
      
      // Обновляем статус нарушения
      await db.query(
        'UPDATE moderation_violations SET admin_action = $1, admin_action_at = NOW() WHERE id = $2',
        ['whitelisted', violationId]
      );
      
      console.log(`👤 Adding user ${telegramId} to whitelist (violation ${violationId}) by admin ${adminId || 'unknown'}`);
      return true;
    } catch (error) {
      console.error('Error adding user to whitelist:', error);
      return false;
    }
  }

  getViolationTypeLabel(type) {
    const labels = {
      'spam': 'Спам',
      'advertisement': 'Реклама',
      'banned_word': 'Запрещенные слова',
      'flood': 'Флуд'
    };
    return labels[type] || 'Неизвестно';
  }

  async notifyOtherAdmins(violationId, actionByAdminId, statusMessage) {
    try {
      // Получаем все сохраненные message_id для этого нарушения
      const savedMessages = await db.query(`
        SELECT admin_telegram_id, message_id
        FROM moderation_messages
        WHERE violation_id = $1 AND is_updated = false
      `, [violationId]);
      
      if (savedMessages.rows.length === 0) {
        console.log(`No saved messages found for violation ${violationId}`);
        return;
      }
      
      for (const msgData of savedMessages.rows) {
        // Пропускаем админа, который выполнил действие
        if (msgData.admin_telegram_id == actionByAdminId) {
          continue;
        }
        
        try {
          // Получаем текущий текст сообщения для обновления
          const getMessage = await axios.post(`${this.baseUrl}/getChat`, {
            chat_id: msgData.admin_telegram_id
          });
          
          // Пытаемся обновить исходное сообщение
          await axios.post(`${this.baseUrl}/editMessageReplyMarkup`, {
            chat_id: msgData.admin_telegram_id,
            message_id: msgData.message_id,
            reply_markup: { inline_keyboard: [] } // Убираем кнопки
          });
          
          // Отправляем дополнительное сообщение со статусом
          await axios.post(`${this.baseUrl}/sendMessage`, {
            chat_id: msgData.admin_telegram_id,
            text: `🔄 <b>Обновление по нарушению #${violationId}</b>\n\n${statusMessage}`,
            parse_mode: 'HTML',
            reply_to_message_id: msgData.message_id
          });
          
          // Помечаем сообщение как обновленное
          await db.query(`
            UPDATE moderation_messages
            SET is_updated = true
            WHERE violation_id = $1 AND admin_telegram_id = $2
          `, [violationId, msgData.admin_telegram_id]);
          
          console.log(`✅ Updated moderation message for admin ${msgData.admin_telegram_id}`);
          
        } catch (error) {
          console.error(`Failed to update message for admin ${msgData.admin_telegram_id}:`, error.response?.data || error.message);
          
          // Если не удалось обновить, отправляем новое сообщение
          try {
            await axios.post(`${this.baseUrl}/sendMessage`, {
              chat_id: msgData.admin_telegram_id,
              text: `🔄 <b>Обновление по нарушению #${violationId}</b>\n\n${statusMessage}`,
              parse_mode: 'HTML'
            });
            console.log(`📤 Sent fallback status update to admin ${msgData.admin_telegram_id}`);
          } catch (fallbackError) {
            console.error(`Failed to send fallback message to admin ${msgData.admin_telegram_id}:`, fallbackError.response?.data || fallbackError.message);
          }
        }
      }
    } catch (error) {
      console.error('Error notifying other admins:', error);
    }
  }

  async editTelegramMessage(chatId, messageId, text, replyMarkup = null) {
    try {
      const payload = {
        chat_id: chatId,
        message_id: messageId,
        text: text,
        parse_mode: 'HTML'
      };
      
      if (replyMarkup) {
        payload.reply_markup = replyMarkup;
      }
      
      const response = await axios.post(`${this.baseUrl}/editMessageText`, payload);
      return response.data.ok;
    } catch (error) {
      console.error(`Failed to edit message ${messageId} in chat ${chatId}:`, error.response?.data || error.message);
      return false;
    }
  }

  async deleteMessage(chatId, messageId) {
    try {
      const response = await axios.post(`${this.baseUrl}/deleteMessage`, {
        chat_id: chatId,
        message_id: messageId
      });
      return response.data.ok;
    } catch (error) {
      console.error(`Failed to delete message ${messageId} in chat ${chatId}:`, error.response?.data || error.message);
      return false;
    }
  }

  async restrictChatMember(chatId, userId, untilDate = null) {
    try {
      const payload = {
        chat_id: chatId,
        user_id: userId,
        permissions: {
          can_send_messages: false,
          can_send_media_messages: false,
          can_send_polls: false,
          can_send_other_messages: false,
          can_add_web_page_previews: false,
          can_change_info: false,
          can_invite_users: false,
          can_pin_messages: false
        }
      };
      
      if (untilDate) {
        payload.until_date = untilDate;
      }
      
      const response = await axios.post(`${this.baseUrl}/restrictChatMember`, payload);
      return response.data.ok;
    } catch (error) {
      console.error(`Failed to restrict user ${userId} in chat ${chatId}:`, error.response?.data || error.message);
      return false;
    }
  }

  /**
   * Блокирует пользователя в чате
   */
  async banChatMember(chatId, userId) {
    try {
      const response = await axios.post(`${this.baseUrl}/banChatMember`, {
        chat_id: chatId,
        user_id: userId,
        revoke_messages: true // Удаляем все сообщения пользователя
      });
      
      return response.data.ok;
    } catch (error) {
      console.error(`Failed to ban user ${userId} in chat ${chatId}:`, error.response?.data || error.message);
      return false;
    }
  }

  /**
   * Разблокирует пользователя в чате
   */
  async unbanChatMember(chatId, userId) {
    try {
      const response = await axios.post(`${this.baseUrl}/unbanChatMember`, {
        chat_id: chatId,
        user_id: userId,
        only_if_banned: true // Разблокируем только если пользователь действительно заблокирован
      });
      
      return response.data.ok;
    } catch (error) {
      console.error(`Failed to unban user ${userId} in chat ${chatId}:`, error.response?.data || error.message);
      return false;
    }
  }

  async sendWarningToUser(userId, warningMessage) {
    try {
      const response = await axios.post(`${this.baseUrl}/sendMessage`, {
        chat_id: userId,
        text: warningMessage,
        parse_mode: 'HTML'
      });
      return response.data.ok;
    } catch (error) {
      console.error(`Failed to send warning to user ${userId}:`, error.response?.data || error.message);
      return false;
    }
  }

  async performAutomaticModeration(violationData, moderationSettings) {
    const { user, message, violation } = violationData;
    const actions = [];
    
    try {
      // Проверяем, включена ли автоматическая модерация
      if (!moderationSettings.auto_moderation_enabled) {
        console.log('🔧 Automatic moderation is disabled');
        return { actions: [], success: true };
      }
      
      // Проверяем порог серьезности
      const severityThreshold = parseInt(moderationSettings.auto_action_severity_threshold) || 4;
      if (violation.severity < severityThreshold) {
        console.log(`🔧 Violation severity ${violation.severity} below threshold ${severityThreshold}`);
        return { actions: [], success: true };
      }
      
      console.log(`🤖 Performing automatic moderation for violation ${violation.id}, severity: ${violation.severity}`);
      
      // 1. Удаляем сообщение если включено
      if (moderationSettings.auto_delete_messages && message.chat_id && message.id) {
        const deleted = await this.deleteMessage(message.chat_id, message.id);
        actions.push({
          type: 'delete_message',
          success: deleted,
          details: deleted ? 'Message deleted successfully' : 'Failed to delete message'
        });
        console.log(`🗑️ Message deletion: ${deleted ? 'SUCCESS' : 'FAILED'}`);
      }
      
      // 2. Блокируем пользователя если включено
      if (moderationSettings.auto_mute_users && message.chat_id) {
        const muteDuration = parseInt(moderationSettings.auto_mute_duration_minutes) || 60;
        const untilDate = Math.floor(Date.now() / 1000) + (muteDuration * 60);
        
        const restricted = await this.restrictChatMember(message.chat_id, user.id, untilDate);
        actions.push({
          type: 'restrict_user',
          success: restricted,
          duration_minutes: muteDuration,
          details: restricted ? `User restricted for ${muteDuration} minutes` : 'Failed to restrict user'
        });
        console.log(`🔇 User restriction: ${restricted ? 'SUCCESS' : 'FAILED'} (${muteDuration} min)`);
      }
      
      // 3. Отправляем предупреждение пользователю если включено
      if (moderationSettings.send_user_warnings) {
        const template = moderationSettings.warning_message_template ||
          `⚠️ <b>Предупреждение о нарушении</b>

🚫 Ваше сообщение было удалено, так как оно нарушает правила сообщества.

<b>Причина:</b> {reason}

<b>Что делать дальше:</b>
• Ознакомьтесь с правилами сообщества
• Избегайте подобных нарушений в будущем
• При повторных нарушениях возможна блокировка

💡 <i>Спасибо за понимание и соблюдение правил!</i>`;
        
        const reason = violation.patterns.join(', ') || 'нарушение правил сообщества';
        const warningMessage = template.replace('{reason}', reason);
        
        const sent = await this.sendWarningToUser(user.id, warningMessage);
        actions.push({
          type: 'send_warning',
          success: sent,
          message: warningMessage,
          details: sent ? 'Warning sent successfully' : 'Failed to send warning'
        });
        console.log(`⚠️ Warning message: ${sent ? 'SENT' : 'FAILED'}`);
      }
      
      return { actions, success: true };
      
    } catch (error) {
      console.error('Error performing automatic moderation:', error);
      return {
        actions,
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Отправляет приветственное сообщение с кнопкой запуска Web App
   */
  async sendWelcomeMessage(userId, userFirstName) {
    try {
      const welcomeText = `🚀 <b>Добро пожаловать, ${userFirstName || 'друг'}!</b>

🎯 <b>ChallengeArsenBot</b> — твой персональный помощник для участия в челленджах!

<b>Что ты можешь делать:</b>
🏆 Участвовать в челленджах с хештегами
💎 Зарабатывать баллы за активность
📊 Отслеживать свой рейтинг
🎁 Получать награды и достижения
👥 Соревноваться с другими участниками

<b>Как это работает:</b>
1️⃣ Пиши сообщения с хештегами активных челленджей
2️⃣ Получай баллы автоматически
3️⃣ Поднимайся в рейтинге
4️⃣ Получай крутые награды!

💡 <i>Совет: используй приложение для удобного просмотра челленджей и статистики</i>`;

      const keyboard = {
        inline_keyboard: [
          [
            {
              text: '🚀 Запустить приложение',
              web_app: {
                url: 'https://challengearsenbot.integration-ai.ru'
              }
            }
          ]
        ]
      };

      const response = await axios.post(`${this.baseUrl}/sendMessage`, {
        chat_id: userId,
        text: welcomeText,
        parse_mode: 'HTML',
        reply_markup: keyboard,
        disable_web_page_preview: true
      });

      if (response.data.ok) {
        console.log(`✅ Welcome message sent to user ${userId}`);
        return true;
      } else {
        console.error(`❌ Failed to send welcome message to user ${userId}:`, response.data);
        return false;
      }
    } catch (error) {
      console.error(`❌ Error sending welcome message to user ${userId}:`, error.response?.data || error.message);
      return false;
    }
  }

  /**
   * Отправляет уведомление о новом задании в бот с кнопкой-ссылкой на канал
   */
  async sendNewChallengeNotification(challengeData) {
    if (!this.botToken) {
      console.log('Telegram bot token not configured');
      return false;
    }

    if (!this.channelUrl) {
      console.log('Telegram channel URL not configured');
      return false;
    }

    try {
      const adminUsers = await this.getAdminUsers();
      if (adminUsers.length === 0) {
        console.log('No admin users found for challenge notification');
        return false;
      }

      const { title, description, hashtag, points, date } = challengeData;
      
      const challengeDate = new Date(date).toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });

      const text = `🎯 <b>Новое задание создано!</b>

<b>Название:</b> ${title}
<b>Описание:</b> ${description}
<b>Хештег:</b> ${hashtag}
<b>Баллы:</b> ${points} 💎
<b>Дата:</b> ${challengeDate}

🚀 <i>Задание готово к участию!</i>`;

      const keyboard = {
        inline_keyboard: [
          [
            {
              text: '📢 Перейти в канал',
              url: this.channelUrl
            }
          ]
        ]
      };

      let successCount = 0;
      
      for (const admin of adminUsers) {
        try {
          const response = await axios.post(`${this.baseUrl}/sendMessage`, {
            chat_id: admin.telegram_id,
            text: text,
            parse_mode: 'HTML',
            reply_markup: keyboard,
            disable_web_page_preview: true
          });

          if (response.data.ok) {
            successCount++;
            console.log(`✅ Challenge notification sent to admin ${admin.username || admin.first_name} (${admin.telegram_id})`);
          }
        } catch (error) {
          console.error(`❌ Failed to send challenge notification to admin ${admin.telegram_id}:`, error.response?.data || error.message);
        }
      }

      console.log(`📤 Challenge notification sent to ${successCount}/${adminUsers.length} admins`);
      return successCount > 0;
    } catch (error) {
      console.error('Failed to send challenge notification:', error.response?.data || error.message);
      return false;
    }
  }

  getActionLabel(action) {
    const labels = {
      'warning': 'Предупреждение',
      'mute': 'Заглушение',
      'review': 'Ручная проверка',
      'ban': 'Блокировка',
      'none': 'Без действий'
    };
    return labels[action] || 'Неизвестно';
  }
}

const telegramNotifications = new TelegramNotifications();

// Экспортируем функции для использования в других модулях
module.exports = telegramNotifications;
module.exports.sendModerationAlert = telegramNotifications.sendModerationAlert.bind(telegramNotifications);
module.exports.handleModerationCallback = telegramNotifications.handleCallbackQuery.bind(telegramNotifications);
module.exports.sendWelcomeMessage = telegramNotifications.sendWelcomeMessage.bind(telegramNotifications);
module.exports.sendNewChallengeNotification = telegramNotifications.sendNewChallengeNotification.bind(telegramNotifications);