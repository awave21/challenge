const express = require('express');
const { query, transaction } = require('../config/database');
const { validateBannedWord, validateQuery } = require('../middleware/validation');

const router = express.Router();

// GET /api/banned-words - Get all banned words with pagination
router.get('/', validateQuery.limit, async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    const offset = req.query.offset ? parseInt(req.query.offset) : 0;
    
    const result = await query(
      `SELECT id, word, is_active, created_at
       FROM banned_words 
       ORDER BY created_at DESC 
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    
    const countResult = await query('SELECT COUNT(*) as total FROM banned_words');
    const total = parseInt(countResult.rows[0].total);
    
    res.json({
      banned_words: result.rows,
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

// GET /api/banned-words/active - Get active banned words
router.get('/active', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, word, is_active, created_at
       FROM banned_words
       WHERE is_active = true
       ORDER BY word ASC`
    );
    
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// GET /api/banned-words/all - Get all banned words (for frontend compatibility)
router.get('/all', async (req, res, next) => {
  try {
    const { limit = 1000 } = req.query;
    const result = await query(
      `SELECT id, word, is_active, created_at
       FROM banned_words
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );
    
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// POST /api/banned-words - Create new banned word
router.post('/', validateBannedWord.create, async (req, res, next) => {
  try {
    const { word } = req.body;
    
    // Normalize word (lowercase, trim)
    const normalizedWord = word.toLowerCase().trim();
    
    // Check if word already exists
    const existingResult = await query(
      'SELECT id, is_active FROM banned_words WHERE LOWER(word) = $1',
      [normalizedWord]
    );
    
    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];
      if (existing.is_active) {
        return res.status(409).json({
          error: 'Conflict',
          message: 'This word is already banned'
        });
      } else {
        // Reactivate existing banned word
        const result = await query(
          `UPDATE banned_words 
           SET is_active = true 
           WHERE id = $1
           RETURNING id, word, is_active, created_at`,
          [existing.id]
        );
        
        return res.json({
          message: 'Banned word reactivated successfully',
          banned_word: result.rows[0]
        });
      }
    }
    
    const result = await query(
      `INSERT INTO banned_words (word, created_at)
       VALUES ($1, CURRENT_TIMESTAMP)
       RETURNING id, word, is_active, created_at`,
      [normalizedWord]
    );
    
    res.status(201).json({
      message: 'Banned word created successfully',
      banned_word: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/banned-words/:id/toggle - Toggle banned word active status
router.patch('/:id/toggle', validateBannedWord.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query(
      `UPDATE banned_words 
       SET is_active = NOT is_active
       WHERE id = $1
       RETURNING id, word, is_active, created_at`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Banned word not found'
      });
    }
    
    res.json({
      message: `Banned word ${result.rows[0].is_active ? 'activated' : 'deactivated'} successfully`,
      banned_word: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/banned-words/:id - Delete banned word
router.delete('/:id', validateBannedWord.id, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query(
      'DELETE FROM banned_words WHERE id = $1 RETURNING id, word',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Banned word not found'
      });
    }
    
    res.json({
      message: 'Banned word deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/banned-words/check - Check if text contains banned words
router.post('/check', async (req, res, next) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Text is required and must be a string'
      });
    }
    
    // Get all active banned words
    const bannedWordsResult = await query(
      'SELECT word FROM banned_words WHERE is_active = true'
    );
    
    const bannedWords = bannedWordsResult.rows.map(row => row.word);
    const textLower = text.toLowerCase();
    
    // Check for banned words using word boundaries to avoid false positives
    const foundBannedWords = bannedWords.filter(word => {
      const wordPattern = new RegExp(`\\b${word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      return wordPattern.test(textLower);
    });
    
    res.json({
      contains_banned_words: foundBannedWords.length > 0,
      banned_words_found: foundBannedWords,
      is_clean: foundBannedWords.length === 0
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;