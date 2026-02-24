/**
 * UserService - Business logic for user operations
 */

const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { BCRYPT_ROUNDS, RANDOM_PASSWORD_LENGTH } = require('../constants');

class UserService {
  /**
   * Create a new user
   * @param {Object} dbAsync - Async database client
   * @param {Object} userData - User data { email, full_name, password, role }
   * @returns {Promise<Object>} Created user
   */
  static async create(dbAsync, { email, full_name, password, role = 'student' }) {
    if (!email || !full_name || !password) {
      throw new Error('Email, full_name и password обязательны');
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const result = await dbAsync.run(
      'INSERT INTO users (email, full_name, password, role, is_training_sender) VALUES (?, ?, ?, ?, 0)',
      [email, full_name, hashedPassword, role]
    );

    return { id: result.lastID, email, full_name, role };
  }

  /**
   * Create user with random password
   * @param {Object} dbAsync - Async database client
   * @param {Object} userData - User data { email, full_name, role }
   * @returns {Promise<Object>} Created user with plain password
   */
  static async createWithRandomPassword(dbAsync, { email, full_name, role = 'student' }) {
    if (!email || !full_name) {
      throw new Error('Email и full_name обязательны');
    }

    const password = crypto.randomBytes(RANDOM_PASSWORD_LENGTH).toString('hex');
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const result = await dbAsync.run(
      'INSERT INTO users (email, full_name, password, role, is_training_sender) VALUES (?, ?, ?, ?, 0)',
      [email, full_name, hashedPassword, role]
    );

    return {
      id: result.lastID,
      email,
      full_name,
      role,
      plainPassword: password // Return plain password for initial login
    };
  }

  /**
   * Update user
   * @param {Object} dbAsync - Async database client
   * @param {number} userId - User ID
   * @param {Object} userData - User data to update
   * @returns {Promise<Object>} Update result
   */
  static async update(dbAsync, userId, { email, full_name, role, password }) {
    let sql = 'UPDATE users SET email = ?, full_name = ?, role = ?';
    const params = [email, full_name, role];

    if (password) {
      const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
      sql += ', password = ?';
      params.push(hashedPassword);
    }

    sql += ' WHERE id = ?';
    params.push(userId);

    return await dbAsync.run(sql, params);
  }

  /**
   * Delete user
   * @param {Object} dbAsync - Async database client
   * @param {number} userId - User ID
   * @returns {Promise<Object>} Delete result
   */
  static async delete(dbAsync, userId) {
    return await dbAsync.run('DELETE FROM users WHERE id = ?', [userId]);
  }

  /**
   * Get user by ID
   * @param {Object} dbAsync - Async database client
   * @param {number} userId - User ID
   * @returns {Promise<Object|null>} User or null
   */
  static async getById(dbAsync, userId) {
    return await dbAsync.get('SELECT * FROM users WHERE id = ?', [userId]);
  }

  /**
   * Get user by email
   * @param {Object} dbAsync - Async database client
   * @param {string} email - User email
   * @returns {Promise<Object|null>} User or null
   */
  static async getByEmail(dbAsync, email) {
    return await dbAsync.get('SELECT * FROM users WHERE email = ?', [email]);
  }

  /**
   * Get all users grouped by role
   * @param {Object} dbAsync - Async database client
   * @returns {Promise<Object>} Users grouped by role
   */
  static async getAllGroupedByRole(dbAsync) {
    const users = await dbAsync.all('SELECT * FROM users ORDER BY created_at DESC');

    return users.reduce((acc, user) => {
      if (!acc[user.role]) {
        acc[user.role] = [];
      }
      acc[user.role].push(user);
      return acc;
    }, {});
  }

  /**
   * Set training sender status
   * @param {Object} dbAsync - Async database client
   * @param {number} userId - User ID to set as training sender
   * @returns {Promise<void>}
   */
  static async setTrainingSender(dbAsync, userId) {
    // First, reset all training senders
    await dbAsync.run('UPDATE users SET is_training_sender = 0 WHERE is_training_sender = 1');

    // Then set the new training sender
    await dbAsync.run('UPDATE users SET is_training_sender = 1 WHERE id = ?', [userId]);
  }

  /**
   * Get training sender
   * @param {Object} dbAsync - Async database client
   * @returns {Promise<Object|null>} Training sender user or null
   */
  static async getTrainingSender(dbAsync) {
    return await dbAsync.get('SELECT * FROM users WHERE is_training_sender = 1');
  }
}

module.exports = UserService;
