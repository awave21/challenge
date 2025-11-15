const axios = require('axios');

class AkismetSpamDetector {
  constructor(apiKey, blogUrl) {
    this.apiKey = apiKey;
    this.blogUrl = blogUrl;
    this.baseUrl = `https://${apiKey}.rest.akismet.com/1.1/`;
  }

  async verifyKey() {
    try {
      const response = await axios.post('https://rest.akismet.com/1.1/verify-key', 
        new URLSearchParams({
          key: this.apiKey,
          blog: this.blogUrl
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'ChallengeArsenBot/1.0'
          }
        }
      );
      return response.data === 'valid';
    } catch (error) {
      console.error('Akismet key verification failed:', error);
      return false;
    }
  }

  async checkSpam(messageData) {
    try {
      const params = new URLSearchParams({
        blog: this.blogUrl,
        user_ip: messageData.user_ip || '127.0.0.1',
        user_agent: messageData.user_agent || 'Telegram Bot',
        comment_type: 'comment',
        comment_author: messageData.username || 'Anonymous',
        comment_content: messageData.message_text,
        comment_date_gmt: new Date().toISOString(),
        blog_lang: 'ru',
        blog_charset: 'UTF-8'
      });

      const response = await axios.post(`${this.baseUrl}comment-check`, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ChallengeArsenBot/1.0'
        }
      });

      const isSpam = response.data === 'true';
      const discard = response.headers['x-akismet-pro-tip'] === 'discard';

      return {
        is_spam: isSpam,
        should_discard: discard,
        confidence: discard ? 'high' : (isSpam ? 'medium' : 'low'),
        provider: 'akismet'
      };
    } catch (error) {
      console.error('Akismet spam check failed:', error);
      return {
        is_spam: false,
        should_discard: false,
        confidence: 'unknown',
        provider: 'akismet',
        error: error.message
      };
    }
  }

  async submitSpam(messageData) {
    try {
      const params = new URLSearchParams({
        blog: this.blogUrl,
        user_ip: messageData.user_ip || '127.0.0.1',
        user_agent: messageData.user_agent || 'Telegram Bot',
        comment_type: 'comment',
        comment_author: messageData.username || 'Anonymous',
        comment_content: messageData.message_text,
        comment_date_gmt: new Date().toISOString()
      });

      await axios.post(`${this.baseUrl}submit-spam`, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ChallengeArsenBot/1.0'
        }
      });

      return { success: true };
    } catch (error) {
      console.error('Akismet submit spam failed:', error);
      return { success: false, error: error.message };
    }
  }

  async submitHam(messageData) {
    try {
      const params = new URLSearchParams({
        blog: this.blogUrl,
        user_ip: messageData.user_ip || '127.0.0.1',
        user_agent: messageData.user_agent || 'Telegram Bot',
        comment_type: 'comment',
        comment_author: messageData.username || 'Anonymous',
        comment_content: messageData.message_text,
        comment_date_gmt: new Date().toISOString()
      });

      await axios.post(`${this.baseUrl}submit-ham`, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ChallengeArsenBot/1.0'
        }
      });

      return { success: true };
    } catch (error) {
      console.error('Akismet submit ham failed:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = AkismetSpamDetector;