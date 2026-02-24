/**
 * Tests for Database Helper Functions
 * Tests the promisified wrappers for SQLite3 operations
 */

const sqlite3 = require('sqlite3');
const { createDbHelpers } = require('./helpers');

// Test database instance (in-memory)
let db;
let dbh; // bound helpers

/**
 * Setup test database before each test
 */
function setupDatabase() {
  db = new sqlite3.Database(':memory:');
  dbh = createDbHelpers(db);
}

/**
 * Close test database after each test
 */
function closeDatabase() {
  db.close();
}

/**
 * Create test table for operations
 */
async function createTestTable() {
  await dbh.run(`
    CREATE TABLE test_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      age INTEGER
    )
  `);
}

/**
 * Simple test runner
 */
const tests = [];
let passed = 0;
let failed = 0;

function test(name, fn) {
  tests.push({ name, fn });
}

async function runTests() {
  console.log('\n🧪 Running DB Helpers Tests...\n');

  for (const { name, fn } of tests) {
    try {
      setupDatabase();
      await createTestTable();
      await fn();
      console.log(`  ✅ ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ ${name}`);
      console.log(`     Error: ${err.message}`);
      failed++;
    } finally {
      closeDatabase();
    }
  }

  console.log(`\n📊 Results: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

// ============================================
// TEST: dbGet
// ============================================
test('dbGet - retrieves single row', async () => {
  await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['John', 'john@test.com', 25]);

  const row = await dbh.get('SELECT * FROM test_users WHERE email = ?', ['john@test.com']);

  if (!row || row.name !== 'John') {throw new Error('Expected row with name John');}
  if (row.age !== 25) {throw new Error('Expected age 25');}
});

test('dbGet - returns undefined for non-existent row', async () => {
  const row = await dbh.get('SELECT * FROM test_users WHERE email = ?', ['nonexistent@test.com']);

  if (row !== undefined) {throw new Error('Expected undefined for non-existent row');}
});

test('dbGet - rejects on SQL error', async () => {
  let errorThrown = false;
  try {
    await dbh.get('SELECT * FROM nonexistent_table');
  } catch (err) {
    errorThrown = true;
  }

  if (!errorThrown) {throw new Error('Expected error for invalid table');}
});

// ============================================
// TEST: dbAll
// ============================================
test('dbAll - retrieves multiple rows', async () => {
  await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Alice', 'alice@test.com', 30]);
  await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Bob', 'bob@test.com', 35]);

  const rows = await dbh.all('SELECT * FROM test_users ORDER BY name');

  if (rows.length !== 2) {throw new Error(`Expected 2 rows, got ${rows.length}`);}
  if (rows[0].name !== 'Alice') {throw new Error('Expected first row to be Alice');}
  if (rows[1].name !== 'Bob') {throw new Error('Expected second row to be Bob');}
});

test('dbAll - returns empty array for no matches', async () => {
  const rows = await dbh.all('SELECT * FROM test_users WHERE age > 100');

  if (!Array.isArray(rows)) {throw new Error('Expected array');}
  if (rows.length !== 0) {throw new Error('Expected empty array');}
});

// ============================================
// TEST: dbRun
// ============================================
test('dbRun - inserts row and returns lastID', async () => {
  const result = await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Charlie', 'charlie@test.com', 40]);

  if (!result.lastID) {throw new Error('Expected lastID to be set');}
  if (result.changes !== 1) {throw new Error('Expected 1 change');}
});

test('dbRun - updates rows and returns changes count', async () => {
  await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Dave', 'dave@test.com', 45]);

  const result = await dbh.run('UPDATE test_users SET age = ? WHERE email = ?', [50, 'dave@test.com']);

  if (result.changes !== 1) {throw new Error('Expected 1 change');}
});

test('dbRun - deletes rows and returns changes count', async () => {
  await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Eve', 'eve@test.com', 50]);

  const result = await dbh.run('DELETE FROM test_users WHERE email = ?', ['eve@test.com']);

  if (result.changes !== 1) {throw new Error('Expected 1 change');}
});

test('dbRun - rejects on constraint violation', async () => {
  await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Frank', 'frank@test.com', 55]);

  let errorThrown = false;
  try {
    // Try to insert duplicate email (UNIQUE constraint)
    await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Frank2', 'frank@test.com', 56]);
  } catch (err) {
    errorThrown = true;
  }

  if (!errorThrown) {throw new Error('Expected error for duplicate email');}
});

// ============================================
// TEST: dbTransaction
// ============================================
test('dbTransaction - commits on success', async () => {
  await dbh.transaction(async () => {
    await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Grace', 'grace@test.com', 60]);
    await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Henry', 'henry@test.com', 65]);
  });

  const rows = await dbh.all('SELECT * FROM test_users WHERE email IN (?, ?)', ['grace@test.com', 'henry@test.com']);

  if (rows.length !== 2) {throw new Error('Expected 2 rows after transaction commit');}
});

test('dbTransaction - rolls back on error', async () => {
  let errorThrown = false;

  try {
    await dbh.transaction(async () => {
      await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Ivy', 'ivy@test.com', 70]);
      // This will fail due to constraint violation
      await dbh.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Ivy2', 'ivy@test.com', 71]);
    });
  } catch (err) {
    errorThrown = true;
  }

  if (!errorThrown) {throw new Error('Expected transaction to fail');}

  // Verify rollback - no rows should be inserted
  const rows = await dbh.all('SELECT * FROM test_users WHERE email = ?', ['ivy@test.com']);

  if (rows.length !== 0) {throw new Error('Expected rollback - no rows should exist');}
});

// ============================================
// TEST: createDbHelpers
// ============================================
test('createDbHelpers - creates bound helpers', async () => {
  const helpers = createDbHelpers(db);

  if (typeof helpers.get !== 'function') {throw new Error('Expected get function');}
  if (typeof helpers.all !== 'function') {throw new Error('Expected all function');}
  if (typeof helpers.run !== 'function') {throw new Error('Expected run function');}
  if (typeof helpers.transaction !== 'function') {throw new Error('Expected transaction function');}
});

test('createDbHelpers - bound helpers work correctly', async () => {
  const helpers = createDbHelpers(db);

  await helpers.run('INSERT INTO test_users (name, email, age) VALUES (?, ?, ?)', ['Jack', 'jack@test.com', 75]);

  const row = await helpers.get('SELECT * FROM test_users WHERE email = ?', ['jack@test.com']);

  if (!row || row.name !== 'Jack') {throw new Error('Expected row with name Jack');}
});

// ============================================
// Run all tests
// ============================================
if (require.main === module) {
  runTests()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(err => {
      console.error('Test runner error:', err);
      process.exit(1);
    });
}

module.exports = { runTests };
