/**
 * LMS Phishing System - Main Application Entry Point
 * Refactored for modularity and maintainability
 */

const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const cron = require('node-cron');
const cookieParser = require('cookie-parser');
const csrf = require('@dr.pogodin/csurf');
const multer = require('multer');

// Database and config
const { initDb, db, dbAsync } = require('./db');
const config = require('./config');
const mailer = require('./mailer');

// Enhanced middleware
const {
  isAuthenticated,
  hasRole,
  errorHandler,
  notFoundHandler,
  attachCommonData
} = require('./middleware');

// Routes
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const managerRoutes = require('./routes/manager');
const studentRoutes = require('./routes/student');
const phishingRoutes = require('./routes/phishing');
const statsRoutes = require('./routes/stats');

// Constants
const { SESSION, CRON } = require('./constants');

// Server setup
const { startServers, setupGracefulShutdown } = require('./server');

// Initialize Express app
const app = express();
const upload = multer({ dest: 'public/uploads/' });

// ==================== Application Configuration ====================

// View engine setup
app.set('views', path.join(__dirname, '../views'));
app.set('view engine', 'ejs');

// Add view helpers for use in EJS templates
const viewHelpers = require('./helpers/viewHelpers');
app.locals.helpers = viewHelpers;
app.locals.truncate = viewHelpers.truncate;
app.locals.formatPercent = viewHelpers.formatPercent;
app.locals.safeGet = viewHelpers.safeGet;
app.locals.getProgressColor = viewHelpers.getProgressColor;
app.locals.getPercentTextColor = viewHelpers.getPercentTextColor;
app.locals.getRoleBadgeClass = viewHelpers.getRoleBadgeClass;
app.locals.getStatusBadgeClass = viewHelpers.getStatusBadgeClass;
app.locals.formatDate = viewHelpers.formatDate;
app.locals.isEmpty = viewHelpers.isEmpty;

// Body parsing
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));
app.use(bodyParser.json({ limit: '10mb' }));

// Static files
app.use(express.static(path.join(__dirname, '../public')));

// Cookie parser
app.use(cookieParser(config.sessionSecret));

// File upload routes (before CSRF)
app.use('/admin/import/users', upload.single('file'));
app.use('/admin/import/courses', upload.single('file'));

// Session management
app.use(session({
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: true, // HTTPS only
    httpOnly: true,
    maxAge: SESSION.MAX_AGE
  }
}));

// CSRF protection
app.use(csrf({ cookie: true }));

// Attach common data to all responses
app.use(attachCommonData);

// Attach DB and CSRF token to request
app.use((req, res, next) => {
  req.db = db;
  req.dbAsync = dbAsync;
  res.locals.csrfToken = req.csrfToken();
  next();
});

// Training sender middleware
app.use('/admin', (req, res, next) => {
  if (req.session && req.session.userRole === 'admin') {
    req.dbAsync.get('SELECT full_name FROM users WHERE is_training_sender = 1')
      .then(row => {
        req.session.trainingSenderName = row ? row.full_name : 'Не установлен';
        next();
      })
      .catch(err => {
        console.error('Error fetching training sender info:', err);
        req.session.trainingSenderName = 'Ошибка загрузки';
        next();
      });
  } else {
    next();
  }
});

// ==================== Routes ====================

// Public routes
app.use('/', authRoutes);

// Phishing caught page (no auth required)
app.get('/phishing-caught', (req, res) => {
  res.render('public/phishing-caught');
});

// Admin routes
app.use('/admin', isAuthenticated, hasRole('admin'), adminRoutes);

// Manager routes
app.use('/manager', isAuthenticated, hasRole('manager'), managerRoutes);

// Student routes
app.use('/student', isAuthenticated, studentRoutes);

// Phishing routes
app.use('/phishing', phishingRoutes);

// Stats routes (admin or manager only)
app.use('/stats', isAuthenticated, (req, res, next) => {
  if (req.session.userRole === 'admin' || req.session.userRole === 'manager') {
    return next();
  }
  res.status(403).send('Доступ запрещен');
}, statsRoutes);

// ==================== Error Handling ====================

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// ==================== Scheduled Tasks ====================

cron.schedule(CRON.CAMPAIGN_CHECK, () => {
  console.log('[Cron] Checking for scheduled campaigns...');
  mailer.processScheduledCampaigns(db);
});

// ==================== Database Initialization ====================

initDb();

// ==================== Start Servers ====================

const { httpsServer, httpServer } = startServers(app);
setupGracefulShutdown(httpsServer, httpServer);

module.exports = app;
