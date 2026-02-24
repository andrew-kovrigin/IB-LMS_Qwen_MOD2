/**
 * Tests for Mailer Service
 * Tests email building, config management, and sender utilities
 */

const mailerService = require('./service');
const {
  sendEmail,
  buildEmailHtml,
  overrideSmtpConfig,
  restoreSmtpConfig,
  parseSenderEmail,
  EMAIL_TRACKER_IMAGE
} = mailerService;

// Mock config for testing
const mockConfig = {
  smtp: {
    from: 'default@test.com',
    displayName: 'Default Sender'
  }
};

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
  console.log('\n🧪 Running Mailer Service Tests...\n');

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
// TEST: buildEmailHtml
// ============================================
test('buildEmailHtml - adds signature and tracking pixel', () => {
  const baseContent = '<p>Hello World</p>';
  const senderName = 'John Doe';

  const result = buildEmailHtml(baseContent, senderName);

  if (!result.includes('<p>Hello World</p>')) {
    throw new Error('Expected base content to be preserved');
  }

  if (!result.includes('С уважением,')) {
    throw new Error('Expected signature to be added');
  }

  if (!result.includes('John Doe')) {
    throw new Error('Expected sender name in signature');
  }

  if (!result.includes(EMAIL_TRACKER_IMAGE)) {
    throw new Error('Expected tracking pixel to be added');
  }
});

test('buildEmailHtml - handles empty base content', () => {
  const result = buildEmailHtml('', 'Sender');

  if (!result.includes('С уважением,')) {
    throw new Error('Expected signature even with empty content');
  }

  if (!result.includes('Sender')) {
    throw new Error('Expected sender name');
  }
});

test('buildEmailHtml - handles special characters in sender name', () => {
  const result = buildEmailHtml('<p>Test</p>', 'John & Jane <test@example.com>');

  if (!result.includes('John & Jane <test@example.com>')) {
    throw new Error('Expected special characters to be preserved');
  }
});

// ============================================
// TEST: parseSenderEmail
// ============================================
test('parseSenderEmail - extracts email from "Name <email>" format', () => {
  const input = 'John Doe <john@example.com>';
  const result = parseSenderEmail(input);

  if (result !== 'john@example.com') {
    throw new Error(`Expected 'john@example.com', got '${result}'`);
  }
});

test('parseSenderEmail - returns plain email as-is', () => {
  const input = 'plain@example.com';
  const result = parseSenderEmail(input);

  if (result !== 'plain@example.com') {
    throw new Error(`Expected 'plain@example.com', got '${result}'`);
  }
});

test('parseSenderEmail - handles multiple spaces', () => {
  const input = 'John    Doe    <john@example.com>';
  const result = parseSenderEmail(input);

  if (result !== 'john@example.com') {
    throw new Error(`Expected 'john@example.com', got '${result}'`);
  }
});

test('parseSenderEmail - handles no space before bracket', () => {
  const input = 'John Doe<john@example.com>';
  const result = parseSenderEmail(input);

  if (result !== 'john@example.com') {
    throw new Error(`Expected 'john@example.com', got '${result}'`);
  }
});

test('parseSenderEmail - handles email without angle brackets', () => {
  const input = 'test@domain.org';
  const result = parseSenderEmail(input);

  if (result !== 'test@domain.org') {
    throw new Error(`Expected 'test@domain.org', got '${result}'`);
  }
});

// ============================================
// TEST: overrideSmtpConfig and restoreSmtpConfig
// ============================================
test('overrideSmtpConfig - saves previous config and sets new values', () => {
  // Mock the config module
  const config = require('../config');

  // Save original values
  const originalFrom = config.smtp.from;
  const originalDisplayName = config.smtp.displayName;

  // Override
  const previous = overrideSmtpConfig('new@test.com', 'New Sender');

  if (previous.from !== originalFrom) {
    throw new Error('Expected previous.from to match original');
  }

  if (previous.displayName !== originalDisplayName) {
    throw new Error('Expected previous.displayName to match original');
  }

  if (config.smtp.from !== 'new@test.com') {
    throw new Error('Expected config.smtp.from to be updated');
  }

  if (config.smtp.displayName !== 'New Sender') {
    throw new Error('Expected config.smtp.displayName to be updated');
  }

  // Restore
  restoreSmtpConfig(previous);

  if (config.smtp.from !== originalFrom) {
    throw new Error('Expected config.smtp.from to be restored');
  }

  if (config.smtp.displayName !== originalDisplayName) {
    throw new Error('Expected config.smtp.displayName to be restored');
  }
});

test('overrideSmtpConfig - handles empty display name', () => {
  const config = require('../config');
  const originalFrom = config.smtp.from;
  const originalDisplayName = config.smtp.displayName;

  const previous = overrideSmtpConfig('test@test.com', '');

  if (config.smtp.displayName !== '') {
    throw new Error('Expected empty display name');
  }

  restoreSmtpConfig(previous);

  if (config.smtp.from !== originalFrom) {
    throw new Error('Expected from to be restored');
  }

  if (config.smtp.displayName !== originalDisplayName) {
    throw new Error('Expected displayName to be restored');
  }
});

// ============================================
// TEST: EMAIL_TRACKER_IMAGE constant
// ============================================
test('EMAIL_TRACKER_IMAGE - is valid base64 PNG', () => {
  // Check that it's a valid img tag with base64 data
  const imgRegex = /^<img\s+src="data:image\/png;base64,[A-Za-z0-9+/=]+".*?>/;

  if (!imgRegex.test(EMAIL_TRACKER_IMAGE)) {
    throw new Error('Expected valid base64 PNG image tag');
  }
});

test('EMAIL_TRACKER_IMAGE - has tracking attributes', () => {
  if (!EMAIL_TRACKER_IMAGE.includes('width="1"')) {
    throw new Error('Expected width="1" attribute');
  }

  if (!EMAIL_TRACKER_IMAGE.includes('height="1"')) {
    throw new Error('Expected height="1" attribute');
  }

  if (!EMAIL_TRACKER_IMAGE.includes('display:none')) {
    throw new Error('Expected display:none style for invisibility');
  }
});

// ============================================
// TEST: sendEmail (integration test - basic structure)
// ============================================
test('sendEmail - function exists and is async', () => {
  if (typeof sendEmail !== 'function') {
    throw new Error('Expected sendEmail to be a function');
  }

  const result = sendEmail('test@test.com', 'Subject', 'Body');

  if (!(result instanceof Promise)) {
    throw new Error('Expected sendEmail to return a Promise');
  }

  // Wait for promise to settle (it may fail due to missing SMTP config)
  return result.catch(() => {
    // Expected to fail in test environment without SMTP
  });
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
