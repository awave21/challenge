const Joi = require('joi');

// User validation schemas
const userSchemas = {
  create: Joi.object({
    telegram_id: Joi.number().integer().positive().required(),
    username: Joi.string().alphanum().min(1).max(255).allow(null),
    first_name: Joi.string().min(1).max(255).allow(null),
    last_name: Joi.string().min(1).max(255).allow(null)
  }),
  
  update: Joi.object({
    username: Joi.string().alphanum().min(1).max(255).allow(null),
    first_name: Joi.string().min(1).max(255).allow(null),
    last_name: Joi.string().min(1).max(255).allow(null)
  }),
  
  updatePoints: Joi.object({
    points: Joi.number().integer().min(0).required()
  })
};

// Challenge validation schemas
const challengeSchemas = {
  create: Joi.object({
    title: Joi.string().min(1).max(500).required(),
    description: Joi.string().min(1).required(),
    hashtag: Joi.string().pattern(/^#[a-zA-Zа-яА-Я0-9_]+$/u).max(100).required(),
    points: Joi.number().integer().positive().required(),
    date: Joi.date().iso().required()
  }),
  
  update: Joi.object({
    title: Joi.string().min(1).max(500),
    description: Joi.string().min(1),
    hashtag: Joi.string().pattern(/^#[a-zA-Zа-яА-Я0-9_]+$/u).max(100),
    points: Joi.number().integer().positive()
  })
};

// Submission validation schemas
const submissionSchemas = {
  create: Joi.object({
    user_id: Joi.number().integer().positive().required(),
    challenge_id: Joi.number().integer().positive().required(),
    message_text: Joi.string().min(1).required(),
    hashtags: Joi.string().required()
  })
};

// Banned word validation schemas
const bannedWordSchemas = {
  create: Joi.object({
    word: Joi.string().min(1).max(255).required()
  })
};

// Generic parameter validation schemas
const paramSchemas = {
  id: Joi.object({
    id: Joi.number().integer().positive().required()
  }),
  
  telegramId: Joi.object({
    telegramId: Joi.number().integer().positive().required()
  }),
  
  limit: Joi.object({
    limit: Joi.number().integer().min(1).max(100).default(10)
  })
};

// Validation middleware factory
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const data = source === 'params' ? req.params : 
                 source === 'query' ? req.query : req.body;
    
    const { error, value } = schema.validate(data, {
      abortEarly: false,
      stripUnknown: true,
      convert: true
    });
    
    if (error) {
      const validationError = new Error('Validation failed');
      validationError.name = 'ValidationError';
      validationError.details = error.details;
      return next(validationError);
    }
    
    // Replace the original data with validated and sanitized data
    if (source === 'params') {
      req.params = value;
    } else if (source === 'query') {
      req.query = value;
    } else {
      req.body = value;
    }
    
    next();
  };
}

// Specific validation middleware
const validateUser = {
  create: validate(userSchemas.create),
  update: validate(userSchemas.update),
  updatePoints: validate(userSchemas.updatePoints),
  id: validate(paramSchemas.id, 'params'),
  telegramId: validate(paramSchemas.telegramId, 'params')
};

const validateChallenge = {
  create: validate(challengeSchemas.create),
  update: validate(challengeSchemas.update),
  id: validate(paramSchemas.id, 'params')
};

const validateSubmission = {
  create: validate(submissionSchemas.create),
  id: validate(paramSchemas.id, 'params')
};

const validateBannedWord = {
  create: validate(bannedWordSchemas.create),
  id: validate(paramSchemas.id, 'params')
};

const validateQuery = {
  limit: validate(paramSchemas.limit, 'query')
};

module.exports = {
  validate,
  validateUser,
  validateChallenge,
  validateSubmission,
  validateBannedWord,
  validateQuery
};