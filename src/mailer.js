/**
 * Mailer module - main entry point
 * Re-exports all email-related services
 */

// Re-export service functions
const {
  sendEmail,
  buildEmailHtml,
  overrideSmtpConfig,
  restoreSmtpConfig,
  parseSenderEmail,
  sendEmailWithSender,
  EMAIL_TRACKER_IMAGE
} = require('./mailer/service');

// Re-export campaign functions
const {
  processScheduledCampaigns,
  processCampaign,
  sendCampaignEmail
} = require('./mailer/campaigns');

// Re-export notification functions
const {
  sendCourseAssignmentEmail,
  sendMassCourseAssignmentEmail,
  getTrainingSender,
  buildCourseAssignmentEmail,
  buildMassAssignmentEmail
} = require('./mailer/notifications');

module.exports = {
  // Service
  sendEmail,
  buildEmailHtml,
  overrideSmtpConfig,
  restoreSmtpConfig,
  parseSenderEmail,
  sendEmailWithSender,
  EMAIL_TRACKER_IMAGE,

  // Campaigns
  processScheduledCampaigns,
  processCampaign,
  sendCampaignEmail,

  // Notifications
  sendCourseAssignmentEmail,
  sendMassCourseAssignmentEmail,
  getTrainingSender,
  buildCourseAssignmentEmail,
  buildMassAssignmentEmail
};
