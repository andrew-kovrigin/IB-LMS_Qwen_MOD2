/**
 * Enhanced middleware for Express application
 * Includes error handling, CSRF protection, and role-based access control
 */

const { ROLES } = require('../constants');

/**
 * Check if user is authenticated
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next middleware
 */
const isAuthenticated = (req, res, next) => {
  if (req.session && req.session.userId) {
    return next();
  }
  res.redirect('/login');
};

/**
 * Check if user has required role
 * @param {string} role - Required role
 * @returns {Function} Middleware function
 */
const hasRole = (role) => {
  return (req, res, next) => {
    if (!req.session || !req.session.userRole) {
      return res.status(401).send('Требуется аутентификация');
    }

    if (req.session.userRole === role || req.session.userRole === ROLES.ADMIN) {
      return next();
    }

    res.status(403).send('Доступ запрещен');
  };
};

/**
 * Check if user is admin
 */
const isAdmin = hasRole(ROLES.ADMIN);

/**
 * Check if user is manager or admin
 */
const isManagerOrAdmin = hasRole(ROLES.MANAGER);

/**
 * Check guest access token for courses
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next middleware
 */
const checkGuestToken = (req, res, next) => {
  const token = req.query.token;

  if (!token) {
    return res.redirect('/login');
  }

  req.db.get('SELECT * FROM courses WHERE access_token = ?', [token], (err, course) => {
    if (err) {
      console.error('Guest token check error:', err);
      return res.status(500).send('Ошибка проверки доступа');
    }

    if (!course) {
      return res.status(404).send('Курс не найден или ссылка недействительна');
    }

    req.course = course;
    req.isGuest = true;
    next();
  });
};

/**
 * Global error handler middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 */
const errorHandler = (err, req, res) => {
  console.error('[ErrorHandler]', err);

  // CSRF error
  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).send('Неверный токен CSRF. Обновите страницу и попробуйте снова.');
  }

  // JSON parse error
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).send('Неверный формат данных');
  }

  // Default error
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Внутренняя ошибка сервера';

  res.status(statusCode).json({
    error: {
      message,
      statusCode,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
};

/**
 * Not found handler
 */
const notFoundHandler = (req, res) => {
  res.status(404).render('public/404', {
    user: req.session,
    path: req.path
  });
};

/**
 * Rate limit handler for API endpoints
 */
const createRateLimiter = (windowMs, maxRequests, message) => {
  const requests = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.connection.remoteAddress;

    if (!requests.has(ip)) {
      requests.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    const record = requests.get(ip);

    if (now > record.resetTime) {
      record.count = 1;
      record.resetTime = now + windowMs;
      return next();
    }

    if (record.count >= maxRequests) {
      return res.status(429).json({ error: message });
    }

    record.count++;
    next();
  };
};

/**
 * Attach common data to all responses
 */
const attachCommonData = (req, res, next) => {
  if (req.session) {
    res.locals.user = req.session;
    res.locals.csrfToken = req.csrfToken ? req.csrfToken() : '';
  }
  next();
};

module.exports = {
  isAuthenticated,
  hasRole,
  isAdmin,
  isManagerOrAdmin,
  checkGuestToken,
  errorHandler,
  notFoundHandler,
  createRateLimiter,
  attachCommonData,
};
