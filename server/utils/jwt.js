const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../config/database');

class JWTManager {
  constructor() {
    this.secret = process.env.JWT_SECRET || this.generateFallbackSecret();
    this.refreshSecret = process.env.JWT_REFRESH_SECRET || this.generateFallbackSecret();
    this.accessTokenExpiry = process.env.JWT_ACCESS_EXPIRY || '15m';
    this.refreshTokenExpiry = process.env.JWT_REFRESH_EXPIRY || '7d';
    
    if (!process.env.JWT_SECRET) {
      console.warn('⚠️  JWT_SECRET not set in environment. Using generated secret.');
    }
  }

  generateFallbackSecret() {
    return crypto.randomBytes(64).toString('hex');
  }

  async generateTokenPair(user) {
    try {
      // Получаем роль с наивысшим приоритетом
      const userRole = await this.getUserHighestRole(user.id);
      
      const accessPayload = {
        sub: user.id,
        username: user.username,
        telegram_id: user.telegram_id,
        role: userRole,
        type: 'access'
      };

      const refreshPayload = {
        sub: user.id,
        type: 'refresh'
      };

      const accessToken = jwt.sign(accessPayload, this.secret, {
        expiresIn: this.accessTokenExpiry,
        issuer: 'challengearsenbot',
        audience: 'challengearsenbot-api'
      });

      const refreshToken = jwt.sign(refreshPayload, this.refreshSecret, {
        expiresIn: this.refreshTokenExpiry,
        issuer: 'challengearsenbot',
        audience: 'challengearsenbot-api'
      });

      return {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: this.parseExpiry(this.accessTokenExpiry),
        token_type: 'Bearer'
      };
    } catch (error) {
      console.error('Token generation failed:', error);
      throw new Error('Failed to generate authentication tokens');
    }
  }

  verifyAccessToken(token) {
    try {
      return jwt.verify(token, this.secret, {
        issuer: 'challengearsenbot',
        audience: 'challengearsenbot-api'
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Access token expired');
      }
      if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid access token');
      }
      throw error;
    }
  }

  verifyRefreshToken(token) {
    try {
      return jwt.verify(token, this.refreshSecret, {
        issuer: 'challengearsenbot',
        audience: 'challengearsenbot-api'
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Refresh token expired');
      }
      if (error.name === 'JsonWebTokenError') {
        throw new Error('Invalid refresh token');
      }
      throw error;
    }
  }



  async refreshTokens(refreshToken) {
    try {
      // Верификация refresh token
      const decoded = this.verifyRefreshToken(refreshToken);
      
      // Получение данных пользователя
      const userResult = await db.query('SELECT * FROM users WHERE id = $1', [decoded.sub]);
      if (userResult.rows.length === 0) {
        console.error(`❌ Token refresh failed: User ${decoded.sub} not found`);
        throw new Error('Invalid refresh token');
      }
      
      const user = userResult.rows[0];
      
      // Проверка блокировки
      if (user.is_blocked) {
        console.error(`❌ Token refresh failed: User ${user.id} is blocked`);
        throw new Error('User is blocked');
      }
      
      // Получаем роль с наивысшим приоритетом
      const userRole = await this.getUserHighestRole(user.id);
      
      // Генерация новых токенов
      const accessPayload = {
        sub: user.id,
        username: user.username,
        telegram_id: user.telegram_id,
        role: userRole,
        type: 'access'
      };

      const refreshPayload = {
        sub: user.id,
        type: 'refresh'
      };

      const accessToken = jwt.sign(accessPayload, this.secret, {
        expiresIn: this.accessTokenExpiry,
        issuer: 'challengearsenbot',
        audience: 'challengearsenbot-api'
      });

      const newRefreshToken = jwt.sign(refreshPayload, this.refreshSecret, {
        expiresIn: this.refreshTokenExpiry,
        issuer: 'challengearsenbot',
        audience: 'challengearsenbot-api'
      });

      console.log(`✅ Token refresh successful for user ${user.id} (${user.username})`);
      
      return {
        access_token: accessToken,
        refresh_token: newRefreshToken,
        expires_in: this.parseExpiry(this.accessTokenExpiry),
        token_type: 'Bearer'
      };
      
    } catch (error) {
      console.error('❌ Token refresh failed:', error.message);
      
      // Более детальная обработка ошибок
      if (error.message.includes('expired')) {
        throw new Error('Refresh token expired');
      }
      if (error.message.includes('invalid') || error.message.includes('malformed')) {
        throw new Error('Invalid refresh token');
      }
      if (error.message.includes('blocked')) {
        throw new Error('User is blocked');
      }
      
      throw new Error('Token refresh failed');
    }
  }

  async revokeToken(sessionId) {
    // В stateless JWT системе токены отзываются через истечение срока действия
    // При необходимости можно реализовать blacklist
    return true;
  }

  async revokeAllUserTokens(userId, reason = 'manual_revocation') {
    // В stateless JWT системе токены отзываются через истечение срока действия
    // При необходимости можно реализовать blacklist
    return 0;
  }

  parseExpiry(expiry) {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 900; // 15 minutes default
    
    const value = parseInt(match[1]);
    const unit = match[2];
    
    switch (unit) {
      case 's': return value;
      case 'm': return value * 60;
      case 'h': return value * 3600;
      case 'd': return value * 86400;
      default: return 900;
    }
  }

  /**
   * Получение роли с наивысшим приоритетом для пользователя
   * КРИТИЧЕСКИ ВАЖНО: Возвращает роль с максимальным уровнем
   */
  async getUserHighestRole(userId) {
    try {
      const roleResult = await db.query(`
        SELECT r.name, r.level
        FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = $1 AND ur.is_active = true
        ORDER BY r.level DESC
        LIMIT 1
      `, [userId]);

      if (roleResult.rows.length > 0) {
        return roleResult.rows[0].name;
      }

      // Если нет активных ролей, возвращаем роль по умолчанию
      return 'user';
    } catch (error) {
      console.error(`Error getting highest role for user ${userId}:`, error);
      return 'user'; // Безопасное значение по умолчанию
    }
  }
}

module.exports = new JWTManager();