const express = require('express');
const { query } = require('../config/database');

const router = express.Router();

// GET /api/stats - Get comprehensive system statistics
router.get('/', async (req, res, next) => {
  try {
    // Execute multiple queries in parallel for better performance
    const [
      usersResult,
      challengesResult,
      submissionsResult,
      pointsResult,
      todaySubmissionsResult,
      activeUsersResult,
      bannedWordsResult
    ] = await Promise.all([
      query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE is_blocked = false) as active FROM users'),
      query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE is_active = true) as active FROM challenges'),
      query('SELECT COUNT(*) as total FROM submissions'),
      query('SELECT COALESCE(SUM(points), 0) as total FROM users'),
      query(`SELECT COUNT(*) as count, COALESCE(SUM(points_awarded), 0) as points 
             FROM submissions 
             WHERE DATE(submitted_at) = CURRENT_DATE`),
      query(`SELECT COUNT(DISTINCT user_id) as count 
             FROM submissions 
             WHERE submitted_at >= CURRENT_DATE - INTERVAL '7 days'`),
      query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE is_active = true) as active FROM banned_words')
    ]);

    const stats = {
      users: {
        total: parseInt(usersResult.rows[0].total),
        active: parseInt(usersResult.rows[0].active),
        blocked: parseInt(usersResult.rows[0].total) - parseInt(usersResult.rows[0].active)
      },
      challenges: {
        total: parseInt(challengesResult.rows[0].total),
        active: parseInt(challengesResult.rows[0].active),
        inactive: parseInt(challengesResult.rows[0].total) - parseInt(challengesResult.rows[0].active)
      },
      submissions: {
        total: parseInt(submissionsResult.rows[0].total),
        today: parseInt(todaySubmissionsResult.rows[0].count),
        today_points: parseInt(todaySubmissionsResult.rows[0].points)
      },
      points: {
        total: parseInt(pointsResult.rows[0].total)
      },
      activity: {
        active_users_week: parseInt(activeUsersResult.rows[0].count)
      },
      banned_words: {
        total: parseInt(bannedWordsResult.rows[0].total),
        active: parseInt(bannedWordsResult.rows[0].active)
      }
    };

    res.json({
      stats,
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/stats/leaderboard - Get leaderboard statistics
router.get('/leaderboard', async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    const limitInt = parseInt(limit);
    
    if (!Number.isInteger(limitInt) || limitInt <= 0 || limitInt > 100) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Limit must be a positive integer between 1 and 100'
      });
    }

    const result = await query(
      `SELECT 
         u.id, u.username, u.first_name, u.last_name, u.points,
         u.joined_at, u.last_activity,
         COUNT(s.id) as submission_count,
         ROW_NUMBER() OVER (ORDER BY u.points DESC, u.joined_at ASC) as rank
       FROM users u
       LEFT JOIN submissions s ON u.id = s.user_id
       WHERE u.is_blocked = false AND u.points > 0
       GROUP BY u.id, u.username, u.first_name, u.last_name, u.points, u.joined_at, u.last_activity
       ORDER BY u.points DESC, u.joined_at ASC
       LIMIT $1`,
      [limitInt]
    );

    res.json({
      leaderboard: result.rows.map(row => ({
        ...row,
        rank: parseInt(row.rank),
        points: parseInt(row.points),
        submission_count: parseInt(row.submission_count)
      }))
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/stats/activity - Get activity statistics
router.get('/activity', async (req, res, next) => {
  try {
    const { days = 7 } = req.query;
    const daysInt = parseInt(days);
    
    if (!Number.isInteger(daysInt) || daysInt <= 0 || daysInt > 365) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Days must be a positive integer between 1 and 365'
      });
    }

    const [dailyStats, hourlyStats] = await Promise.all([
      // Daily activity for the specified period
      query(
        `SELECT
           DATE(submitted_at) as date,
           COUNT(*) as submissions,
           COUNT(DISTINCT user_id) as unique_users,
           COALESCE(SUM(points_awarded), 0) as points_awarded
         FROM submissions
         WHERE submitted_at >= CURRENT_DATE - INTERVAL $1 || ' days'
         GROUP BY DATE(submitted_at)
         ORDER BY date DESC`,
        [daysInt]
      ),
      // Hourly activity for today
      query(
        `SELECT 
           EXTRACT(HOUR FROM submitted_at) as hour,
           COUNT(*) as submissions,
           COUNT(DISTINCT user_id) as unique_users
         FROM submissions 
         WHERE DATE(submitted_at) = CURRENT_DATE
         GROUP BY EXTRACT(HOUR FROM submitted_at)
         ORDER BY hour`
      )
    ]);

    res.json({
      daily_activity: dailyStats.rows.map(row => ({
        date: row.date,
        submissions: parseInt(row.submissions),
        unique_users: parseInt(row.unique_users),
        points_awarded: parseInt(row.points_awarded)
      })),
      hourly_activity: hourlyStats.rows.map(row => ({
        hour: parseInt(row.hour),
        submissions: parseInt(row.submissions),
        unique_users: parseInt(row.unique_users)
      }))
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/stats/challenges - Get challenge statistics
router.get('/challenges', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT 
         c.id, c.title, c.hashtag, c.points, c.date, c.is_active,
         COUNT(s.id) as submission_count,
         COUNT(DISTINCT s.user_id) as unique_participants,
         COALESCE(SUM(s.points_awarded), 0) as total_points_awarded,
         CASE 
           WHEN COUNT(s.id) > 0 THEN ROUND(AVG(s.points_awarded), 2)
           ELSE 0
         END as avg_points_per_submission
       FROM challenges c
       LEFT JOIN submissions s ON c.id = s.challenge_id
       GROUP BY c.id, c.title, c.hashtag, c.points, c.date, c.is_active
       ORDER BY c.date DESC, c.created_at DESC
       LIMIT 50`
    );

    res.json({
      challenge_stats: result.rows.map(row => ({
        ...row,
        submission_count: parseInt(row.submission_count),
        unique_participants: parseInt(row.unique_participants),
        total_points_awarded: parseInt(row.total_points_awarded),
        avg_points_per_submission: parseFloat(row.avg_points_per_submission)
      }))
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/stats/users/:userId - Get specific user statistics
router.get('/users/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const userIdInt = parseInt(userId);
    
    if (!Number.isInteger(userIdInt) || userIdInt <= 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid user ID'
      });
    }

    const [userResult, submissionStats, rankResult] = await Promise.all([
      query(
        'SELECT id, username, first_name, last_name, points, joined_at, last_activity, is_blocked, role FROM users WHERE id = $1',
        [userIdInt]
      ),
      query(
        `SELECT 
           COUNT(*) as total_submissions,
           COALESCE(SUM(points_awarded), 0) as total_points_earned,
           COUNT(DISTINCT challenge_id) as challenges_participated,
           MIN(submitted_at) as first_submission,
           MAX(submitted_at) as last_submission
         FROM submissions 
         WHERE user_id = $1`,
        [userIdInt]
      ),
      query(
        `WITH ranked_users AS (
           SELECT id, ROW_NUMBER() OVER (ORDER BY points DESC, joined_at ASC) as rank
           FROM users
           WHERE is_blocked = false AND points > 0
         )
         SELECT rank FROM ranked_users WHERE id = $1`,
        [userIdInt]
      )
    ]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'User not found'
      });
    }

    const user = userResult.rows[0];
    const stats = submissionStats.rows[0];
    const rank = rankResult.rows.length > 0 ? parseInt(rankResult.rows[0].rank) : null;

    res.json({
      user: {
        ...user,
        points: parseInt(user.points)
      },
      stats: {
        total_submissions: parseInt(stats.total_submissions),
        total_points_earned: parseInt(stats.total_points_earned),
        challenges_participated: parseInt(stats.challenges_participated),
        first_submission: stats.first_submission,
        last_submission: stats.last_submission,
        rank: user.is_blocked ? null : rank
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;