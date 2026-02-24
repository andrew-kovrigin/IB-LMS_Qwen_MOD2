/**
 * Course assignment notification service
 * Handles sending course assignment emails to users
 */

const config = require('../config');
const { dbGet } = require('../db/helpers');
const { sendEmailWithSender } = require('./service');

/**
 * Get training sender info from database
 * @returns {Promise<object>} - Sender info (full_name, email)
 */
async function getTrainingSender() {
  const db = require('../db').db;

  let senderInfo = await dbGet(db, 'SELECT full_name, email FROM users WHERE is_training_sender = 1 LIMIT 1');
  if (!senderInfo) {
    senderInfo = {
      full_name: 'Команда АО "КНП" Служба системного администрирования',
      email: config.infSec
    };
  }

  return senderInfo;
}

/**
 * Build course assignment email content
 * @param {string} fullName - Recipient full name
 * @param {string} courseTitle - Course title
 * @param {string|null} [guestToken] - Guest auth token (optional)
 * @returns {object} - { subject, content }
 */
function buildCourseAssignmentEmail(fullName, courseTitle, guestToken = null) {
  const subject = 'Назначение курса';
  let content = `<p>Уважаемый(ая) ${fullName},</p>`;

  if (guestToken) {
    const authLink = `${config.baseUrl}/auth/link/${guestToken}`;
    content += `<p>Вам назначен новый курс: <strong>${courseTitle}</strong>.</p>`;
    content += `<p>Используйте персональную ссылку для входа и доступа к курсу: <a href="${authLink}">Перейти к курсу</a></p>`;
    content += '<p>Эта ссылка автоматически авторизует вас и предоставит доступ к назначенным курсам.</p>';
  } else {
    content += `<p>Вам назначен новый курс: <strong>${courseTitle}</strong>.</p>`;
    content += '<p>Пожалуйста, войдите в систему, чтобы начать обучение.</p>';
  }

  return { subject, content };
}

/**
 * Build mass course assignment email content
 * @param {string} fullName - Recipient full name
 * @param {Array} courses - Array of course objects with title, assignment_id, guest_token
 * @returns {object} - { subject, content }
 */
function buildMassAssignmentEmail(fullName, courses) {
  const subject = 'Назначенные курсы';
  let content = `<p>Уважаемый(ая) ${fullName},</p>`;

  if (courses.length > 0 && courses[0].guest_token) {
    content += '<p>Вам назначены следующие курсы:</p>';
    content += '<ul>';

    courses.forEach(course => {
      content += `<li><strong>${course.title}</strong></li>`;
    });

    content += '</ul>';

    const authLink = `${config.baseUrl}/auth/link/${courses[0].guest_token}`;
    content += '<p><strong>Доступ к вашим курсам:</strong> Используйте персональную ссылку для входа, чтобы получить доступ ко всем назначенным курсам с полной функциональностью и отслеживанием прогресса:</p>';
    content += `<p><a href="${authLink}">Нажмите здесь, чтобы перейти к курсам</a></p>`;
    content += '<p>Эта ссылка автоматически авторизует вас и предоставит доступ ко всем назначенным курсам.</p>';
  } else {
    content += '<p>Вам назначены курсы в системе. Пожалуйста, войдите в систему для доступа к ним.</p>';
  }

  return { subject, content };
}

/**
 * Send course assignment notification email
 * @param {string} to - Recipient email
 * @param {string} fullName - Recipient full name
 * @param {string} courseTitle - Course title
 * @param {string|null} [guestToken] - Guest auth token (optional)
 */
async function sendCourseAssignmentEmail(to, fullName, courseTitle, guestToken = null) {
  const senderInfo = await getTrainingSender();
  const { subject, content } = buildCourseAssignmentEmail(fullName, courseTitle, guestToken);

  try {
    await sendEmailWithSender(to, fullName, senderInfo, subject, content);
  } catch (err) {
    console.error(`[Mailer] Error sending course assignment notification: ${err.message}`);
  }
}

/**
 * Send mass course assignment notification email
 * @param {string} to - Recipient email
 * @param {string} fullName - Recipient full name
 * @param {Array} courses - Array of course objects with title, assignment_id, guest_token
 */
async function sendMassCourseAssignmentEmail(to, fullName, courses) {
  const senderInfo = await getTrainingSender();
  const { subject, content } = buildMassAssignmentEmail(fullName, courses);

  try {
    await sendEmailWithSender(to, fullName, senderInfo, subject, content);
    console.log(`[Mailer] Массовое уведомление о назначении курсов отправлено на ${to} (${courses.length} курсов) from ${senderInfo.email}`);
  } catch (err) {
    console.error(`[Mailer] Ошибка при отправке массового уведомления о назначении курсов: ${err.message}`);
  }
}

module.exports = {
  sendCourseAssignmentEmail,
  sendMassCourseAssignmentEmail,
  getTrainingSender,
  buildCourseAssignmentEmail,
  buildMassAssignmentEmail
};
