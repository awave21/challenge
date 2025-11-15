const express = require('express');
const { query, transaction } = require('../config/database');
const { validateChallenge, validateQuery } = require('../middleware/validation');
const { sendNewChallengeNotification } = require('../utils/telegramNotifications');
const { roleMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/challenges - Get all challenges with pagination
router.get('/', validateQuery.limit, async (req, res, next) => {
  try {
    const { limit = 10, include_unpublished } = req.query;
    const offset = req.query.offset ? parseInt(req.query.offset) : 0;
    
    // Определяем нужно ли показывать неопубликованные задания (только для админов)
    const showUnpublished = include_unpublished === 'true';
    const whereClause = showUnpublished ? '' : 'WHERE is_published = true';
    
    const result = await query(
      `SELECT id, title, description, hashtag, points, date, is_active, publish_at, is_published, published_at, created_at
       FROM challenges
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    
    const countQuery = showUnpublished
      ? 'SELECT COUNT(*) as total FROM challenges'
      : 'SELECT COUNT(*) as total FROM challenges WHERE is_published = true';
    const countResult = await query(countQuery);
    const total = parseInt(countResult.rows[0].total);
    
    res.json({
      challenges: result.rows,
      pagination: {
        total,
        limit: parseInt(limit),
        offset,
        hasMore: offset + parseInt(limit) < total
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/challenges/active - Get active challenges
router.get('/active', validateQuery.limit, async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    
    const result = await query(
      `SELECT id, title, description, hashtag, points, date, is_active, publish_at, is_published, published_at, created_at
       FROM challenges
       WHERE is_active = true AND is_published = true
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );
    
    res.json({
      challenges: result.rows
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/challenges/:id - Get challenge by ID
router.get('/:id', validateChallenge.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query(
      `SELECT id, title, description, hashtag, points, date, is_active, created_at
       FROM challenges 
       WHERE id = $1`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Challenge not found'
      });
    }
    
    // Get submission count for this challenge
    const submissionResult = await query(
      'SELECT COUNT(*) as submission_count FROM submissions WHERE challenge_id = $1',
      [id]
    );
    
    const challenge = result.rows[0];
    challenge.submission_count = parseInt(submissionResult.rows[0].submission_count);
    
    res.json({
      challenge
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/challenges - Create new challenge (admin/owner only)
router.post('/', roleMiddleware(['admin', 'owner']), validateChallenge.create, async (req, res, next) => {
  try {
    const { title, description, hashtag, points, date, publish_at, publish_immediately } = req.body;
    
    // Добавляем детальное логирование для отладки
    console.log('📝 Challenge creation request:', {
      title,
      date,
      publish_immediately,
      publish_at,
      body: req.body
    });
    
    // Определяем время публикации
    let publishTime;
    let isPublishedNow;
    
    if (publish_immediately === false && publish_at) {
      // Запланированная публикация
      publishTime = new Date(publish_at);
      isPublishedNow = false; // Всегда false для запланированных заданий
      console.log('⏰ Scheduled publication:', { publishTime: publishTime.toISOString(), isPublishedNow });
    } else {
      // Публикация сразу (по умолчанию)
      publishTime = new Date();
      isPublishedNow = true;
      console.log('🚀 Immediate publication:', { publishTime: publishTime.toISOString(), isPublishedNow });
    }
    
    const result = await query(
      `INSERT INTO challenges (title, description, hashtag, points, date, publish_at, is_published, published_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
       RETURNING id, title, description, hashtag, points, date, is_active, publish_at, is_published, published_at, created_at`,
      [title, description, hashtag, points, date, publishTime, isPublishedNow, isPublishedNow ? publishTime : null]
    );
    
    const newChallenge = result.rows[0];
    
    // Отправляем уведомление только если задание публикуется сразу
    if (isPublishedNow) {
      try {
        await sendNewChallengeNotification({
          title: newChallenge.title,
          description: newChallenge.description,
          hashtag: newChallenge.hashtag,
          points: newChallenge.points,
          date: newChallenge.date
        });
        console.log(`📤 Telegram notification sent for new challenge: ${newChallenge.title}`);
      } catch (notificationError) {
        console.error('Failed to send Telegram notification for new challenge:', notificationError);
        // Не прерываем выполнение, если уведомление не отправилось
      }
    } else {
      console.log(`⏰ Challenge scheduled for publication at: ${publishTime.toISOString()}`);
    }
    
    res.status(201).json({
      message: isPublishedNow ? 'Challenge created and published successfully' : 'Challenge created and scheduled for publication',
      challenge: newChallenge
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/challenges/:id - Update challenge (admin/owner only)
router.put('/:id', roleMiddleware(['admin', 'owner']), validateChallenge.id, validateChallenge.update, async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Build dynamic update query
    const updateFields = [];
    const values = [id];
    let paramCount = 2;
    
    Object.keys(updates).forEach(key => {
      updateFields.push(`${key} = $${paramCount}`);
      values.push(updates[key]);
      paramCount++;
    });
    
    if (updateFields.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'No valid fields to update'
      });
    }
    
    const result = await query(
      `UPDATE challenges 
       SET ${updateFields.join(', ')}
       WHERE id = $1
       RETURNING id, title, description, hashtag, points, date, is_active, created_at`,
      values
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Challenge not found'
      });
    }
    
    res.json({
      message: 'Challenge updated successfully',
      challenge: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/challenges/:id/toggle - Toggle challenge active status (admin/owner only)
router.patch('/:id/toggle', roleMiddleware(['admin', 'owner']), validateChallenge.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query(
      `UPDATE challenges 
       SET is_active = NOT is_active
       WHERE id = $1
       RETURNING id, title, description, hashtag, points, date, is_active, created_at`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Challenge not found'
      });
    }
    
    res.json({
      message: `Challenge ${result.rows[0].is_active ? 'activated' : 'deactivated'} successfully`,
      challenge: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/challenges/:id - Delete challenge (admin/owner only)
router.delete('/:id', roleMiddleware(['admin', 'owner']), validateChallenge.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { force } = req.query; // Параметр для принудительного удаления
    
    // Use transaction to ensure data consistency
    const deletedChallenge = await transaction(async (client) => {
      // Check if challenge has submissions
      const submissionResult = await client.query(
        'SELECT COUNT(*) as count FROM submissions WHERE challenge_id = $1',
        [id]
      );
      
      const submissionCount = parseInt(submissionResult.rows[0].count);
      
      if (submissionCount > 0 && force !== 'true') {
        const error = new Error('Cannot delete challenge with existing submissions');
        error.submissionCount = submissionCount;
        throw error;
      }
      
      // If force=true, delete all related submissions first
      if (submissionCount > 0 && force === 'true') {
        await client.query(
          'DELETE FROM submissions WHERE challenge_id = $1',
          [id]
        );
      }
      
      // Delete the challenge
      const deleteResult = await client.query(
        'DELETE FROM challenges WHERE id = $1 RETURNING id, title',
        [id]
      );
      
      if (deleteResult.rows.length === 0) {
        const error = new Error('Challenge not found');
        error.status = 404;
        throw error;
      }
      
      return {
        challenge: deleteResult.rows[0],
        deletedSubmissions: submissionCount > 0 && force === 'true' ? submissionCount : 0
      };
    });
    
    res.json({
      message: deletedChallenge.deletedSubmissions > 0
        ? `Challenge and ${deletedChallenge.deletedSubmissions} related submissions deleted successfully`
        : 'Challenge deleted successfully',
      deletedSubmissions: deletedChallenge.deletedSubmissions
    });
  } catch (error) {
    if (error.message === 'Cannot delete challenge with existing submissions') {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Cannot delete challenge with existing submissions',
        submissionCount: error.submissionCount,
        hint: 'Use ?force=true to delete challenge with all related submissions'
      });
    }
    if (error.status === 404) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Challenge not found'
      });
    }
    next(error);
  }
});

// GET /api/challenges/:id/submissions - Get submissions for a challenge
router.get('/:id/submissions', validateChallenge.id, validateQuery.limit, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { limit = 10 } = req.query;
    const offset = req.query.offset ? parseInt(req.query.offset) : 0;
    
    // First check if challenge exists
    const challengeResult = await query(
      'SELECT id FROM challenges WHERE id = $1',
      [id]
    );
    
    if (challengeResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Challenge not found'
      });
    }
    
    const result = await query(
      `SELECT s.id, s.user_id, s.message_text, s.hashtags, s.points_awarded, s.submitted_at,
              u.username, u.first_name, u.last_name
       FROM submissions s
       JOIN users u ON s.user_id = u.id
       WHERE s.challenge_id = $1
       ORDER BY s.submitted_at DESC
       LIMIT $2 OFFSET $3`,
      [id, limit, offset]
    );
    
    const countResult = await query(
      'SELECT COUNT(*) as total FROM submissions WHERE challenge_id = $1',
      [id]
    );
    const total = parseInt(countResult.rows[0].total);
    
    res.json({
      submissions: result.rows,
      pagination: {
        total,
        limit: parseInt(limit),
        offset,
        hasMore: offset + parseInt(limit) < total
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;