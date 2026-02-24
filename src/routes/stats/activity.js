/**
 * Activity statistics module
 * Handles user activity and flow statistics
 */

const { generateDateFilterClause, getCoursePageCount, buildStatsQuery } = require('./helpers');

/**
 * Get enhanced flow statistics
 * @param {Object} dbAsync - Async database client
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Array>} Flow statistics
 */
async function getEnhancedFlowStats(dbAsync, startDate, endDate) {
  const dateFilter = generateDateFilterClause(startDate, endDate, 'a.created_at');

  const { query } = buildStatsQuery({
    select: [
      'f.id',
      'f.name',
      'COUNT(DISTINCT a.user_id) as assigned_employees',
      'COUNT(DISTINCT CASE WHEN ca.status = \'completed\' THEN a.user_id END) as employees_completed_a_course',
      '(SELECT COUNT(*) FROM flow_courses fc WHERE fc.flow_id = f.id) as courses_in_flow',
      'COUNT(CASE WHEN ca.status = \'completed\' THEN ca.course_id END) as courses_completed_in_flow'
    ],
    from: 'flows f',
    joins: [
      'LEFT JOIN assignments a ON f.id = a.flow_id',
      'LEFT JOIN course_assignments ca ON a.id = ca.assignment_id'
    ],
    where: dateFilter,
    groupBy: ['f.id', 'f.name']
  });

  return await dbAsync.all(query, dateFilter.params);
}

/**
 * Get single flow statistics
 * @param {Object} dbAsync - Async database client
 * @param {number} flowId - Flow ID
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Object|null>} Flow details with courses and users
 */
async function getSingleFlowStats(dbAsync, flowId, startDate, endDate) {
  const flow = await dbAsync.get('SELECT * FROM flows WHERE id = ?', [flowId]);
  if (!flow) {
    return null;
  }

  const assignmentFilter = generateDateFilterClause(startDate, endDate, 'a.created_at', 'AND');

  // Fixed: Get courses only through flow_courses
  const courseQuery = buildStatsQuery({
    select: ['c.id', 'c.title', 'c.content'],
    from: 'courses c',
    joins: ['JOIN flow_courses fc ON c.id = fc.course_id'],
    where: { sqlClause: 'WHERE fc.flow_id = ?', params: [flowId] }
  });
  const coursesInFlow = await dbAsync.all(courseQuery.query, courseQuery.params);

  const coursePageCounts = new Map();
  coursesInFlow.forEach(c => {
    coursePageCounts.set(c.id, getCoursePageCount(c.content));
  });

  const assignmentsQuery = buildStatsQuery({
    from: 'assignments a',
    where: {
      sqlClause: `WHERE a.flow_id = ? ${assignmentFilter.sqlClause}`,
      params: [flowId, ...assignmentFilter.params]
    }
  });
  const assignments = await dbAsync.all(assignmentsQuery.query, assignmentsQuery.params);

  if (assignments.length === 0) {
    return { flow, courseStats: [], userStats: [] };
  }

  const userIds = assignments.map(a => a.user_id);
  const users = await dbAsync.all(
    `SELECT id, full_name, email FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`,
    userIds
  );

  const assignmentIds = assignments.map(a => a.id);
  const progressFilter = generateDateFilterClause(startDate, endDate, 'completed_at', 'AND');
  // Note: pageProgress query kept for potential future use
  await dbAsync.all(
    `SELECT user_id, course_id, assignment_id, COUNT(DISTINCT page_index) as pages_completed
     FROM page_progress
     WHERE assignment_id IN (${assignmentIds.map(() => '?').join(',')}) ${progressFilter.sqlClause}
     GROUP BY user_id, course_id, assignment_id`,
    [...assignmentIds, ...progressFilter.params]
  );

  const courseAssignments = await dbAsync.all(`
    SELECT assignment_id, course_id, status, completed_at, score
    FROM course_assignments
    WHERE assignment_id IN (${assignmentIds.map(() => '?').join(',')})
  `, assignmentIds);

  const courseAssignmentMap = {};
  courseAssignments.forEach(ca => {
    const key = `${ca.assignment_id}-${ca.course_id}`;
    courseAssignmentMap[key] = ca;
  });

  const courseStats = coursesInFlow.map(course => {
    let completedBy = 0;

    assignments.forEach(assignment => {
      const courseAssignmentKey = `${assignment.id}-${course.id}`;
      const courseAssignment = courseAssignmentMap[courseAssignmentKey];

      if (courseAssignment && courseAssignment.status === 'completed') {
        completedBy++;
      }
    });

    return {
      id: course.id,
      title: course.title,
      assigned_users: assignments.length,
      completed_users: completedBy,
      completion_rate: assignments.length > 0 ? Math.round((completedBy / assignments.length) * 100) : 0
    };
  });

  const userStats = users.map(user => {
    const userAssignment = assignments.find(a => a.user_id === user.id);
    let coursesCompleted = 0;
    let totalScore = 0;
    let scoreCount = 0;

    coursesInFlow.forEach(course => {
      if (userAssignment) {
        const courseAssignmentKey = `${userAssignment.id}-${course.id}`;
        const courseAssignment = courseAssignmentMap[courseAssignmentKey];

        if (courseAssignment && courseAssignment.status === 'completed') {
          coursesCompleted++;
        }

        if (courseAssignment && courseAssignment.score !== null) {
          totalScore += courseAssignment.score;
          scoreCount++;
        }
      }
    });

    const averageScore = scoreCount > 0 ? Math.round(totalScore / scoreCount) : 'N/A';

    return {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      status: userAssignment ? userAssignment.status : 'N/A',
      score: averageScore,
      courses_completed: coursesCompleted,
      courses_total: coursesInFlow.length,
      completion_rate: coursesInFlow.length > 0 ? Math.round((coursesCompleted / coursesInFlow.length) * 100) : 0
    };
  });

  return {
    flow,
    courseStats,
    userStats
  };
}

module.exports = {
  getEnhancedFlowStats,
  getSingleFlowStats
};
