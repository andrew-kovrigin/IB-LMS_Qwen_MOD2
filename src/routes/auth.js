const express = require('express');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const { promisify } = require('util');
const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many login attempts from this IP, please try again after 15 minutes'
});

router.get('/', (req, res) => {
  // If the user is already logged in, redirect based on role
  if (req.session.userId) {
    const role = req.session.userRole;
    if (role === 'admin') {return res.redirect('/admin');}
    if (role === 'manager') {return res.redirect('/manager');}
    return res.redirect('/student');
  }
  // If not logged in, redirect to the login page
  res.redirect('/login');
});

router.get('/login', (req, res) => {
  res.render('auth/login', { error: null });
});

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body;

  const user = await new Promise((resolve, reject) => {
    req.db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
      if (err) {return reject(err);}
      resolve(row);
    });
  });

  if (!user) {
    return res.render('auth/login', { error: 'Invalid credentials' });
  }

  const match = await bcrypt.compare(password, user.password);

  if (!match) {
    return res.render('auth/login', { error: 'Invalid credentials' });
  }

  req.session.userId = user.id;
  req.session.userRole = user.role;
  req.session.userName = user.full_name;

  // Add training sender info to session for admin users
  if (user.role === 'admin') {
    try {
      req.db.get('SELECT full_name FROM users WHERE is_training_sender = 1', [], (err, row) => {
        if (err) {
          console.error('Error fetching training sender info:', err);
          req.session.trainingSenderName = 'Ошибка загрузки';
        } else {
          req.session.trainingSenderName = row ? row.full_name : 'Не установлен';
        }
      });
    } catch (err) {
      console.error('Error fetching training sender info:', err);
      req.session.trainingSenderName = 'Ошибка загрузки';
    }
  }

  // Redirect based on role
  if (user.role === 'admin') {res.redirect('/admin');}
  else if (user.role === 'manager') {res.redirect('/manager');}
  else {res.redirect('/student');}
});

router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

// Student authorization via link
router.get('/auth/link/:token', async (req, res) => {
  const { token } = req.params;

  try {
    // Check if the token exists in the assignments table
    const assignment = await new Promise((resolve, reject) => {
      req.db.get('SELECT * FROM assignments WHERE guest_token = ?', [token], (err, row) => {
        if (err) {return reject(err);}
        resolve(row);
      });
    });

    if (!assignment) {
      return res.status(404).render('auth/login', { error: 'Invalid authorization link' });
    }

    // Get user details for the assignment
    const user = await new Promise((resolve, reject) => {
      req.db.get('SELECT * FROM users WHERE id = ?', [assignment.user_id], (err, row) => {
        if (err) {return reject(err);}
        resolve(row);
      });
    });

    if (!user) {
      return res.status(404).render('auth/login', { error: 'User not found' });
    }

    // Set session for the user
    req.session.userId = user.id;
    req.session.userRole = user.role;
    req.session.userName = user.full_name;

    // Add training sender info to session for admin users
    if (user.role === 'admin') {
      try {
        await new Promise((resolve) => {
          req.db.get('SELECT full_name FROM users WHERE is_training_sender = 1', [], (_err, row) => {
            if (_err) {
              console.error('Error fetching training sender info:', _err);
              req.session.trainingSenderName = 'Ошибка загрузки';
              resolve();
            } else {
              req.session.trainingSenderName = row ? row.full_name : 'Не установлен';
              resolve();
            }
          });
        });
      } catch (err) {
        console.error('Error fetching training sender info:', err);
        req.session.trainingSenderName = 'Ошибка загрузки';
      }
    }

    // Save session and then redirect
    await promisify(req.session.save).call(req.session);
    res.redirect('/student');
  } catch (error) {
    console.error('Error during link authorization:', error);
    res.status(500).render('auth/login', { error: 'Authorization failed' });
  }
});

// Show authorization link page
router.get('/auth/link', (req, res) => {
  res.render('auth/auth-link', { error: null });
});

// Handle authorization link form submission
router.post('/auth/link', async (req, res) => {
  const { token } = req.body;

  try {
    // Check if the token exists in the assignments table
    const assignment = await new Promise((resolve, reject) => {
      req.db.get('SELECT * FROM assignments WHERE guest_token = ?', [token], (err, row) => {
        if (err) {return reject(err);}
        resolve(row);
      });
    });

    if (!assignment) {
      return res.status(404).render('auth/auth-link', { error: 'Invalid authorization token' });
    }

    // Get user details for the assignment
    const user = await new Promise((resolve, reject) => {
      req.db.get('SELECT * FROM users WHERE id = ?', [assignment.user_id], (err, row) => {
        if (err) {return reject(err);}
        resolve(row);
      });
    });

    if (!user) {
      return res.status(404).render('auth/auth-link', { error: 'User not found' });
    }

    // Set session for the user
    req.session.userId = user.id;
    req.session.userRole = user.role;
    req.session.userName = user.full_name;

    // Add training sender info to session for admin users
    if (user.role === 'admin') {
      try {
        await new Promise((resolve) => {
          req.db.get('SELECT full_name FROM users WHERE is_training_sender = 1', [], (_err, row) => {
            if (_err) {
              console.error('Error fetching training sender info:', _err);
              req.session.trainingSenderName = 'Ошибка загрузки';
              resolve();
            } else {
              req.session.trainingSenderName = row ? row.full_name : 'Не установлен';
              resolve();
            }
          });
        });
      } catch (err) {
        console.error('Error fetching training sender info:', err);
        req.session.trainingSenderName = 'Ошибка загрузки';
      }
    }

    // Save session and then redirect
    await promisify(req.session.save).call(req.session);
    res.redirect('/student');
  } catch (error) {
    console.error('Error during link authorization:', error);
    res.status(500).render('auth/auth-link', { error: 'Authorization failed' });
  }
});

module.exports = router;
