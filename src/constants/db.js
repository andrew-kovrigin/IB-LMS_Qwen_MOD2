/**
 * Database constants and schema definitions
 */

module.exports = {
  DB_PATH: 'data/database.sqlite',

  // Table definitions
  TABLES: {
    USERS: 'users',
    COURSES: 'courses',
    FLOWS: 'flows',
    FLOW_COURSES: 'flow_courses',
    ASSIGNMENTS: 'assignments',
    COURSE_ASSIGNMENTS: 'course_assignments',
    PAGE_PROGRESS: 'page_progress',
    COURSE_ATTEMPTS: 'course_attempts',
    PHISHING_CAMPAIGNS: 'phishing_campaigns',
    PHISHING_LOGS: 'phishing_logs',
    EMAIL_TEMPLATES: 'email_templates',
    PAGE_TEMPLATES: 'page_templates',
    QUIZZES: 'quizzes',
    QUESTIONS: 'questions',
    ANSWERS: 'answers',
  },

  // Default users for seeding
  DEFAULT_USERS: [
    { email: 'admin@test.com', role: 'admin', fullName: 'Admin User' },
    { email: 'manager@test.com', role: 'manager', fullName: 'Manager User' },
    { email: 'student@test.com', role: 'student', fullName: 'Student User' },
  ],

  // Default email templates
  DEFAULT_EMAIL_TEMPLATES: [
    {
      name: 'Corporate Security Update',
      subject: 'Important Security Update',
      body: '<p>Dear {{FULL_NAME}},</p><p>Please update your credentials by following this <a href="{{PHISHING_LINK}}">link</a>.</p>',
    },
    {
      name: 'Lottery Win',
      subject: 'You have won!',
      body: '<p>Congratulations {{FULL_NAME}}! You have won $1,000,000. To claim your prize, <a href="{{PHISHING_LINK}}">log in to your account</a>.</p>',
    },
  ],

  // Default page templates
  DEFAULT_PAGE_TEMPLATES: [
    {
      name: 'Standard Login',
      html: `
<div style="width: 300px; margin: 100px auto; font-family: Arial, sans-serif;">
    <h3 style="color: #0056b3;">Corporate Login</h3>
    <p>Enter your credentials to continue.</p>
    <form action="/phishing/submit" method="POST" style="display: flex; flex-direction: column; gap: 10px;">
        <input type="hidden" name="c" value="{{CAMPAIGN_ID}}">
        <input type="hidden" name="u" value="{{USER_ID}}">
        <input name="username" placeholder="Login" style="padding: 8px;">
        <input type="password" name="password" placeholder="Password" style="padding: 8px;">
        <button type="submit" style="padding: 10px; background: #0056b3; color: white; border: none; cursor: pointer;">Sign In</button>
    </form>
</div>`,
    },
  ],
};
