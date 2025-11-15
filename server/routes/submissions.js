const express = require('express');
const { query, transaction } = require('../config/database');
const { validateSubmission, validateQuery } = require('../middleware/validation');

const router = express.Router();

// GET /api/submissions - Get all submissions with pagination
router.get('/', validateQuery.limit, async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    const offset = req.query.offset ? parseInt(req.query.offset) : 0;
    
    const result = await query(
      `SELECT s.id, s.user_id, s.challenge_id, s.message_text, s.hashtags, 
              s.points_awarded, s.submitted_at,
              u.username, u.first_name, u.last_name,
              c.title as challenge_title, c.hashtag as challenge_hashtag
       FROM submissions s
       JOIN users u ON s.user_id = u.id
       JOIN challenges c ON s.challenge_id = c.id
       ORDER BY s.submitted_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    
    const countResult = await query('SELECT COUNT(*) as total FROM submissions');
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

// GET /api/submissions/user/:userId - Get submissions by user
router.get('/user/:userId', validateQuery.limit, async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { limit = 10 } = req.query;
    const offset = req.query.offset ? parseInt(req.query.offset) : 0;
    
    // Validate userId is a positive integer
    if (!Number.isInteger(parseInt(userId)) || parseInt(userId) <= 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid user ID'
      });
    }
    
    const result = await query(
      `SELECT s.id, s.user_id, s.challenge_id, s.message_text, s.hashtags, 
              s.points_awarded, s.submitted_at,
              c.title as challenge_title, c.hashtag as challenge_hashtag, c.date as challenge_date
       FROM submissions s
       JOIN challenges c ON s.challenge_id = c.id
       WHERE s.user_id = $1
       ORDER BY s.submitted_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    
    const countResult = await query(
      'SELECT COUNT(*) as total FROM submissions WHERE user_id = $1',
      [userId]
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

// GET /api/submissions/challenge/:challengeId - Get submissions by challenge
router.get('/challenge/:challengeId', validateQuery.limit, async (req, res, next) => {
  try {
    const { challengeId } = req.params;
    const { limit = 10 } = req.query;
    const offset = req.query.offset ? parseInt(req.query.offset) : 0;
    
    // Validate challengeId is a positive integer
    if (!Number.isInteger(parseInt(challengeId)) || parseInt(challengeId) <= 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid challenge ID'
      });
    }
    
    const result = await query(
      `SELECT s.id, s.user_id, s.challenge_id, s.message_text, s.hashtags, 
              s.points_awarded, s.submitted_at,
              u.username, u.first_name, u.last_name
       FROM submissions s
       JOIN users u ON s.user_id = u.id
       WHERE s.challenge_id = $1
       ORDER BY s.submitted_at DESC
       LIMIT $2 OFFSET $3`,
      [challengeId, limit, offset]
    );
    
    const countResult = await query(
      'SELECT COUNT(*) as total FROM submissions WHERE challenge_id = $1',
      [challengeId]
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

// GET /api/submissions/stats/today - Get today's submission statistics
router.get('/stats/today', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT 
         COUNT(*) as count,
         COALESCE(SUM(points_awarded), 0) as total_points,
         COUNT(DISTINCT user_id) as unique_users,
         COUNT(DISTINCT challenge_id) as challenges_with_submissions
       FROM submissions 
       WHERE DATE(submitted_at) = CURRENT_DATE`
    );
    
    const stats = result.rows[0];
    
    res.json({
      today_stats: {
        submission_count: parseInt(stats.count),
        total_points: parseInt(stats.total_points),
        unique_users: parseInt(stats.unique_users),
        challenges_with_submissions: parseInt(stats.challenges_with_submissions)
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/submissions/stats/period - Get submission statistics for a period
router.get('/stats/period', async (req, res, next) => {
  try {
    const { days = 7 } = req.query;
    const daysInt = parseInt(days);
    
    if (!Number.isInteger(daysInt) || daysInt <= 0 || daysInt > 365) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Days must be a positive integer between 1 and 365'
      });
    }
    
    const result = await query(
      `SELECT 
         DATE(submitted_at) as date,
         COUNT(*) as count,
         COALESCE(SUM(points_awarded), 0) as total_points,
         COUNT(DISTINCT user_id) as unique_users
       FROM submissions 
       WHERE submitted_at >= CURRENT_DATE - INTERVAL '${daysInt} days'
       GROUP BY DATE(submitted_at)
       ORDER BY date DESC`
    );
    
    res.json({
      period_stats: result.rows.map(row => ({
        date: row.date,
        submission_count: parseInt(row.count),
        total_points: parseInt(row.total_points),
        unique_users: parseInt(row.unique_users)
      }))
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/submissions - Create new submission
router.post('/', validateSubmission.create, async (req, res, next) => {
  try {
    const { user_id, challenge_id, message_text, hashtags } = req.body;
    
    // Use transaction to ensure data consistency
    const result = await transaction(async (client) => {
      // Verify user exists and is not blocked
      const userResult = await client.query(
        'SELECT id, is_blocked FROM users WHERE id = $1',
        [user_id]
      );
      
      if (userResult.rows.length === 0) {
        const error = new Error('User not found');
        error.status = 404;
        throw error;
      }
      
      if (userResult.rows[0].is_blocked) {
        const error = new Error('User is blocked and cannot submit');
        error.status = 403;
        throw error;
      }
      
      // Verify challenge exists and is active
      const challengeResult = await client.query(
        'SELECT id, is_active, points FROM challenges WHERE id = $1',
        [challenge_id]
      );
      
      if (challengeResult.rows.length === 0) {
        const error = new Error('Challenge not found');
        error.status = 404;
        throw error;
      }
      
      if (!challengeResult.rows[0].is_active) {
        const error = new Error('Challenge is not active');
        error.status = 400;
        throw error;
      }
      
      // Check if user already submitted for this challenge
      const existingSubmission = await client.query(
        'SELECT id FROM submissions WHERE user_id = $1 AND challenge_id = $2',
        [user_id, challenge_id]
      );
      
      if (existingSubmission.rows.length > 0) {
        const error = new Error('User has already submitted for this challenge');
        error.status = 409;
        throw error;
      }
      
      // Use points from challenge, not from request
      const challengePoints = challengeResult.rows[0].points;
      
      // Create submission
      const submissionResult = await client.query(
        `INSERT INTO submissions (user_id, challenge_id, message_text, hashtags, points_awarded, submitted_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         RETURNING id, user_id, challenge_id, message_text, hashtags, points_awarded, submitted_at`,
        [user_id, challenge_id, message_text, hashtags, challengePoints]
      );
      
      // Update user points
      await client.query(
        'UPDATE users SET points = points + $1, last_activity = CURRENT_TIMESTAMP WHERE id = $2',
        [challengePoints, user_id]
      );
      
      return submissionResult.rows[0];
    });
    
    res.status(201).json({
      message: 'Submission created successfully',
      submission: result
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        error: error.status === 404 ? 'Not Found' : 
               error.status === 403 ? 'Forbidden' :
               error.status === 409 ? 'Conflict' : 'Bad Request',
        message: error.message
      });
    }
    next(error);
  }
});

// GET /api/submissions/:id - Get submission by ID
router.get('/:id', validateSubmission.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query(
      `SELECT s.id, s.user_id, s.challenge_id, s.message_text, s.hashtags, 
              s.points_awarded, s.submitted_at,
              u.username, u.first_name, u.last_name,
              c.title as challenge_title, c.hashtag as challenge_hashtag, c.date as challenge_date
       FROM submissions s
       JOIN users u ON s.user_id = u.id
       JOIN challenges c ON s.challenge_id = c.id
       WHERE s.id = $1`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Submission not found'
      });
    }
    
    res.json({
      submission: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;