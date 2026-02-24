/**
 * Database initialization and connection management
 * Refactored for better maintainability and separation of concerns
 */

const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const path = require('path');
const crypto = require('crypto');

const {
  DB_PATH,
  DEFAULT_EMAIL_TEMPLATES,
  DEFAULT_PAGE_TEMPLATES
} = require('./constants/db');
const { BCRYPT_ROUNDS, RANDOM_PASSWORD_LENGTH } = require('./constants');

// Database path
const dbPath = path.resolve(__dirname, '../', DB_PATH);
const db = new sqlite3.Database(dbPath);

/**
 * Generate unique token
 */
const generateToken = () => crypto.randomBytes(32).toString('hex');

/**
 * Create database schema
 */
const createSchema = (db) => {
  db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      password TEXT,
      role TEXT DEFAULT 'student',
      full_name TEXT,
      is_training_sender BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Courses table
    db.run(`CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      description TEXT,
      content JSON,
      is_active BOOLEAN DEFAULT 0,
      access_token TEXT UNIQUE,
      max_attempts INTEGER DEFAULT 3,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Flows (Groups) - User aggregator without direct course binding
    db.run(`CREATE TABLE IF NOT EXISTS flows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Flow-Course relationship (many-to-many)
    db.run(`CREATE TABLE IF NOT EXISTS flow_courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      flow_id INTEGER,
      course_id INTEGER
    )`);

    // Assignments (Flow -> User)
    db.run(`CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      flow_id INTEGER,
      user_id INTEGER,
      guest_token TEXT UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Course Assignments - Track status and score for specific course
    db.run(`CREATE TABLE IF NOT EXISTS course_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER,
      course_id INTEGER,
      user_id INTEGER,
      status TEXT DEFAULT 'in_progress',
      score INTEGER DEFAULT 0,
      completed_at DATETIME,
      UNIQUE(assignment_id, course_id)
    )`);

    // Course Page Progress
    db.run(`CREATE TABLE IF NOT EXISTS page_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER,
      course_id INTEGER,
      user_id INTEGER,
      page_index INTEGER,
      completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(assignment_id, course_id, page_index)
    )`);

    // Course Attempts Tracking
    db.run(`CREATE TABLE IF NOT EXISTS course_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER,
      course_id INTEGER,
      user_id INTEGER,
      attempt_number INTEGER,
      score INTEGER,
      completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(assignment_id, course_id, attempt_number)
    )`);

    // Phishing Campaigns
    db.run(`CREATE TABLE IF NOT EXISTS phishing_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email_template_id INTEGER,
      page_template_id INTEGER,
      flow_id INTEGER,
      status TEXT DEFAULT 'draft',
      scheduled_at DATETIME
    )`);

    // Phishing Logs
    db.run(`CREATE TABLE IF NOT EXISTS phishing_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER,
      user_id INTEGER,
      email TEXT,
      clicked_link BOOLEAN DEFAULT 0,
      submitted_data BOOLEAN DEFAULT 0,
      opened_email BOOLEAN DEFAULT 0,
      clicked_at DATETIME,
      submitted_at DATETIME,
      opened_at DATETIME,
      submitted_username TEXT,
      submitted_password TEXT
    )`);

    // Email Templates
    db.run(`CREATE TABLE IF NOT EXISTS email_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      subject TEXT,
      body_html TEXT,
      sender_domain TEXT,
      sender_email TEXT,
      sender_name TEXT
    )`);

    // Page Templates
    db.run(`CREATE TABLE IF NOT EXISTS page_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      html TEXT
    )`);

    // Quizzes
    db.run(`CREATE TABLE IF NOT EXISTS quizzes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER UNIQUE,
      title TEXT
    )`);

    // Questions
    db.run(`CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quiz_id INTEGER,
      text TEXT,
      type TEXT DEFAULT 'single'
    )`);

    // Answers
    db.run(`CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER,
      text TEXT,
      is_correct BOOLEAN DEFAULT 0
    )`);
  });
};

/**
 * Seed default data
 */
const seedDefaultData = (db) => {
  // Seed default users
  db.get('SELECT count(*) as count FROM users', (err, row) => {
    if (err) {
      return console.error('Error checking user count:', err);
    }

    if (row.count === 0) {
      (async () => {
        try {
          const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
          const defaultPasswords = {
            admin: crypto.randomBytes(RANDOM_PASSWORD_LENGTH).toString('hex'),
            manager: crypto.randomBytes(RANDOM_PASSWORD_LENGTH).toString('hex'),
            student: crypto.randomBytes(RANDOM_PASSWORD_LENGTH).toString('hex'),
          };

          const adminHash = await bcrypt.hash(defaultPasswords.admin, salt);
          const managerHash = await bcrypt.hash(defaultPasswords.manager, salt);
          const studentHash = await bcrypt.hash(defaultPasswords.student, salt);

          db.run('INSERT INTO users (email, password, role, full_name, is_training_sender) VALUES (?, ?, ?, ?, ?)',
            ['admin@test.com', adminHash, 'admin', 'Admin User', 1]);
          db.run('INSERT INTO users (email, password, role, full_name, is_training_sender) VALUES (?, ?, ?, ?, ?)',
            ['manager@test.com', managerHash, 'manager', 'Manager User', 0]);
          db.run('INSERT INTO users (email, password, role, full_name, is_training_sender) VALUES (?, ?, ?, ?, ?)',
            ['student@test.com', studentHash, 'student', 'Student User', 0]);

          console.log('Default users created. Please save these credentials:');
          console.log(`Admin: admin@test.com / ${defaultPasswords.admin}`);
          console.log(`Manager: manager@test.com / ${defaultPasswords.manager}`);
          console.log(`Student: student@test.com / ${defaultPasswords.student}`);
        } catch (hashErr) {
          console.error('Error hashing default passwords:', hashErr);
        }
      })();
    }
  });

  // Seed email templates
  db.get('SELECT count(*) as count FROM email_templates', (err, row) => {
    if (row.count === 0) {
      DEFAULT_EMAIL_TEMPLATES.forEach(template => {
        db.run('INSERT INTO email_templates (name, subject, body_html) VALUES (?, ?, ?)',
          [template.name, template.subject, template.body]);
      });
    }
  });

  // Seed page templates
  db.get('SELECT count(*) as count FROM page_templates', (err, row) => {
    if (row.count === 0) {
      DEFAULT_PAGE_TEMPLATES.forEach(template => {
        db.run('INSERT INTO page_templates (name, html) VALUES (?, ?)',
          [template.name, template.html]);
      });
    }
  });
};

/**
 * Initialize database
 */
const initDb = () => {
  createSchema(db);
  seedDefaultData(db);
};

/**
 * Async database wrapper
 */
const dbAsync = {
  get: (sql, params = []) => new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
  }),
  all: (sql, params = []) => new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
  }),
  run: (sql, params = []) => new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      err ? reject(err) : resolve(this);
    });
  }),
  prepare: (sql) => {
    const stmt = db.prepare(sql);
    return {
      run: (params) => new Promise((resolve, reject) => {
        stmt.run(params, function(err) { err ? reject(err) : resolve(this); });
      }),
      finalize: () => new Promise((resolve, reject) => {
        stmt.finalize((err) => err ? reject(err) : resolve());
      })
    };
  },
};

module.exports = {
  db,
  dbAsync,
  initDb,
  generateToken,
  // Export for testing/migrations
  createSchema,
  seedDefaultData,
};
