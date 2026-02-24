/**
 * Tests for Stats Module Helpers
 * Tests SQL query building, date filtering, and content parsing utilities
 */

const {
  generateDateFilterClause,
  getCoursePageCount,
  buildStatsQuery
} = require('./helpers');

// ============================================
// Simple test runner
// ============================================
const tests = [];
let passed = 0;
let failed = 0;

function test(name, fn) {
  tests.push({ name, fn });
}

async function runTests() {
  console.log('\n🧪 Running Stats Helpers Tests...\n');

  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  ✅ ${name}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ ${name}`);
      console.log(`     Error: ${err.message}`);
      failed++;
    }
  }

  console.log(`\n📊 Results: ${passed} passed, ${failed} failed\n`);
  return failed === 0;
}

// ============================================
// TEST: generateDateFilterClause
// ============================================
test('generateDateFilterClause - handles both startDate and endDate', () => {
  const result = generateDateFilterClause('2024-01-01', '2024-12-31', 'created_at');

  if (!result.sqlClause.includes('BETWEEN')) {
    throw new Error('Expected BETWEEN clause');
  }

  if (!result.sqlClause.includes('created_at')) {
    throw new Error('Expected column name in clause');
  }

  if (result.params.length !== 2) {
    throw new Error('Expected 2 parameters');
  }

  if (result.params[0] !== '2024-01-01') {
    throw new Error('Expected start date as first param');
  }

  if (result.params[1] !== '2024-12-31 23:59:59') {
    throw new Error('Expected end date with time as second param');
  }
});

test('generateDateFilterClause - handles only startDate', () => {
  const result = generateDateFilterClause('2024-06-01', null, 'updated_at');

  if (!result.sqlClause.includes('>=')) {
    throw new Error('Expected >= operator');
  }

  if (result.params.length !== 1) {
    throw new Error('Expected 1 parameter');
  }

  if (result.params[0] !== '2024-06-01') {
    throw new Error('Expected start date as parameter');
  }
});

test('generateDateFilterClause - handles only endDate', () => {
  const result = generateDateFilterClause(null, '2024-06-30', 'completed_at');

  if (!result.sqlClause.includes('<=')) {
    throw new Error('Expected <= operator');
  }

  if (result.params.length !== 1) {
    throw new Error('Expected 1 parameter');
  }

  if (result.params[0] !== '2024-06-30 23:59:59') {
    throw new Error('Expected end date with time as parameter');
  }
});

test('generateDateFilterClause - handles no dates', () => {
  const result = generateDateFilterClause(null, null, 'any_column');

  if (result.sqlClause !== '') {
    throw new Error('Expected empty SQL clause for no dates');
  }

  if (result.params.length !== 0) {
    throw new Error('Expected empty params array');
  }
});

test('generateDateFilterClause - uses custom prefix', () => {
  const result = generateDateFilterClause('2024-01-01', '2024-12-31', 'date', 'AND');

  if (!result.sqlClause.startsWith('AND')) {
    throw new Error('Expected AND prefix');
  }
});

test('generateDateFilterClause - uses WHERE prefix by default', () => {
  const result = generateDateFilterClause('2024-01-01', '2024-12-31', 'date');

  if (!result.sqlClause.startsWith('WHERE')) {
    throw new Error('Expected WHERE prefix by default');
  }
});

// ============================================
// TEST: getCoursePageCount
// ============================================
test('getCoursePageCount - parses array JSON content', () => {
  const content = JSON.stringify([
    { type: 'text', content: 'Page 1' },
    { type: 'quiz', content: 'Quiz 1' },
    { type: 'text', content: 'Page 2' }
  ]);

  const result = getCoursePageCount(content);

  if (result !== 3) {
    throw new Error(`Expected 3 pages, got ${result}`);
  }
});

test('getCoursePageCount - parses object with pages array', () => {
  const content = JSON.stringify({
    title: 'Course Title',
    pages: [
      { id: 1, type: 'text' },
      { id: 2, type: 'quiz' }
    ]
  });

  const result = getCoursePageCount(content);

  if (result !== 2) {
    throw new Error(`Expected 2 pages, got ${result}`);
  }
});

test('getCoursePageCount - returns 0 for empty object', () => {
  const content = JSON.stringify({});

  const result = getCoursePageCount(content);

  if (result !== 0) {
    throw new Error(`Expected 0 for empty object, got ${result}`);
  }
});

test('getCoursePageCount - returns 0 for invalid JSON', () => {
  const content = 'not valid json';

  const result = getCoursePageCount(content);

  if (result !== 0) {
    throw new Error(`Expected 0 for invalid JSON, got ${result}`);
  }
});

test('getCoursePageCount - returns 0 for null/undefined', () => {
  if (getCoursePageCount(null) !== 0) {
    throw new Error('Expected 0 for null');
  }

  if (getCoursePageCount(undefined) !== 0) {
    throw new Error('Expected 0 for undefined');
  }

  if (getCoursePageCount('') !== 0) {
    throw new Error('Expected 0 for empty string');
  }
});

test('getCoursePageCount - handles pages property that is not array', () => {
  const content = JSON.stringify({ pages: 'not an array' });

  const result = getCoursePageCount(content);

  if (result !== 0) {
    throw new Error(`Expected 0 for non-array pages, got ${result}`);
  }
});

// ============================================
// TEST: buildStatsQuery
// ============================================
test('buildStatsQuery - builds simple SELECT * query', () => {
  const result = buildStatsQuery({ from: 'users' });

  if (!result.query.includes('SELECT *')) {
    throw new Error('Expected SELECT *');
  }

  if (!result.query.includes('FROM users')) {
    throw new Error('Expected FROM users');
  }

  if (result.params.length !== 0) {
    throw new Error('Expected no params');
  }
});

test('buildStatsQuery - builds SELECT with specific columns', () => {
  const result = buildStatsQuery({
    select: ['id', 'name', 'email'],
    from: 'users'
  });

  if (!result.query.includes('SELECT id, name, email')) {
    throw new Error('Expected specific columns');
  }
});

test('buildStatsQuery - adds JOIN clauses', () => {
  const result = buildStatsQuery({
    select: ['u.id', 'u.name', 'c.title'],
    from: 'users u',
    joins: ['LEFT JOIN courses c ON c.user_id = u.id']
  });

  if (!result.query.includes('LEFT JOIN courses c ON c.user_id = u.id')) {
    throw new Error('Expected JOIN clause');
  }
});

test('buildStatsQuery - adds WHERE clause from date filter', () => {
  const whereClause = generateDateFilterClause('2024-01-01', '2024-12-31', 'created_at');

  const result = buildStatsQuery({
    select: ['*'],
    from: 'users',
    where: whereClause
  });

  if (!result.query.includes('WHERE created_at BETWEEN')) {
    throw new Error('Expected WHERE clause from date filter');
  }

  if (result.params.length !== 2) {
    throw new Error('Expected 2 params from date filter');
  }
});

test('buildStatsQuery - adds GROUP BY clause', () => {
  const result = buildStatsQuery({
    select: ['status', 'COUNT(*) as count'],
    from: 'users',
    groupBy: ['status']
  });

  if (!result.query.includes('GROUP BY status')) {
    throw new Error('Expected GROUP BY clause');
  }
});

test('buildStatsQuery - adds ORDER BY clause', () => {
  const result = buildStatsQuery({
    select: ['*'],
    from: 'users',
    orderBy: ['name ASC', 'id DESC']
  });

  if (!result.query.includes('ORDER BY name ASC, id DESC')) {
    throw new Error('Expected ORDER BY clause');
  }
});

test('buildStatsQuery - adds LIMIT clause', () => {
  const result = buildStatsQuery({
    select: ['*'],
    from: 'users',
    limit: 10
  });

  if (!result.query.includes('LIMIT 10')) {
    throw new Error('Expected LIMIT clause');
  }
});

test('buildStatsQuery - omits LIMIT when 0', () => {
  const result = buildStatsQuery({
    select: ['*'],
    from: 'users',
    limit: 0
  });

  if (result.query.includes('LIMIT')) {
    throw new Error('Expected no LIMIT clause when limit is 0');
  }
});

test('buildStatsQuery - builds complex query with all options', () => {
  const whereClause = generateDateFilterClause('2024-01-01', '2024-06-30', 'u.created_at');

  const result = buildStatsQuery({
    select: ['u.id', 'u.name', 'COUNT(c.id) as course_count'],
    from: 'users u',
    joins: ['LEFT JOIN courses c ON c.user_id = u.id'],
    where: whereClause,
    groupBy: ['u.id', 'u.name'],
    orderBy: ['course_count DESC'],
    limit: 100
  });

  const expectedParts = [
    'SELECT u.id, u.name, COUNT(c.id) as course_count',
    'FROM users u',
    'LEFT JOIN courses c ON c.user_id = u.id',
    'WHERE u.created_at BETWEEN',
    'GROUP BY u.id, u.name',
    'ORDER BY course_count DESC',
    'LIMIT 100'
  ];

  for (const part of expectedParts) {
    if (!result.query.includes(part)) {
      throw new Error(`Expected query to include: ${part}`);
    }
  }

  if (result.params.length !== 2) {
    throw new Error('Expected 2 params from date filter');
  }
});

test('buildStatsQuery - handles multiple JOINs', () => {
  const result = buildStatsQuery({
    select: ['*'],
    from: 'orders',
    joins: [
      'JOIN users ON users.id = orders.user_id',
      'LEFT JOIN products ON products.id = orders.product_id'
    ]
  });

  if (!result.query.includes('JOIN users ON users.id = orders.user_id')) {
    throw new Error('Expected first JOIN');
  }

  if (!result.query.includes('LEFT JOIN products ON products.id = orders.product_id')) {
    throw new Error('Expected second JOIN');
  }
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
