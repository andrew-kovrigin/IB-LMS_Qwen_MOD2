/**
 * ImportController - Handle CSV import operations
 */

const fs = require('fs');
const csv = require('csv-parser');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { BCRYPT_ROUNDS } = require('../constants');

class ImportController {
  /**
   * Import users from CSV file
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   */
  static async importUsers(req, res) {
    if (!req.file) {
      return res.status(400).send('Файл не был загружен');
    }

    const results = [];

    try {
      // Read and parse CSV file
      await new Promise((resolve, reject) => {
        fs.createReadStream(req.file.path)
          .pipe(csv())
          .on('data', (data) => results.push(data))
          .on('end', resolve)
          .on('error', reject);
      });

      // Generate salt once for all passwords
      const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
      const stmt = req.dbAsync.prepare(
        'INSERT INTO users (email, full_name, password, role, is_training_sender) VALUES (?, ?, ?, ?, 0)'
      );

      // Process each row
      for (const row of results) {
        if (row.email && row.full_name) {
          const password = crypto.randomBytes(8).toString('hex');
          const hashedPassword = await bcrypt.hash(password, salt);
          const role = row.role || 'student';
          await stmt.run([row.email, row.full_name, hashedPassword, role]);
        }
      }

      await stmt.finalize();
      res.redirect('/admin');
    } catch (err) {
      console.error('User import error:', err);

      if (err.message && err.message.includes('UNIQUE constraint failed')) {
        return res.status(409).send('Пользователь с таким email уже существует');
      }

      res.status(500).send('Error importing users.');
    } finally {
      // Clean up temp file
      if (req.file && req.file.path) {
        fs.unlink(req.file.path, () => {});
      }
    }
  }
}

module.exports = ImportController;
