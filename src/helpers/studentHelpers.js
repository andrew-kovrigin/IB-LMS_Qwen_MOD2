/**
 * Student route helpers
 * Extracted from routes/student.js for better maintainability
 */

const { QUIZ, ASSIGNMENT_STATUS } = require('../constants');

/**
 * Parse course content and extract pages
 * @param {Object} course - Course object with content field
 * @returns {Object} Course object with contentParsed property
 */
const parseCourseContent = (course) => {
  try {
    const content = JSON.parse(course.content);
    course.contentParsed = content.pages || content;
  } catch {
    course.contentParsed = [];
  }
  return course;
};

/**
 * Calculate quiz score based on student answers
 * @param {Object} dbAsync - Async database client
 * @param {number} courseId - Course ID
 * @param {Object|Array} studentAnswers - Student answers map or array
 * @returns {Promise<number>} Score percentage (0-100)
 */
const calculateQuizScore = async (dbAsync, courseId, studentAnswers) => {
  const correctAnswers = await dbAsync.all(`
    SELECT q.id as question_id, a.id as answer_id
    FROM answers a
    JOIN questions q ON q.id = a.question_id
    JOIN quizzes qz ON qz.id = q.quiz_id
    WHERE qz.course_id = ? AND a.is_correct = 1
  `, [courseId]);

  const quiz = await dbAsync.get('SELECT id FROM quizzes WHERE course_id = ?', [courseId]);
  if (!quiz || correctAnswers.length === 0) {return 0;}

  const questions = await dbAsync.all('SELECT id FROM questions WHERE quiz_id = ? ORDER BY id', [quiz.id]);
  const questionIds = questions.map(q => String(q.id));

  // Handle array format - convert to object
  let studentAnswersObject = studentAnswers;
  if (Array.isArray(studentAnswers)) {
    studentAnswersObject = {};
    questionIds.forEach((qId, index) => {
      if (studentAnswers[index]) {studentAnswersObject[qId] = studentAnswers[index];}
    });
  }

  const totalQuestions = [...new Set(correctAnswers.map(a => a.question_id))].length;
  if (totalQuestions === 0) {return 0;}

  const correctMap = correctAnswers.reduce((map, a) => {
    const qId = String(a.question_id);
    if (!map[qId]) {map[qId] = [];}
    map[qId].push(String(a.answer_id));
    return map;
  }, {});

  let score = 0;
  for (const questionId in correctMap) {
    const correct = correctMap[questionId].sort();
    const student = (studentAnswersObject[questionId] || []).sort();
    if (JSON.stringify(correct) === JSON.stringify(student)) {
      score++;
    }
  }

  return Math.round((score / totalQuestions) * 100);
};

/**
 * Check and update flow completion status based on course assignments
 * @param {Object} dbAsync - Async database client
 * @param {number} assignmentId - Assignment ID
 * @returns {Promise<string>} Flow status
 */
const checkAndSetFlowStatus = async (dbAsync, assignmentId) => {
  const assignment = await dbAsync.get('SELECT * FROM assignments WHERE id = ?', [assignmentId]);
  if (!assignment) {throw new Error('Assignment not found');}

  const flowCourses = await dbAsync.all(`
    SELECT course_id FROM flow_courses WHERE flow_id = ?
  `, [assignment.flow_id]);

  if (!flowCourses || flowCourses.length === 0) {
    return ASSIGNMENT_STATUS.IN_PROGRESS;
  }

  let allCoursesCompleted = true;

  for (const fc of flowCourses) {
    const ca = await dbAsync.get(`
      SELECT status FROM course_assignments
      WHERE assignment_id = ? AND course_id = ?
    `, [assignmentId, fc.course_id]);

    if (!ca || ca.status !== ASSIGNMENT_STATUS.COMPLETED) {
      allCoursesCompleted = false;
    }
  }

  const status = allCoursesCompleted ? ASSIGNMENT_STATUS.COMPLETED : ASSIGNMENT_STATUS.IN_PROGRESS;

  console.log(`[DEBUG] Assignment ${assignmentId} flow status: ${status}`);
  return status;
};

/**
 * Check if user has reached max attempts for a course
 * @param {Object} dbAsync - Async database client
 * @param {number} assignmentId - Assignment ID
 * @param {number} courseId - Course ID
 * @param {number} maxAttempts - Maximum allowed attempts
 * @returns {Promise<Object>} { isBlocked, bestScore, currentAttempts }
 */
const checkMaxAttempts = async (dbAsync, assignmentId, courseId, maxAttempts) => {
  const currentAttempts = await dbAsync.get(`
    SELECT COUNT(*) as count
    FROM course_attempts
    WHERE assignment_id = ? AND course_id = ?
  `, [assignmentId, courseId]);

  const attemptCount = currentAttempts?.count || 0;

  if (attemptCount >= maxAttempts) {
    const bestAttempt = await dbAsync.get(`
      SELECT MAX(score) as best_score
      FROM course_attempts
      WHERE assignment_id = ? AND course_id = ?
    `, [assignmentId, courseId]);

    const bestScore = bestAttempt?.best_score || 0;

    // Don't block if user passed (score >= 70%)
    if (bestScore >= QUIZ.PASSING_SCORE) {
      return { isBlocked: false, bestScore, currentAttempts: attemptCount };
    }

    return { isBlocked: true, bestScore, currentAttempts: attemptCount };
  }

  return { isBlocked: false, currentAttempts: attemptCount };
};

/**
 * Get course assignment status and score
 * @param {Object} dbAsync - Async database client
 * @param {number} assignmentId - Assignment ID
 * @param {number} courseId - Course ID
 * @returns {Promise<Object>} { status, score, isCompleted }
 */
const getCourseAssignmentStatus = async (dbAsync, assignmentId, courseId) => {
  const courseAssignment = await dbAsync.get(
    'SELECT * FROM course_assignments WHERE assignment_id = ? AND course_id = ?',
    [assignmentId, courseId]
  );

  if (!courseAssignment) {
    return { status: ASSIGNMENT_STATUS.NOT_STARTED, score: 0, isCompleted: false };
  }

  return {
    status: courseAssignment.status,
    score: courseAssignment.score,
    isCompleted: courseAssignment.status === ASSIGNMENT_STATUS.COMPLETED,
  };
};

module.exports = {
  parseCourseContent,
  calculateQuizScore,
  checkAndSetFlowStatus,
  checkMaxAttempts,
  getCourseAssignmentStatus,
};
