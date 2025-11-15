const rateLimit = require('express-rate-limit');
const { query } = require('../config/database');

// Owner bypass middleware - checks if user is owner and sets bypass flag
const ownerBypassMiddleware = async (req, res, next) => {
  try {
    const telegramId = req.body?.telegram_id || req.body?.id;
    if (!telegramId) {
      return next();
    }

    // Check if user has owner role (simple role field)
    const result = await query(`
      SELECT role
      FROM users
      WHERE telegram_id = $1
    `, [telegramId]);

    const isOwner = result.rows.length > 0 && result.rows[0].role === 'owner';
    if (isOwner) {
      req.isOwner = true;
      console.log(`🔓 Owner detected, rate limit will be bypassed: ${telegramId}`);
    }
    
    next();
  } catch (error) {
    console.error('Error checking owner status:', error);
    next();
  }
};

// Enhanced rate limiting for different endpoints
const createRateLimiter = (windowMs, max, message, skipOwners = false) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      error: 'Too Many Requests',
      message,
      retryAfter: Math.ceil(windowMs / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    // Skip rate limiting for owners if enabled
    skip: skipOwners ? (req) => {
      return req.isOwner === true;
    } : undefined,
    handler: (req, res) => {
      console.warn(`Rate limit exceeded for IP: ${req.ip}, endpoint: ${req.path}`);
      res.status(429).json({
        error: 'Too Many Requests',
        message,
        retryAfter: Math.ceil(windowMs / 1000)
      });
    }
  });
};

// Different rate limits for different endpoint types
const rateLimiters = {
  // General API rate limiting
  general: createRateLimiter(
    15 * 60 * 1000, // 15 minutes
    100, // 100 requests per window
    'Too many API requests, please try again later'
  ),
  
  // Stricter limits for write operations
  write: createRateLimiter(
    15 * 60 * 1000, // 15 minutes
    20, // 20 write operations per window
    'Too many write operations, please try again later'
  ),
  
  // More lenient limits for moderation operations (with owner bypass)
  moderation: createRateLimiter(
    5 * 60 * 1000, // 5 minutes
    50, // 50 operations per window
    'Too many moderation operations, please try again later',
    true // skipOwners = true
  ),
  
  // Very strict limits for authentication-related endpoints (but skip owners)
  auth: createRateLimiter(
    15 * 60 * 1000, // 15 minutes
    5, // 5 attempts per window
    'Too many authentication attempts, please try again later',
    true // skipOwners = true
  ),
  
  // Moderate limits for read operations
  read: createRateLimiter(
    1 * 60 * 1000, // 1 minute
    30, // 30 requests per minute
    'Too many read requests, please slow down'
  )
};

// Security headers middleware
const securityHeaders = (req, res, next) => {
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  // Enable XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Permissions policy
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // Strict transport security (HTTPS only in production)
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  next();
};

// Request sanitization middleware
const sanitizeRequest = (req, res, next) => {
  // Log suspicious patterns
  const suspiciousPatterns = [
    /script/i,
    /javascript/i,
    /vbscript/i,
    /onload/i,
    /onerror/i,
    /<.*>/,
    /union.*select/i,
    /drop.*table/i,
    /insert.*into/i,
    /delete.*from/i
  ];
  
  const checkForSuspiciousContent = (obj, path = '') => {
    if (typeof obj === 'string') {
      for (const pattern of suspiciousPatterns) {
        if (pattern.test(obj)) {
          console.warn(`Suspicious content detected in ${path}: ${obj.substring(0, 100)}`);
          return true;
        }
      }
    } else if (typeof obj === 'object' && obj !== null) {
      for (const [key, value] of Object.entries(obj)) {
        if (checkForSuspiciousContent(value, `${path}.${key}`)) {
          return true;
        }
      }
    }
    return false;
  };
  
  // Check request body, query, and params
  if (checkForSuspiciousContent(req.body, 'body') ||
      checkForSuspiciousContent(req.query, 'query') ||
      checkForSuspiciousContent(req.params, 'params')) {
    
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Request contains potentially malicious content'
    });
  }
  
  next();
};

// IP whitelist middleware (for admin operations)
const ipWhitelist = (allowedIPs = []) => {
  return (req, res, next) => {
    if (allowedIPs.length === 0) {
      return next(); // No whitelist configured, allow all
    }
    
    const clientIP = req.ip || req.connection.remoteAddress;
    
    if (!allowedIPs.includes(clientIP)) {
      console.warn(`Unauthorized IP access attempt: ${clientIP}`);
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied from this IP address'
      });
    }
    
    next();
  };
};

module.exports = {
  rateLimiters,
  securityHeaders,
  sanitizeRequest,
  ipWhitelist,
  ownerBypassMiddleware
};