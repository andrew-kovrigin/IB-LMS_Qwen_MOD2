/**
 * Database helper utilities
 * Universal promisified wrappers for SQLite3 database operations
 */

const { db } = require('../db');

/**
 * Promisified wrapper for db.get
 * @param {Database} [database] - Optional database instance (uses global db if not provided)
 * @param {string} sql - SQL query
 * @param {Array} [params=[]] - Query parameters
 * @returns {Promise<object|undefined>} - Single row or undefined
 */
function dbGet(database, sql, params = []) {
  // Handle optional first parameter
  if (typeof database === 'string') {
    params = sql;
    sql = database;
    database = db;
  }
  if (!params) {
    params = [];
  }

  return new Promise((resolve, reject) => {
    database.get(sql, params, (err, row) => {
      if (err) {
        return reject(err);
      }
      resolve(row);
    });
  });
}

/**
 * Promisified wrapper for db.all
 * @param {Database} [database] - Optional database instance (uses global db if not provided)
 * @param {string} sql - SQL query
 * @param {Array} [params=[]] - Query parameters
 * @returns {Promise<Array>} - Array of rows
 */
function dbAll(database, sql, params = []) {
  // Handle optional first parameter
  if (typeof database === 'string') {
    params = sql;
    sql = database;
    database = db;
  }
  if (!params) {
    params = [];
  }

  return new Promise((resolve, reject) => {
    database.all(sql, params, (err, rows) => {
      if (err) {
        return reject(err);
      }
      resolve(rows);
    });
  });
}

/**
 * Promisified wrapper for db.run
 * @param {Database} [database] - Optional database instance (uses global db if not provided)
 * @param {string} sql - SQL query
 * @param {Array} [params=[]] - Query parameters
 * @returns {Promise<object>} - Context object with lastID and changes
 */
function dbRun(database, sql, params = []) {
  // Handle optional first parameter
  if (typeof database === 'string') {
    params = sql;
    sql = database;
    database = db;
  }
  if (!params) {
    params = [];
  }

  return new Promise((resolve, reject) => {
    database.run(sql, params, function(err) {
      if (err) {
        return reject(err);
      }
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Execute multiple database operations in a transaction
 * @param {Function} fn - Async function containing transaction operations
 * @param {Database} [customDb] - Optional custom database instance
 * @returns {Promise<any>} - Result of the transaction function
 */
async function dbTransaction(fn, customDb) {
  const useDb = customDb || db;
  const runSql = (sql, params = []) => new Promise((resolve, reject) => {
    useDb.run(sql, params, function(err) {
      err ? reject(err) : resolve({ lastID: this.lastID, changes: this.changes });
    });
  });

  await runSql('BEGIN TRANSACTION');
  try {
    const result = await fn();
    await runSql('COMMIT');
    return result;
  } catch (err) {
    await runSql('ROLLBACK');
    throw err;
  }
}

/**
 * Create a bound version of helpers for a specific database instance
 * Useful for passing around without needing to pass db every time
 * @param {Database} [customDb] - Custom SQLite3 database instance (optional)
 * @returns {object} - Bound helper functions
 */
function createDbHelpers(customDb) {
  const useDb = customDb || db;
  return {
    get: (sql, params) => new Promise((resolve, reject) => {
      useDb.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
    }),
    all: (sql, params) => new Promise((resolve, reject) => {
      useDb.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
    }),
    run: (sql, params) => new Promise((resolve, reject) => {
      useDb.run(sql, params, function(err) {
        err ? reject(err) : resolve({ lastID: this.lastID, changes: this.changes });
      });
    }),
    transaction: (fn) => dbTransaction(fn, useDb)
  };
}

module.exports = {
  dbGet,
  dbAll,
  dbRun,
  dbTransaction,
  createDbHelpers
};
