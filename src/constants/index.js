/**
 * Application constants
 * Centralized configuration values and magic numbers
 */

module.exports = {
  // Quiz settings
  QUIZ: {
    PASSING_SCORE: 70,
    DEFAULT_MAX_ATTEMPTS: 3,
    MIN_ATTEMPTS: 1,
    MAX_ATTEMPTS: 10,
  },

  // User roles
  ROLES: {
    ADMIN: 'admin',
    MANAGER: 'manager',
    STUDENT: 'student',
  },

  // Assignment statuses
  ASSIGNMENT_STATUS: {
    NOT_STARTED: 'not_started',
    IN_PROGRESS: 'in_progress',
    COMPLETED: 'completed',
    FAILED: 'failed',
    PASSED: 'passed',
  },

  // File upload limits
  UPLOAD: {
    MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
    ALLOWED_MIME_TYPES: ['text/csv', 'application/json'],
  },

  // Pagination
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 20,
    MAX_LIMIT: 100,
  },

  // Security
  BCRYPT_ROUNDS: 10,
  TOKEN_LENGTH: 32,
  RANDOM_PASSWORD_LENGTH: 8,

  // Session settings
  SESSION: {
    MAX_AGE: 24 * 60 * 60 * 1000, // 24 hours
  },

  // Cron schedules
  CRON: {
    CAMPAIGN_CHECK: '*/5 * * * *', // Every 5 minutes
  },

  // HTTP status codes
  HTTP_STATUS: {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    INTERNAL_ERROR: 500,
    TOO_MANY_REQUESTS: 429,
  },

  // Content types
  CONTENT_TYPE: {
    JSON: 'application/json',
    HTML: 'text/html',
    CSV: 'text/csv',
  },

  // Database table names
  DB_TABLES: {
    USERS: 'users',
    COURSES: 'courses',
    ASSIGNMENTS: 'assignments',
    QUIZZES: 'quizzes',
    QUESTIONS: 'questions',
    ANSWERS: 'answers',
    COURSE_ATTEMPTS: 'course_attempts',
    COURSE_ASSIGNMENTS: 'course_assignments',
    PAGE_PROGRESS: 'page_progress',
    FLOWS: 'flows',
    FLOW_COURSES: 'flow_courses',
  },

  // Error messages
  ERROR_MESSAGES: {
    UNAUTHORIZED: 'Требуется аутентификация',
    FORBIDDEN: 'Доступ запрещен',
    NOT_FOUND: 'Не найдено',
    INVALID_CREDENTIALS: 'Неверные учетные данные',
    USER_EXISTS: 'Пользователь с таким email уже существует',
    COURSE_NOT_FOUND: 'Курс не найден',
    TEMPLATE_NOT_FOUND: 'Шаблон не найден',
    FILE_NOT_UPLOADED: 'Файл не был загружен',
    MAX_ATTEMPTS_REACHED: 'Достигнуто максимальное количество попыток',
  },

  // Success messages
  SUCCESS_MESSAGES: {
    USER_CREATED: 'Пользователь успешно создан',
    USER_UPDATED: 'Пользователь успешно обновлен',
    USER_DELETED: 'Пользователь успешно удален',
    COURSE_CREATED: 'Курс успешно создан',
    COURSE_UPDATED: 'Курс успешно обновлен',
    COURSE_DELETED: 'Курс успешно удален',
  },
};
