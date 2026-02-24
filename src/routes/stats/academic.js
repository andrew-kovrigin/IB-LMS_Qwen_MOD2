/**
 * Academic statistics module
 * Handles course and user academic performance statistics
 */

const {
  generateDateFilterClause,
  getCoursePageCount,
  buildStatsQuery
} = require('./helpers');

/**
 * Get detailed system statistics
 * @param {Object} dbAsync - Async database client
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Object>} Comprehensive system statistics
 */
async function getDetailedStats(dbAsync, startDate, endDate) {
  const userFilter = generateDateFilterClause(startDate, endDate, 'created_at');
  const courseFilter = generateDateFilterClause(startDate, endDate, 'created_at');
  const assignmentFilter = generateDateFilterClause(startDate, endDate, 'a.created_at');
  const phishingFilter = generateDateFilterClause(startDate, endDate, 'scheduled_at');
  const flowFilter = generateDateFilterClause(startDate, endDate, 'created_at');

  const [
    userStats,
    courseStats,
    assignmentStats,
    phishingStats,
    flowStats,
    flowDetails,
    latestUsers,
    latestCourses,
    latestCampaigns
  ] = await Promise.all([
    dbAsync.get(buildStatsQuery({
      select: [
        'COUNT(*) as total',
        "SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) as admins",
        "SUM(CASE WHEN role = 'manager' THEN 1 ELSE 0 END) as managers",
        "SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as students"
      ],
      from: 'users',
      where: userFilter
    }).query, userFilter.params),

    dbAsync.get(buildStatsQuery({
      select: [
        'COUNT(*) as total',
        'SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active',
        'SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as inactive'
      ],
      from: 'courses',
      where: courseFilter
    }).query, courseFilter.params),

    dbAsync.get(buildStatsQuery({
      select: [
        'COUNT(DISTINCT a.id) as total',
        "SUM(CASE WHEN ca.status = 'completed' THEN 1 ELSE 0 END) as completed"
      ],
      from: 'assignments a',
      joins: ['LEFT JOIN course_assignments ca ON a.id = ca.assignment_id'],
      where: assignmentFilter
    }).query, assignmentFilter.params),

    dbAsync.get(buildStatsQuery({
      select: [
        'COUNT(*) as total_campaigns',
        "SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent",
        "SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) as scheduled",
        "SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft"
      ],
      from: 'phishing_campaigns',
      where: phishingFilter
    }).query, phishingFilter.params),

    dbAsync.get(buildStatsQuery({
      select: ['COUNT(*) as total'],
      from: 'flows',
      where: flowFilter
    }).query, flowFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'f.id',
        'f.name',
        'f.created_at',
        '(SELECT COUNT(*) FROM assignments a WHERE a.flow_id = f.id) as user_count',
        '(SELECT COUNT(*) FROM flow_courses fc WHERE fc.flow_id = f.id) as course_count'
      ],
      from: 'flows f',
      where: flowFilter,
      orderBy: ['f.created_at DESC'],
      limit: 10
    }).query, flowFilter.params),

    dbAsync.all(buildStatsQuery({
      from: 'users',
      where: userFilter,
      orderBy: ['created_at DESC'],
      limit: 5
    }).query, userFilter.params),

    dbAsync.all(buildStatsQuery({
      from: 'courses',
      where: courseFilter,
      orderBy: ['created_at DESC'],
      limit: 5
    }).query, courseFilter.params),

    dbAsync.all(buildStatsQuery({
      from: 'phishing_campaigns',
      where: phishingFilter,
      orderBy: ['id DESC'],
      limit: 5
    }).query, phishingFilter.params)
  ]);

  const phishingLogsFilter = generateDateFilterClause(startDate, endDate, 'pc.scheduled_at');
  const phishingClickRate = await dbAsync.get(buildStatsQuery({
    select: [
      'COUNT(pl.id) as total_sent',
      'SUM(CASE WHEN pl.clicked_link = 1 THEN 1 ELSE 0 END) as clicked',
      'SUM(CASE WHEN pl.submitted_data = 1 THEN 1 ELSE 0 END) as submitted',
      'SUM(CASE WHEN pl.opened_email = 1 THEN 1 ELSE 0 END) as opened'
    ],
    from: 'phishing_logs pl',
    joins: ['JOIN phishing_campaigns pc ON pl.campaign_id = pc.id'],
    where: phishingLogsFilter
  }).query, phishingLogsFilter.params);

  const inSubqueryDateFilter = generateDateFilterClause(startDate, endDate, 'a.created_at', 'AND');

  const courseProgress = await dbAsync.all(`
    SELECT
      c.id,
      c.title,
      COUNT(a.id) as assigned_count,
      SUM(CASE WHEN ca.status = 'completed' THEN 1 ELSE 0 END) as completed_count
    FROM courses c
    LEFT JOIN (
      SELECT a.id, a.flow_id, a.user_id, fc.course_id
      FROM assignments a
      JOIN flow_courses fc ON a.flow_id = fc.flow_id
      WHERE 1=1 ${inSubqueryDateFilter.sqlClause}
    ) a ON c.id = a.course_id
    LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND c.id = ca.course_id
    GROUP BY c.id, c.title
    ORDER BY COUNT(a.id) DESC
    LIMIT 10
  `, inSubqueryDateFilter.params);

  const completionRate = assignmentStats.total > 0
    ? Math.round((assignmentStats.completed / assignmentStats.total) * 100)
    : 0;

  const phishingRate = phishingClickRate.total_sent > 0
    ? Math.round((phishingClickRate.clicked / phishingClickRate.total_sent) * 100)
    : 0;

  // For pure base64, email open tracking is not available
  const phishingOpenRate = 0;

  return {
    users: userStats,
    courses: courseStats,
    assignments: { ...assignmentStats, completionRate },
    phishing: { ...phishingStats, clickRate: phishingRate, openRate: phishingOpenRate, ...phishingClickRate },
    flows: flowStats,
    flowDetails,
    courseProgress,
    latestUsers,
    latestCourses,
    latestCampaigns
  };
}

/**
 * Get user statistics
 * @param {Object} dbAsync - Async database client
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Object>} User statistics
 */
async function getUserStats(dbAsync, startDate, endDate) {
  const userCreationFilter = generateDateFilterClause(startDate, endDate, 'created_at');
  const assignmentActivityFilter = generateDateFilterClause(startDate, endDate, 'a.created_at', 'AND');
  const pageProgressActivityFilter = generateDateFilterClause(startDate, endDate, 'pp.completed_at', 'AND');

  let activeUsersFilterSql = 'WHERE pp.completed_at >= datetime(\'now\', \'-7 days\')';
  let activeUsersParams = [];

  if (startDate || endDate) {
    const filter = generateDateFilterClause(startDate, endDate, 'pp.completed_at');
    activeUsersFilterSql = filter.sqlClause;
    activeUsersParams = filter.params;
  }

  const [
    userStats,
    roleDistribution,
    registrationTrend,
    activeUsers,
    userActivity,
    userCompletionStats,
    userTestPerformance
  ] = await Promise.all([
    dbAsync.get(buildStatsQuery({
      select: [
        'COUNT(*) as total',
        "SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) as admins",
        "SUM(CASE WHEN role = 'manager' THEN 1 ELSE 0 END) as managers",
        "SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as students"
      ],
      from: 'users',
      where: userCreationFilter
    }).query, userCreationFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'role',
        'COUNT(*) as count',
        `ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM users ${userCreationFilter.sqlClause}), 2) as percentage`
      ],
      from: 'users',
      where: userCreationFilter,
      groupBy: ['role']
    }).query, [...userCreationFilter.params, ...userCreationFilter.params]),

    dbAsync.all(buildStatsQuery({
      select: ['DATE(created_at) as date', 'COUNT(*) as new_users'],
      from: 'users',
      where: userCreationFilter,
      groupBy: ['DATE(created_at)'],
      orderBy: ['date DESC'],
      limit: 30
    }).query, userCreationFilter.params),

    dbAsync.get(buildStatsQuery({
      select: ['COUNT(DISTINCT u.id) as active_count'],
      from: 'users u',
      joins: ['JOIN page_progress pp ON u.id = pp.user_id'],
      where: { sqlClause: activeUsersFilterSql, params: activeUsersParams }
    }).query, activeUsersParams),

    dbAsync.all(`
      SELECT
        u.id, u.full_name, u.email, u.role, u.created_at,
        COUNT(pp.id) as pages_completed,
        COUNT(DISTINCT a.id) as assignments_count,
        SUM(CASE WHEN ca.status = 'completed' THEN 1 ELSE 0 END) as completed_assignments,
        ROUND(CASE WHEN COUNT(DISTINCT a.id) > 0 THEN SUM(CASE WHEN ca.status = 'completed' THEN 1 ELSE 0 END) / 10.0 / COUNT(DISTINCT a.id) ELSE 0 END, 2) as completion_rate,
        AVG(ca.score) as average_score
      FROM users u
      LEFT JOIN assignments a ON u.id = a.user_id ${assignmentActivityFilter.sqlClause}
      LEFT JOIN course_assignments ca ON a.id = ca.assignment_id
      LEFT JOIN page_progress pp ON u.id = pp.user_id ${pageProgressActivityFilter.sqlClause}
      GROUP BY u.id, u.full_name, u.email, u.role, u.created_at
      ORDER BY pages_completed DESC
      LIMIT 20
    `, [...assignmentActivityFilter.params, ...pageProgressActivityFilter.params]),

    dbAsync.all(`
      SELECT
        u.id, u.full_name, u.email,
        COUNT(DISTINCT a.id) as total_assignments,
        SUM(CASE WHEN ca.status = 'completed' THEN 1 ELSE 0 END) as completed_assignments,
        ROUND(CASE WHEN COUNT(DISTINCT a.id) > 0 THEN SUM(CASE WHEN ca.status = 'completed' THEN 1 ELSE 0 END) * 100.0 / COUNT(DISTINCT a.id) ELSE 0 END, 2) as completion_rate
      FROM users u
      LEFT JOIN assignments a ON u.id = a.user_id ${assignmentActivityFilter.sqlClause}
      LEFT JOIN course_assignments ca ON a.id = ca.assignment_id
      GROUP BY u.id, u.full_name, u.email
      ORDER BY completion_rate DESC
      LIMIT 20
    `, assignmentActivityFilter.params),

    dbAsync.all(`
      SELECT
        u.id, u.full_name, u.email,
        COUNT(ca.id) as tests_taken,
        AVG(ca.score) as average_score,
        MAX(ca.score) as best_score,
        (SELECT ca2.score FROM course_assignments ca2
         JOIN assignments a2 ON ca2.assignment_id = a2.id
         WHERE a2.user_id = u.id ${assignmentActivityFilter.sqlClause}
         ORDER BY a2.id DESC LIMIT 1) as last_score
      FROM users u
      LEFT JOIN assignments a ON u.id = a.user_id ${assignmentActivityFilter.sqlClause}
      LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND ca.score IS NOT NULL
      GROUP BY u.id, u.full_name, u.email
      ORDER BY tests_taken DESC, average_score DESC
      LIMIT 20
    `, assignmentActivityFilter.params)
  ]);

  return {
    userStats,
    roleDistribution,
    registrationTrend,
    activeUsers: activeUsers.active_count,
    userActivity,
    userCompletionStats,
    userTestPerformance
  };
}

/**
 * Get single user statistics
 * @param {Object} dbAsync - Async database client
 * @param {number} userId - User ID
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Object|null>} User details with courses
 */
async function getSingleUserStats(dbAsync, userId, startDate, endDate) {
  const user = await dbAsync.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) {
    return null;
  }

  const { sqlClause, params } = generateDateFilterClause(startDate, endDate, 'a.created_at', 'AND');

  const userCoursesQuery = buildStatsQuery({
    select: [
      'a.id as assignment_id',
      'a.flow_id',
      'f.name as flow_name',
      'c.id as course_id',
      'c.title as course_title',
      'c.content',
      'c.max_attempts',
      'ca.status as course_status',
      'ca.score',
      '(SELECT COUNT(DISTINCT pp.page_index) FROM page_progress pp WHERE pp.assignment_id = a.id AND pp.course_id = c.id) as pages_completed',
      '(SELECT COUNT(*) FROM course_attempts cat WHERE cat.assignment_id = a.id AND cat.course_id = c.id) as attempts_used'
    ],
    from: 'assignments a',
    joins: [
      'JOIN users u ON a.user_id = u.id',
      'JOIN flows f ON a.flow_id = f.id',
      'LEFT JOIN flow_courses fc ON f.id = fc.flow_id',
      'LEFT JOIN courses c ON fc.course_id = c.id',
      'LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND c.id = ca.course_id'
    ],
    where: {
      sqlClause: `WHERE u.id = ? ${sqlClause}`,
      params: [userId, ...params]
    }
  });

  const rows = await dbAsync.all(userCoursesQuery.query, userCoursesQuery.params);

  const courses = rows.map(row => {
    const totalPages = getCoursePageCount(row.content);
    const isBlocked = row.attempts_used >= row.max_attempts;

    return {
      course_title: row.course_title,
      flow_name: row.flow_name,
      course_status: row.course_status,
      score: row.score,
      pages_completed: row.pages_completed,
      total_pages: totalPages,
      attempts_used: row.attempts_used,
      max_attempts: row.max_attempts,
      is_blocked: isBlocked
    };
  });

  return { user, courses };
}

/**
 * Get course statistics
 * @param {Object} dbAsync - Async database client
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Object>} Course statistics
 */
async function getCourseStats(dbAsync, startDate, endDate) {
  const courseCreationFilter = generateDateFilterClause(startDate, endDate, 'c.created_at');
  const assignmentDateFilter = generateDateFilterClause(startDate, endDate, 'a.created_at', 'AND');
  const pageProgressFilter = generateDateFilterClause(startDate, endDate, 'pp.completed_at', 'AND');

  const courses = await dbAsync.all('SELECT id, content FROM courses');
  const coursePageCounts = new Map();
  courses.forEach(c => {
    coursePageCounts.set(c.id, getCoursePageCount(c.content));
  });

  // Fixed: Removed f.course_id dependency, using only flow_courses JOIN
  const assignmentsSubQuery = `
    (
      SELECT a.id, a.flow_id, a.created_at, a.user_id, fc.course_id
      FROM assignments a
      JOIN flow_courses fc ON a.flow_id = fc.flow_id
    ) a
  `;

  const userCourseProgressQuery = `
    SELECT
      u.full_name, u.email, c.id as course_id, c.title as course_title,
      ca.status as assignment_status, ca.score as test_score,
      COUNT(DISTINCT pp.page_index) as pages_completed,
      c.max_attempts,
      (SELECT COUNT(*) FROM course_attempts ca2 WHERE ca2.assignment_id = a.id AND ca2.course_id = c.id) as attempts_used,
      CASE
        WHEN (SELECT COUNT(*) FROM course_attempts ca2 WHERE ca2.assignment_id = a.id AND ca2.course_id = c.id) >= c.max_attempts
        THEN 1
        ELSE 0
      END as is_blocked
    FROM users u
    JOIN ${assignmentsSubQuery} ON u.id = a.user_id
    JOIN courses c ON a.course_id = c.id
    LEFT JOIN page_progress pp ON a.id = pp.assignment_id AND c.id = pp.course_id
    LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND c.id = ca.course_id
    WHERE ca.status IN ('completed', 'in_progress') ${assignmentDateFilter.sqlClause}
    GROUP BY u.id, c.id, a.id, ca.status, ca.score
    ORDER BY u.full_name, c.title
    LIMIT 100
  `;

  const [
    courseStats,
    courseStatus,
    coursePopularity,
    courseCompletion,
    courseProgress,
    courseAssignments,
    userCourseProgressData
  ] = await Promise.all([
    dbAsync.get(buildStatsQuery({
      select: [
        'COUNT(*) as total',
        'SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active',
        'SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as inactive'
      ],
      from: 'courses c',
      where: courseCreationFilter
    }).query, courseCreationFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'is_active',
        'COUNT(*) as count',
        "CASE WHEN is_active = 1 THEN 'Активен' ELSE 'Неактивен' END as status_name"
      ],
      from: 'courses c',
      where: courseCreationFilter,
      groupBy: ['is_active']
    }).query, courseCreationFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'c.id', 'c.title', 'c.description', 'c.created_at',
        'COUNT(a.id) as assignment_count',
        'COUNT(CASE WHEN ca.status = \'completed\' THEN 1 END) as completed_count',
        'ROUND(CASE WHEN COUNT(a.id) > 0 THEN COUNT(CASE WHEN ca.status = \'completed\' THEN 1 END) * 100.0 / COUNT(a.id) ELSE 0 END, 2) as completion_rate'
      ],
      from: 'courses c',
      joins: [
        `LEFT JOIN ${assignmentsSubQuery} ON c.id = a.course_id`,
        'LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND c.id = ca.course_id'
      ],
      where: assignmentDateFilter,
      groupBy: ['c.id', 'c.title', 'c.description', 'c.created_at'],
      orderBy: ['assignment_count DESC'],
      limit: 20
    }).query, assignmentDateFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'c.id', 'c.title', 'c.max_attempts',
        'COUNT(a.id) as total_assignments',
        'SUM(CASE WHEN ca.status = \'completed\' THEN 1 ELSE 0 END) as completed_assignments',
        'ROUND(CASE WHEN COUNT(a.id) > 0 THEN SUM(CASE WHEN ca.status = \'completed\' THEN 1 END) * 100.0 / COUNT(a.id) ELSE 0 END, 2) as completion_rate',
        'COUNT(CASE WHEN (SELECT COUNT(*) FROM course_attempts ca2 WHERE ca2.assignment_id = a.id AND ca2.course_id = c.id) >= c.max_attempts THEN 1 END) as blocked_assignments'
      ],
      from: 'courses c',
      joins: [
        `LEFT JOIN ${assignmentsSubQuery} ON c.id = a.course_id`,
        'LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND c.id = ca.course_id'
      ],
      where: assignmentDateFilter,
      groupBy: ['c.id', 'c.title', 'c.max_attempts'],
      orderBy: ['completion_rate DESC'],
      limit: 20
    }).query, assignmentDateFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'c.id', 'c.title',
        'COUNT(pp.id) as total_progress_records',
        'COUNT(DISTINCT pp.user_id) as unique_users',
        'AVG(pp.page_index) as avg_page_progress'
      ],
      from: 'courses c',
      joins: ['LEFT JOIN page_progress pp ON c.id = pp.course_id'],
      where: pageProgressFilter,
      groupBy: ['c.id', 'c.title'],
      orderBy: ['total_progress_records DESC'],
      limit: 20
    }).query, pageProgressFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'c.id', 'c.title', 'f.name as flow_name',
        'COUNT(a.id) as assignment_count',
        'SUM(CASE WHEN ca.status = \'completed\' THEN 1 ELSE 0 END) as completed_count'
      ],
      from: 'courses c',
      joins: [
        'LEFT JOIN flow_courses fc ON c.id = fc.course_id',
        'LEFT JOIN flows f ON fc.flow_id = f.id',
        'LEFT JOIN assignments a ON f.id = a.flow_id',
        'LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND c.id = ca.course_id'
      ],
      where: assignmentDateFilter,
      groupBy: ['c.id', 'c.title', 'f.name'],
      orderBy: ['c.id', 'assignment_count DESC'],
      limit: 50
    }).query, assignmentDateFilter.params),

    dbAsync.all(userCourseProgressQuery, assignmentDateFilter.params)
  ]);

  const userCourseProgress = userCourseProgressData.map(progress => ({
    ...progress,
    total_pages: coursePageCounts.get(progress.course_id) || 0
  }));

  return {
    courseStats,
    courseStatus,
    coursePopularity,
    courseCompletion,
    courseProgress,
    courseAssignments,
    userCourseProgress
  };
}

/**
 * Get all users detailed statistics
 * @param {Object} dbAsync - Async database client
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Array>} Detailed user statistics
 */
async function getAllUsersDetailedStats(dbAsync, startDate, endDate) {
  const dateFilter = generateDateFilterClause(startDate, endDate, 'a.created_at');

  const usersDetailedQuery = buildStatsQuery({
    select: [
      'u.full_name as user_name',
      'u.email as user_email',
      'f.name as flow_name',
      'c.title as course_title',
      'ca.score',
      'ca.status as course_status',
      '(SELECT COUNT(DISTINCT pp.page_index) FROM page_progress pp WHERE pp.assignment_id = a.id AND pp.course_id = c.id) as pages_completed',
      'c.content',
      '(SELECT COUNT(*) FROM course_attempts cat WHERE cat.assignment_id = a.id AND cat.course_id = c.id) as attempts_used',
      'c.max_attempts'
    ],
    from: 'users u',
    joins: [
      'JOIN assignments a ON u.id = a.user_id',
      'JOIN flows f ON a.flow_id = f.id',
      'LEFT JOIN flow_courses fc ON f.id = fc.flow_id',
      'LEFT JOIN courses c ON fc.course_id = c.id',
      'LEFT JOIN course_assignments ca ON a.id = ca.assignment_id AND c.id = ca.course_id'
    ],
    where: dateFilter
  });

  const rows = await dbAsync.all(usersDetailedQuery.query, dateFilter.params);

  return rows.map(row => {
    const totalPages = getCoursePageCount(row.content);
    const isBlocked = row.attempts_used >= row.max_attempts;

    return {
      user_name: row.user_name,
      user_email: row.user_email,
      flow_name: row.flow_name,
      course_title: row.course_title,
      course_status: row.course_status,
      score: row.score,
      progress: `${row.pages_completed} / ${totalPages}`,
      attempts_used: row.attempts_used,
      max_attempts: row.max_attempts,
      is_blocked: isBlocked ? 'Да' : 'Нет'
    };
  });
}

module.exports = {
  getDetailedStats,
  getUserStats,
  getSingleUserStats,
  getCourseStats,
  getAllUsersDetailedStats
};
