/**
 * Email sending service
 * Handles all email delivery operations
 */

const config = require('../config');
const { sendEmailWithSwaks } = require('../utils/emailSender');

// Base64 encoded 1x1 pixel transparent PNG image for email open tracking
const EMAIL_TRACKER_IMAGE = '<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" width="1" height="1" alt="" style="display:none !important;" />';

/**
 * Send email with queue simulation
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} html - Email HTML body
 * @param {string} [recipientDisplayName] - Display name for recipient
 * @param {string} [recipientAddress] - Actual recipient address
 */
async function sendEmail(to, subject, html, recipientDisplayName, recipientAddress) {
  try {
    console.log(`[Queue] Sending email to ${to}...`);
    await sendEmailWithSwaks(to, subject, html, recipientDisplayName, recipientAddress);
    console.log(`[Queue] Email sent to ${to}`);
  } catch (err) {
    console.error(`Send error: ${err.message}`);
  }
}

/**
 * Build email HTML with tracking and sender info
 * @param {string} baseContent - Base email content
 * @param {string} senderName - Sender display name
 * @returns {string} - Complete HTML with tracking
 */
function buildEmailHtml(baseContent, senderName) {
  let html = baseContent;
  html += `<p>С уважением,<br>${senderName}</p>`;
  html += EMAIL_TRACKER_IMAGE;
  return html;
}

/**
 * Temporarily override SMTP config for custom sender
 * @param {string} newFrom - New from address
 * @param {string} newDisplayName - New display name
 * @returns {object} - Previous config values for restoration
 */
function overrideSmtpConfig(newFrom, newDisplayName) {
  const previous = {
    from: config.smtp.from,
    displayName: config.smtp.displayName
  };
  config.smtp.from = newFrom;
  config.smtp.displayName = newDisplayName;
  return previous;
}

/**
 * Restore SMTP config from saved values
 * @param {object} previous - Previous config values
 */
function restoreSmtpConfig(previous) {
  config.smtp.from = previous.from;
  config.smtp.displayName = previous.displayName;
}

/**
 * Parse sender email from template field
 * Handles formats like "Name <email@example.com>" or just "email@example.com"
 * @param {string} senderEmail - Sender email field from template
 * @returns {string} - Extracted email address
 */
function parseSenderEmail(senderEmail) {
  const emailMatch = senderEmail.match(/^(.*?)\s*<(.*)>$/);
  return emailMatch ? emailMatch[2] : senderEmail;
}

/**
 * Send email with custom sender (for training notifications)
 * @param {string} to - Recipient email
 * @param {string} fullName - Recipient full name
 * @param {object} senderInfo - Sender info (full_name, email)
 * @param {string} subject - Email subject
 * @param {string} content - Email content (without signature)
 */
async function sendEmailWithSender(to, fullName, senderInfo, subject, content) {
  const html = buildEmailHtml(content, senderInfo.full_name);

  const previous = overrideSmtpConfig(senderInfo.email, senderInfo.full_name || 'Training Sender');

  try {
    await sendEmail(to, subject, html, fullName, to);
    console.log(`[Mailer] Email sent to ${to} from ${senderInfo.email}`);
  } catch (err) {
    console.error(`[Mailer] Error sending email: ${err.message}`);
    throw err;
  } finally {
    restoreSmtpConfig(previous);
  }
}

module.exports = {
  sendEmail,
  buildEmailHtml,
  overrideSmtpConfig,
  restoreSmtpConfig,
  parseSenderEmail,
  sendEmailWithSender,
  EMAIL_TRACKER_IMAGE
};
