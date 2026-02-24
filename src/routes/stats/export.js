/**
 * Export module
 * Handles data export to Excel and CSV formats
 */

const ExcelJS = require('exceljs');

/**
 * Populate dashboard sheet with summary statistics
 * @param {Object} sheet - Excel worksheet
 * @param {Object} data - Dashboard statistics data
 */
function populateDashboardSheet(sheet, data) {
  sheet.columns = [
    { header: 'Категория', key: 'category', width: 20 },
    { header: 'Показатель', key: 'metric', width: 30 },
    { header: 'Значение', key: 'value', width: 15 }
  ];

  sheet.addRow({ category: 'Пользователи', metric: 'Всего', value: data.users.total });
  sheet.addRow({ category: 'Пользователи', metric: 'Админов', value: data.users.admins });
  sheet.addRow({ category: 'Пользователи', metric: 'Менеджеров', value: data.users.managers });
  sheet.addRow({ category: 'Пользователи', metric: 'Студентов', value: data.users.students });

  sheet.addRow({ category: 'Курсы', metric: 'Всего', value: data.courses.total });
  sheet.addRow({ category: 'Курсы', metric: 'Активных', value: data.courses.active });
  sheet.addRow({ category: 'Курсы', metric: 'Неактивных', value: data.courses.inactive });

  sheet.addRow({ category: 'Назначения', metric: 'Всего', value: data.assignments.total });
  sheet.addRow({ category: 'Назначения', metric: 'Завершено', value: data.assignments.completed });
  sheet.addRow({ category: 'Назначения', metric: 'Процент завершения', value: data.assignments.completionRate });

  sheet.addRow({ category: 'Фишинг', metric: 'Всего кампаний', value: data.phishing.totalCampaigns });
  sheet.addRow({ category: 'Фишинг', metric: 'Отправлено', value: data.phishing.sent });
  sheet.addRow({ category: 'Фишинг', metric: 'Процент открытия', value: data.phishing.openRate });
  sheet.addRow({ category: 'Фишинг', metric: 'Процент кликов', value: data.phishing.clickRate });
}

/**
 * Populate user statistics sheet
 * @param {Object} sheet - Excel worksheet
 * @param {Object} data - User statistics data
 */
function populateUserSheet(sheet, data) {
  sheet.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Имя', key: 'full_name', width: 30 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Роль', key: 'role', width: 15 },
    { header: 'Пройдено страниц', key: 'pages_completed', width: 20 },
    { header: 'Средняя оценка', key: 'average_score', width: 20 }
  ];
  sheet.addRows(data.userActivity);
}

/**
 * Populate course statistics sheet
 * @param {Object} sheet - Excel worksheet
 * @param {Object} data - Course statistics data
 */
function populateCourseSheet(sheet, data) {
  sheet.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Название', key: 'title', width: 40 },
    { header: 'Назначено', key: 'assignment_count', width: 15 },
    { header: 'Завершено', key: 'completed_count', width: 15 },
    { header: 'Процент завершения', key: 'completion_rate', width: 20 }
  ];
  sheet.addRows(data.coursePopularity);
}

/**
 * Populate phishing statistics sheet
 * @param {Object} sheet - Excel worksheet
 * @param {Object} data - Phishing statistics data
 */
function populatePhishingSheet(sheet, data) {
  sheet.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Название', key: 'name', width: 40 },
    { header: 'Статус', key: 'status', width: 15 },
    { header: 'Отправлено', key: 'sent_count', width: 15 },
    { header: 'Кликов', key: 'clicked_count', width: 15 },
    { header: 'Процент кликов', key: 'click_rate', width: 20 },
    { header: 'Отправок данных', key: 'submitted_count', width: 20 },
    { header: 'Процент отправок', key: 'submission_rate', width: 20 },
    { header: 'Введенные логины', key: 'usernames_submitted', width: 30 },
    { header: 'Введенные пароли', key: 'passwords_submitted', width: 30 }
  ];
  sheet.addRows(data.campaignPerformance);
}

/**
 * Populate flow statistics sheet
 * @param {Object} sheet - Excel worksheet
 * @param {Array} data - Flow statistics data
 */
function populateFlowSheet(sheet, data) {
  sheet.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Название', key: 'name', width: 40 },
    { header: 'Назначено сотрудников', key: 'assigned_employees', width: 25 },
    { header: 'Сотрудников завершили курс', key: 'employees_completed_a_course', width: 30 },
    { header: 'Курсов в потоке', key: 'courses_in_flow', width: 20 },
    { header: 'Курсов пройдено в потоке', key: 'courses_completed_in_flow', width: 25 }
  ];
  sheet.addRows(data);
}

/**
 * Populate detailed user statistics sheet
 * @param {Object} sheet - Excel worksheet
 * @param {Array} data - Detailed user statistics data
 */
function populateAllUsersDetailedSheet(sheet, data) {
  sheet.columns = [
    { header: 'Имя', key: 'user_name', width: 30 },
    { header: 'Email', key: 'user_email', width: 30 },
    { header: 'Поток', key: 'flow_name', width: 30 },
    { header: 'Курс', key: 'course_title', width: 40 },
    { header: 'Статус потока', key: 'assignment_status', width: 15 },
    { header: 'Статус курса', key: 'course_status', width: 15 },
    { header: 'Оценка за курс', key: 'score', width: 15 },
    { header: 'Прогресс', key: 'progress', width: 20 },
    { header: 'Попытки использовано', key: 'attempts_used', width: 15 },
    { header: 'Макс. попыток', key: 'max_attempts', width: 15 },
    { header: 'Заблокирован', key: 'is_blocked', width: 15 }
  ];
  sheet.addRows(data);
}

/**
 * Export statistics to Excel file
 * @param {Object} dbAsync - Async database client
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Object>} Workbook and filename
 */
async function exportToExcel(dbAsync, startDate, endDate) {
  // Dynamic import to avoid circular dependency
  const { getDetailedStats } = require('./academic');
  const { getUserStats } = require('./academic');
  const { getCourseStats } = require('./academic');
  const { getPhishingStats } = require('./compliance');
  const { getEnhancedFlowStats } = require('./activity');
  const { getAllUsersDetailedStats } = require('./academic');

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'LMS Stats Exporter';
  workbook.created = new Date();

  // 1. Dashboard Stats
  const dashboardStats = await getDetailedStats(dbAsync, startDate, endDate);
  populateDashboardSheet(workbook.addWorksheet('Общая'), dashboardStats);

  // 2. User Stats
  const userStats = await getUserStats(dbAsync, startDate, endDate);
  populateUserSheet(workbook.addWorksheet('Пользователи'), userStats);

  // 3. Course Stats
  const courseStats = await getCourseStats(dbAsync, startDate, endDate);
  populateCourseSheet(workbook.addWorksheet('Курсы'), courseStats);

  // 4. Phishing Stats
  const phishingStats = await getPhishingStats(dbAsync, startDate, endDate);
  populatePhishingSheet(workbook.addWorksheet('Фишинг'), phishingStats);

  // 5. Flow Stats
  const flowStats = await getEnhancedFlowStats(dbAsync, startDate, endDate);
  populateFlowSheet(workbook.addWorksheet('Потоки'), flowStats);

  // 6. Detailed User-Course Stats
  const allUsersDetailedStats = await getAllUsersDetailedStats(dbAsync, startDate, endDate);
  populateAllUsersDetailedSheet(workbook.addWorksheet('Детали по пользователям'), allUsersDetailedStats);

  return {
    workbook,
    filename: 'lms-stats.xlsx'
  };
}

module.exports = {
  populateDashboardSheet,
  populateUserSheet,
  populateCourseSheet,
  populatePhishingSheet,
  populateFlowSheet,
  populateAllUsersDetailedSheet,
  exportToExcel
};
