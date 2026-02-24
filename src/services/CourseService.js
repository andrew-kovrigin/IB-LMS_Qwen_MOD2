/**
 * CourseService - Business logic for course operations
 */

const { v4: uuidv4 } = require('uuid');
const { DEFAULT_MAX_ATTEMPTS } = require('../constants');

class CourseService {
  /**
   * Create a new course
   * @param {Object} dbAsync - Async database client
   * @param {Object} courseData - Course data { title, description, content, max_attempts }
   * @returns {Promise<Object>} Created course
   */
  static async create(dbAsync, { title, description, content, max_attempts }) {
    const accessToken = uuidv4();
    const maxAttempts = max_attempts && parseInt(max_attempts) > 0
      ? parseInt(max_attempts)
      : DEFAULT_MAX_ATTEMPTS;

    const result = await dbAsync.run(
      'INSERT INTO courses (title, description, content, access_token, max_attempts) VALUES (?, ?, ?, ?, ?)',
      [title, description, content, accessToken, maxAttempts]
    );

    return {
      id: result.lastID,
      title,
      description,
      access_token: accessToken,
      max_attempts: maxAttempts
    };
  }

  /**
   * Update course
   * @param {Object} dbAsync - Async database client
   * @param {number} courseId - Course ID
   * @param {Object} courseData - Course data to update
   * @returns {Promise<Object>} Update result
   */
  static async update(dbAsync, courseId, { title, description, content, is_active, max_attempts }) {
    const isActive = is_active === 'on' ? 1 : 0;
    const maxAttempts = max_attempts && parseInt(max_attempts) > 0
      ? parseInt(max_attempts)
      : DEFAULT_MAX_ATTEMPTS;

    return await dbAsync.run(
      'UPDATE courses SET title = ?, description = ?, content = ?, is_active = ?, max_attempts = ? WHERE id = ?',
      [title, description, content, isActive, maxAttempts, courseId]
    );
  }

  /**
   * Delete course with all related data
   * @param {Object} dbAsync - Async database client
   * @param {number} courseId - Course ID
   * @returns {Promise<void>}
   */
  static async delete(dbAsync, courseId) {
    await dbAsync.run('BEGIN TRANSACTION');

    try {
      // Delete related quiz data
      const quiz = await dbAsync.get('SELECT id FROM quizzes WHERE course_id = ?', [courseId]);
      if (quiz) {
        await dbAsync.run('DELETE FROM answers WHERE question_id IN (SELECT id FROM questions WHERE quiz_id = ?)', [quiz.id]);
        await dbAsync.run('DELETE FROM questions WHERE quiz_id = ?', [quiz.id]);
        await dbAsync.run('DELETE FROM quizzes WHERE id = ?', [quiz.id]);
      }

      // Delete related progress data
      await dbAsync.run('DELETE FROM course_assignments WHERE course_id = ?', [courseId]);
      await dbAsync.run('DELETE FROM page_progress WHERE course_id = ?', [courseId]);
      await dbAsync.run('DELETE FROM course_attempts WHERE course_id = ?', [courseId]);
      await dbAsync.run('DELETE FROM flow_courses WHERE course_id = ?', [courseId]);

      // Delete the course
      await dbAsync.run('DELETE FROM courses WHERE id = ?', [courseId]);

      await dbAsync.run('COMMIT');
    } catch (err) {
      await dbAsync.run('ROLLBACK');
      throw err;
    }
  }

  /**
   * Get course by ID with content parsed
   * @param {Object} dbAsync - Async database client
   * @param {number} courseId - Course ID
   * @returns {Promise<Object|null>} Course or null
   */
  static async getById(dbAsync, courseId) {
    const course = await dbAsync.get('SELECT * FROM courses WHERE id = ?', [courseId]);
    if (course) {
      course.contentParsed = JSON.parse(course.content || '[]');
    }
    return course;
  }

  /**
   * Get all courses
   * @param {Object} dbAsync - Async database client
   * @returns {Promise<Array>} List of courses
   */
  static async getAll(dbAsync) {
    return await dbAsync.all('SELECT * FROM courses ORDER BY created_at DESC');
  }

  /**
   * Get courses with quiz data
   * @param {Object} dbAsync - Async database client
   * @param {number} courseId - Course ID
   * @returns {Promise<Object>} Course with quiz and questions
   */
  static async getWithQuiz(dbAsync, courseId) {
    const course = await dbAsync.get('SELECT * FROM courses WHERE id = ?', [courseId]);
    if (!course) {return null;}

    const quiz = await dbAsync.get('SELECT * FROM quizzes WHERE course_id = ?', [courseId]);
    if (quiz) {
      const questions = await dbAsync.all('SELECT * FROM questions WHERE quiz_id = ?', [quiz.id]);
      quiz.questions = await Promise.all(
        questions.map(async (q) => {
          q.answers = await dbAsync.all('SELECT * FROM answers WHERE question_id = ?', [q.id]);
          return q;
        })
      );
      course.quiz = quiz;
    }

    return course;
  }

  /**
   * Export courses to JSON
   * @param {Object} dbAsync - Async database client
   * @returns {Promise<Array>} Exportable courses data
   */
  static async exportAll(dbAsync) {
    const courses = await dbAsync.all('SELECT * FROM courses');

    return await Promise.all(courses.map(async (course) => {
      const courseData = {
        course_title: course.title,
        course_description: course.description,
        pages: JSON.parse(course.content || '[]'),
        questions: []
      };

      const quiz = await dbAsync.get('SELECT * FROM quizzes WHERE course_id = ?', [course.id]);
      if (quiz) {
        const questions = await dbAsync.all('SELECT * FROM questions WHERE quiz_id = ?', [quiz.id]);
        courseData.questions = await Promise.all(
          questions.map(async (q) => {
            const answers = await dbAsync.all(
              'SELECT text as answer_text, is_correct FROM answers WHERE question_id = ?',
              [q.id]
            );
            return {
              question_text: q.text,
              question_type: q.type,
              answers: answers || []
            };
          })
        );
      }

      return courseData;
    }));
  }

  /**
   * Import courses from JSON
   * @param {Object} dbAsync - Async database client
   * @param {Array} importData - Courses data to import
   * @returns {Promise<number>} Number of imported courses
   */
  static async import(dbAsync, importData) {
    if (!importData.courses || !Array.isArray(importData.courses)) {
      throw new Error('Invalid JSON format: courses array required');
    }

    await dbAsync.run('BEGIN TRANSACTION');

    try {
      for (const course of importData.courses) {
        const courseResult = await dbAsync.run(
          'INSERT INTO courses (title, description, content, access_token) VALUES (?, ?, ?, ?)',
          [course.course_title, course.course_description, JSON.stringify(course.pages || []), uuidv4()]
        );

        const courseId = courseResult.lastID;

        if (course.questions && course.questions.length > 0) {
          const quizResult = await dbAsync.run(
            'INSERT INTO quizzes (course_id, title) VALUES (?, ?)',
            [courseId, `Quiz for "${course.course_title}"`]
          );

          const quizId = quizResult.lastID;

          for (const q of course.questions) {
            const questionResult = await dbAsync.run(
              'INSERT INTO questions (quiz_id, text, type) VALUES (?, ?, ?)',
              [quizId, q.question_text, q.question_type]
            );

            const questionId = questionResult.lastID;

            if (q.answers && q.answers.length > 0) {
              await Promise.all(
                q.answers.map(a => dbAsync.run(
                  'INSERT INTO answers (question_id, text, is_correct) VALUES (?, ?, ?)',
                  [questionId, a.answer_text, a.is_correct]
                ))
              );
            }
          }
        }
      }

      await dbAsync.run('COMMIT');
      return importData.courses.length;
    } catch (err) {
      await dbAsync.run('ROLLBACK');
      throw err;
    }
  }

  /**
   * Get course report data
   * @param {Object} dbAsync - Async database client
   * @param {number} courseId - Course ID
   * @returns {Promise<Object>} Course report data
   */
  static async getReport(dbAsync, courseId) {
    const course = await dbAsync.get('SELECT * FROM courses WHERE id = ?', [courseId]);
    if (!course) {return null;}

    // Parse content to get total pages
    let totalPages = 0;
    try {
      const content = JSON.parse(course.content);
      totalPages = content.pages ? content.pages.length : (Array.isArray(content) ? content.length : 0);
    } catch (e) {
      console.error('Parse error:', e);
    }

    // Get assignments
    const assignments = await dbAsync.all(`
      SELECT
        a.id as assignment_id,
        a.user_id,
        u.full_name,
        u.email,
        f.name as flow_name
      FROM assignments a
      JOIN flows f ON a.flow_id = f.id
      JOIN flow_courses fc ON fc.flow_id = f.id
      LEFT JOIN users u ON u.id = a.user_id
      WHERE fc.course_id = ?
      ORDER BY a.created_at DESC
    `, [courseId]);

    // Get course assignments status
    const courseAssignments = await dbAsync.all(`
      SELECT assignment_id, status, score, completed_at
      FROM course_assignments
      WHERE course_id = ?
    `, [courseId]);

    const courseAssignmentMap = {};
    courseAssignments.forEach(ca => {
      courseAssignmentMap[ca.assignment_id] = ca;
    });

    // Get page progress
    const pageProgress = await dbAsync.all(`
      SELECT assignment_id, COUNT(page_index) as pages_completed
      FROM page_progress
      WHERE course_id = ?
      GROUP BY assignment_id
    `, [courseId]);

    const progressMap = {};
    pageProgress.forEach(pp => {
      progressMap[pp.assignment_id] = pp.pages_completed;
    });

    // Process assignments
    const processedAssignments = assignments.map(a => {
      const isGuestUser = !a.user_id || a.user_id === 0;
      const pagesCompleted = progressMap[a.assignment_id] || 0;
      const progressPercent = totalPages > 0
        ? Math.round((pagesCompleted / totalPages) * 100)
        : 0;

      const caData = courseAssignmentMap[a.assignment_id];
      let displayScore = null;
      let displayStatus = 'not_started';

      if (caData) {
        displayScore = caData.score;
        displayStatus = caData.status;
      } else if (pagesCompleted > 0) {
        displayStatus = 'in_progress';
      }

      return {
        ...a,
        full_name: isGuestUser ? 'Guest User' : (a.full_name || 'Unknown'),
        email: isGuestUser ? 'guest@domain.com' : (a.email || 'N/A'),
        pages_completed: pagesCompleted,
        total_pages: totalPages,
        progress_percent: progressPercent,
        is_guest: isGuestUser,
        status: displayStatus,
        score: displayScore
      };
    });

    // Calculate stats
    const total = processedAssignments.length;
    const completed = processedAssignments.filter(a => a.status === 'completed').length;

    const stats = {
      total,
      completed,
      completed_percent: total > 0 ? ((completed / total) * 100).toFixed(1) : 0,
      avg_progress: total > 0
        ? (processedAssignments.reduce((sum, a) => sum + a.progress_percent, 0) / total).toFixed(1)
        : 0,
      guest_count: processedAssignments.filter(a => a.is_guest).length,
      guest_completed: processedAssignments.filter(a => a.is_guest && a.status === 'completed').length
    };

    return { course, assignments: processedAssignments, stats, totalPages };
  }
}

module.exports = CourseService;
