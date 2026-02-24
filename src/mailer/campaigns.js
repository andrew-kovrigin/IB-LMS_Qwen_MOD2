/**
 * Phishing campaign processing service
 * Handles scheduled campaign execution and email tracking
 */

const config = require('../config');
const { dbGet, dbAll, dbRun } = require('../db/helpers');
const { sendEmail, EMAIL_TRACKER_IMAGE, parseSenderEmail } = require('./service');

/**
 * Process all scheduled phishing campaigns
 * @param {Database} db - SQLite3 database instance
 */
async function processScheduledCampaigns(db) {
  const now = new Date().toISOString();

  let campaigns;
  try {
    campaigns = await dbAll(db, "SELECT * FROM phishing_campaigns WHERE status = 'scheduled' AND scheduled_at <= ?", [now]);
  } catch (err) {
    console.error('[Mailer] DB Error fetching campaigns:', err.message);
    return;
  }

  if (!campaigns || campaigns.length === 0) {
    return;
  }

  for (const campaign of campaigns) {
    console.log(`[Mailer] Starting campaign: ${campaign.name} (ID: ${campaign.id})`);

    try {
      await processCampaign(db, campaign);
    } catch (err) {
      console.error(`[Mailer] Failed to process campaign ${campaign.id}:`, err.message);
      await dbRun(db, "UPDATE phishing_campaigns SET status = 'failed' WHERE id = ?", [campaign.id]);
    }
  }
}

/**
 * Process a single campaign
 * @param {Database} db - SQLite3 database instance
 * @param {object} campaign - Campaign object
 */
async function processCampaign(db, campaign) {
  // Get email template
  const emailTemplate = await dbGet(db, 'SELECT * FROM email_templates WHERE id = ?', [campaign.email_template_id]);
  if (!emailTemplate) {
    console.error(`[Mailer] Email template for campaign ${campaign.id} not found.`);
    return;
  }

  // Get users from the flow
  const users = await dbAll(db, 'SELECT u.id, u.email, u.full_name FROM assignments a JOIN users u ON u.id = a.user_id WHERE a.flow_id = ?', [campaign.flow_id]);
  if (!users || users.length === 0) {
    console.error(`[Mailer] No users found in flow ${campaign.flow_id} for campaign ${campaign.id}.`);
    await dbRun(db, "UPDATE phishing_campaigns SET status = 'sent' WHERE id = ?", [campaign.id]);
    return;
  }

  console.log(`[Mailer] Found ${users.length} targets for campaign ${campaign.id}`);

  for (const user of users) {
    await sendCampaignEmail(db, campaign, emailTemplate, user);
  }

  console.log(`[Mailer] Campaign ${campaign.id} completed.`);
  await dbRun(db, "UPDATE phishing_campaigns SET status = 'sent' WHERE id = ?", [campaign.id]);
}

/**
 * Send campaign email to a single user
 * @param {Database} db - SQLite3 database instance
 * @param {object} campaign - Campaign object
 * @param {object} emailTemplate - Email template object
 * @param {object} user - User object
 */
async function sendCampaignEmail(db, campaign, emailTemplate, user) {
  // Generate unique tracking link
  const trackLink = `${config.baseUrl}/phishing/track?c=${campaign.id}&u=${user.id}`;

  // Insert link into email body
  let emailBody = emailTemplate.body_html
    .replace(/{{PHISHING_LINK}}/g, trackLink)
    .replace(/{{FULL_NAME}}/g, user.full_name);

  // Add email open tracker
  emailBody += EMAIL_TRACKER_IMAGE;

  // Send with custom domain/sender if specified
  if (emailTemplate.sender_domain && emailTemplate.sender_email) {
    await sendWithCustomSender(db, campaign, emailTemplate, user, emailBody);
  } else {
    await sendWithDefaultSender(db, campaign, emailTemplate, user, emailBody);
  }

  // Log the send event
  await dbRun(db, 'INSERT INTO phishing_logs (campaign_id, user_id, email) VALUES (?, ?, ?)', [campaign.id, user.id, user.email]);
}

/**
 * Send email with custom sender from template
 * @param {Database} db - SQLite3 database instance
 * @param {object} campaign - Campaign object
 * @param {object} emailTemplate - Email template object
 * @param {object} user - User object
 * @param {string} emailBody - Email body HTML
 */
async function sendWithCustomSender(db, campaign, emailTemplate, user, emailBody) {
  const originalSmtpFrom = config.smtp.from;
  const originalDisplayName = config.smtp.displayName;

  const actualEmailAddress = parseSenderEmail(emailTemplate.sender_email);
  config.smtp.from = actualEmailAddress;
  config.smtp.displayName = emailTemplate.sender_name || user.full_name || 'Phishing Target';

  console.log(`[Mailer] Using custom domain: ${emailTemplate.sender_domain} and sender: ${emailTemplate.sender_email} for campaign ${campaign.id}`);

  try {
    await sendEmail(user.email, emailTemplate.subject, emailBody, user.full_name, user.email);
  } finally {
    config.smtp.from = originalSmtpFrom;
    config.smtp.displayName = originalDisplayName;
  }
}

/**
 * Send email with default sender
 * @param {Database} db - SQLite3 database instance
 * @param {object} campaign - Campaign object
 * @param {object} emailTemplate - Email template object
 * @param {object} user - User object
 * @param {string} emailBody - Email body HTML
 */
async function sendWithDefaultSender(db, campaign, emailTemplate, user, emailBody) {
  const originalDisplayName = config.smtp.displayName;
  config.smtp.displayName = user.full_name || 'Phishing Target';

  try {
    await sendEmail(user.email, emailTemplate.subject, emailBody, user.full_name, user.email);
  } finally {
    config.smtp.displayName = originalDisplayName;
  }
}

module.exports = {
  processScheduledCampaigns,
  processCampaign,
  sendCampaignEmail
};
