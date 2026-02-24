/**
 * Student routes
 * Refactored to use helpers and services
 * Main student routes only - guest and API routes are in separate files
 */

const express = require('express');
const router = express.Router();
const { dbGet, dbAll, dbRun } = require('../db/helpers');
const {
  parseCourseContent,
  calculateQuizScore,
  checkAndSetFlowStatus,
  checkMaxAttempts,
  getCourseAssignmentStatus,
} = require('../helpers/studentHelpers');
const { QUIZ, ASSIGNMENT_STATUS } = require('../constants');

// Import sub-routes
const guestRoutes = require('./student/guest');
const apiRoutes = require('./student/api');

// Mount sub-routes
router.use('/guest', guestRoutes);
router.use('/api', apiRoutes);

// ==================== Student Dashboard ====================
router.get('/', async (req, res) => {
  const userId = req.session.userId;

  try {
    const enrollments = await dbAll(req.db, `
      SELECT
        a.id as assignment_id,
        a.flow_id,
        c.id as course_id,
        c.title,
        c.description,
        COALESCE(ca.status, 'in_progress') as status,
        COALESCE(ca.score, 0) as score,
        a.created_at
      FROM assignments a
      JOIN flows f ON a.flow_id = f.id
      JOIN flow_courses fc ON a.flow_id = fc.flow_id
      JOIN courses c ON fc.course_id = c.id
      LEFT JOIN course_assignments ca ON ca.assignment_id = a.id AND ca.course_id = c.id
      WHERE a.user_id = ?
      ORDER BY a.created_at DESC, c.title ASC
    `, [userId]);

    res.render('student/dashboard', { user: req.session, enrollments: enrollments || [] });
  } catch (err) {
    console.error('Error fetching student enrollments:', err);
    res.status(500).send('Error fetching enrollments.');
  }
});

// ==================== Course View ====================
router.get('/assignment/:assignmentId/course/:courseId', async (req, res) => {
  const { assignmentId, courseId } = req.params;
  const userId = req.session.userId;

  try {
    const [course, assignment, quiz] = await Promise.all([
      dbGet(req.db, 'SELECT * FROM courses WHERE id = ?', [courseId]),
      dbGet(req.db, 'SELECT a.* FROM assignments a WHERE a.id = ? AND a.user_id = ?', [assignmentId, userId]),
      dbGet(req.db, 'SELECT id FROM quizzes WHERE course_id = ?', [courseId])
    ]);

    if (!course) { return res.status(404).send('Course not found'); }
    if (!assignment) { return res.status(404).send('Assignment not found'); }

    // Check max attempts
    if (quiz) {
      const { isBlocked } = await checkMaxAttempts(req.dbAsync, assignmentId, courseId, course.max_attempts);

      if (isBlocked) {
        const pageProgress = await dbAll(req.db,
          'SELECT page_index FROM page_progress WHERE assignment_id = ? AND course_id = ?',
          [assignmentId, courseId]
        );

        parseCourseContent(course);

        return res.status(403).render('student/course-view', {
          user: req.session,
          course,
          assignment,
          quiz: null,
          hasQuiz: true,
          isGuest: false,
          quizCompleted: false,
          quizScore: null,
          assignmentScore: await dbGet(req.db,
            'SELECT score FROM course_assignments WHERE assignment_id = ? AND course_id = ?',
            [assignmentId, courseId]
          ),
          completedPages: pageProgress.map(row => row.page_index),
          maxAttemptsReached: true
        });
      }
    }

    const pageProgress = await dbAll(req.db,
      'SELECT page_index FROM page_progress WHERE assignment_id = ? AND course_id = ?',
      [assignmentId, courseId]
    );

    const { score, isCompleted } = await getCourseAssignmentStatus(req.dbAsync, assignmentId, courseId);

    parseCourseContent(course);

    res.render('student/course-view', {
      user: req.session,
      course,
      assignment,
      quiz,
      hasQuiz: !!quiz,
      isGuest: false,
      quizCompleted: req.query.quizCompleted === 'true',
      quizScore: req.query.score ? parseInt(req.query.score) : null,
      assignmentScore: score,
      completedPages: pageProgress.map(row => row.page_index),
      isCourseCompleted: isCompleted
    });
  } catch (err) {
    console.error('Error loading course view:', err);
    res.status(500).send('Error loading course.');
  }
});

// ==================== Legacy Course Route ====================
router.get('/course/:id', async (req, res) => {
  const courseId = req.params.id;
  const userId = req.session.userId;

  try {
    const assignment = await dbGet(req.db, `
      SELECT a.* FROM assignments a
      JOIN flows f ON a.flow_id = f.id
      JOIN flow_courses fc ON f.id = fc.flow_id
      WHERE fc.course_id = ? AND a.user_id = ?
      ORDER BY a.id DESC LIMIT 1
    `, [courseId, userId]);

    const course = await dbGet(req.db, 'SELECT * FROM courses WHERE id = ?', [courseId]);
    const quiz = await dbGet(req.db, 'SELECT id FROM quizzes WHERE course_id = ?', [courseId]);

    if (!course) { return res.status(404).send('Course not found'); }

    if (assignment && quiz) {
      const { isBlocked } = await checkMaxAttempts(req.dbAsync, assignment.id, courseId, course.max_attempts);

      if (isBlocked) {
        const pageProgress = await dbAll(req.db,
          'SELECT page_index FROM page_progress WHERE assignment_id = ? AND course_id = ?',
          [assignment.id, courseId]
        );

        parseCourseContent(course);

        return res.status(403).render('student/course-view', {
          user: req.session,
          course,
          assignment,
          quiz: null,
          hasQuiz: true,
          isGuest: false,
          quizCompleted: false,
          quizScore: null,
          assignmentScore: null,
          completedPages: pageProgress.map(row => row.page_index),
          maxAttemptsReached: true
        });
      }
    }

    const pageProgress = assignment
      ? await dbAll(req.db, 'SELECT page_index FROM page_progress WHERE assignment_id = ? AND course_id = ?', [assignment.id, courseId])
      : [];

    const { score, isCompleted } = assignment
      ? await getCourseAssignmentStatus(req.dbAsync, assignment.id, courseId)
      : { status: ASSIGNMENT_STATUS.NOT_STARTED, score: 0, isCompleted: false };

    parseCourseContent(course);

    res.render('student/course-view', {
      user: req.session,
      course,
      assignment,
      quiz,
      hasQuiz: !!quiz,
      isGuest: false,
      quizCompleted: req.query.quizCompleted === 'true',
      quizScore: req.query.score ? parseInt(req.query.score) : null,
      assignmentScore: score,
      completedPages: pageProgress.map(row => row.page_index),
      isCourseCompleted: isCompleted
    });
  } catch (err) {
    console.error('Error loading course view:', err);
    res.status(500).send('Error loading course.');
  }
});

// ==================== Page Progress ====================
router.post('/course/:id/page/:pageIndex/complete', async (req, res) => {
  const { id: courseId, pageIndex } = req.params;
  const userId = req.session.userId;

  try {
    const assignment = await dbGet(req.db, `
      SELECT a.id as assignment_id FROM assignments a
      JOIN flows f ON a.flow_id = f.id
      JOIN flow_courses fc ON f.id = fc.flow_id
      WHERE a.user_id = ? AND fc.course_id = ?
    `, [userId, courseId]);

    if (!assignment) { return res.status(500).send('Error finding assignment.'); }

    const existing = await dbGet(req.db,
      'SELECT id FROM page_progress WHERE assignment_id = ? AND page_index = ?',
      [assignment.assignment_id, pageIndex]
    );

    if (!existing) {
      await dbRun(req.db,
        'INSERT INTO page_progress (assignment_id, course_id, user_id, page_index) VALUES (?, ?, ?, ?)',
        [assignment.assignment_id, courseId, userId, pageIndex]
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Error marking page as complete:', err);
    res.status(500).send('Error saving progress.');
  }
});

// ==================== Course Completion ====================
router.post('/course/:id/complete', async (req, res) => {
  const { id: courseId } = req.params;
  const assignmentId = req.body.assignmentId;
  const userId = req.session.userId;

  try {
    const course = await dbGet(req.db, 'SELECT content FROM courses WHERE id = ?', [courseId]);
    let totalPages = 0;

    if (course) {
      try {
        const content = JSON.parse(course.content);
        const pages = content.pages || content;
        totalPages = Array.isArray(pages) ? pages.length : 0;
      } catch { /* ignore */ }
    }

    if (totalPages > 0) {
      const completed = await dbGet(req.db, `
        SELECT COUNT(DISTINCT page_index) as completedCount
        FROM page_progress
        WHERE assignment_id = ? AND course_id = ?
      `, [assignmentId, courseId]);

      const completedCount = completed ? completed.completedCount : 0;

      if (completedCount >= totalPages) {
        const quiz = await dbGet(req.db, 'SELECT id FROM quizzes WHERE course_id = ?', [courseId]);
        let quizPassed = true;

        if (quiz) {
          const bestAttempt = await dbGet(req.db, `
            SELECT MAX(score) as best_score
            FROM course_attempts
            WHERE assignment_id = ? AND course_id = ?
          `, [assignmentId, courseId]);

          quizPassed = !bestAttempt || bestAttempt.best_score >= QUIZ.PASSING_SCORE;
        }

        if (quizPassed) {
          await dbRun(req.db,
            `INSERT OR REPLACE INTO course_assignments (assignment_id, course_id, user_id, status, completed_at)
             VALUES (?, ?, ?, 'completed', CURRENT_TIMESTAMP)`,
            [assignmentId, courseId, userId]
          );
        }
      }
    }

    await checkAndSetFlowStatus(req.dbAsync, assignmentId);
    res.redirect(`/student/course/${courseId}`);
  } catch (err) {
    console.error('Error marking course as complete:', err);
    res.status(500).send('Error saving progress.');
  }
});

// ==================== Quiz Routes ====================

// Show quiz page
router.get('/course/:id/quiz', async (req, res) => {
  const { id: courseId } = req.params;
  const userId = req.session.userId;

  try {
    const course = await dbGet(req.db, 'SELECT * FROM courses WHERE id = ?', [courseId]);
    if (!course) { return res.status(404).send('Course not found'); }

    const quiz = await dbGet(req.db, 'SELECT * FROM quizzes WHERE course_id = ?', [courseId]);
    if (!quiz) { return res.status(404).send('Quiz not found for this course.'); }

    const questions = await dbAll(req.db, 'SELECT * FROM questions WHERE quiz_id = ? ORDER BY id', [quiz.id]);

    quiz.questions = await Promise.all(questions.map(async (q) => {
      q.answers = await dbAll(req.db, 'SELECT id, text FROM answers WHERE question_id = ?', [q.id]);
      return q;
    }));

    const assignment = await dbGet(req.db, `
      SELECT a.* FROM assignments a
      JOIN flows f ON a.flow_id = f.id
      JOIN flow_courses fc ON f.id = fc.flow_id
      WHERE a.user_id = ? AND fc.course_id = ?
      ORDER BY a.id DESC LIMIT 1
    `, [userId, courseId]);

    if (!assignment) { return res.status(403).send('You are not enrolled in this course.'); }

    const { isBlocked } = await checkMaxAttempts(req.dbAsync, assignment.id, courseId, course.max_attempts);

    if (isBlocked) {
      const pageProgress = await dbAll(req.db,
        'SELECT page_index FROM page_progress WHERE assignment_id = ? AND course_id = ?',
        [assignment.id, courseId]
      );

      parseCourseContent(course);

      return res.status(403).render('student/course-view', {
        user: req.session,
        course,
        assignment,
        quiz: null,
        hasQuiz: true,
        isGuest: false,
        quizCompleted: false,
        quizScore: null,
        assignmentScore: null,
        completedPages: pageProgress.map(row => row.page_index),
        maxAttemptsReached: true
      });
    }

    res.render('student/quiz-view', {
      user: req.session,
      course,
      quiz,
      assignment,
      assignment_id: assignment.id,
      isGuest: false
    });
  } catch (err) {
    console.error('Error loading quiz:', err);
    res.status(500).send('Error loading quiz.');
  }
});

// Submit quiz answers
router.post('/course/:id/quiz/submit', async (req, res) => {
  const { id: courseId } = req.params;
  const userId = req.session.userId;
  const { assignmentId, answers: studentAnswers } = req.body;

  try {
    const course = await dbGet(req.db, 'SELECT max_attempts FROM courses WHERE id = ?', [courseId]);
    if (!course) { return res.status(404).send('Course not found'); }

    const { isBlocked, currentAttempts } = await checkMaxAttempts(req.dbAsync, assignmentId, courseId, course.max_attempts);

    if (isBlocked) {
      return res.status(403).send(`Max attempts (${course.max_attempts}) reached.`);
    }

    const finalScore = await calculateQuizScore(req.dbAsync, courseId, studentAnswers);

    const assignment = await dbGet(req.db,
      'SELECT a.* FROM assignments a WHERE a.id = ? AND a.user_id = ?',
      [assignmentId, userId]
    );

    if (!assignment) { return res.status(500).send('Error finding assignment.'); }

    const courseDetails = await dbGet(req.db, 'SELECT * FROM courses WHERE id = ?', [courseId]);
    const nextAttemptNumber = currentAttempts + 1;

    // Record attempt
    await dbRun(req.db,
      'INSERT INTO course_attempts (assignment_id, course_id, user_id, attempt_number, score) VALUES (?, ?, ?, ?, ?)',
      [assignmentId, courseId, userId, nextAttemptNumber, finalScore]
    );

    if (finalScore >= QUIZ.PASSING_SCORE) {
      // Mark all pages as complete
      let totalPages = 0;
      if (courseDetails) {
        try {
          const content = JSON.parse(courseDetails.content);
          totalPages = (content.pages || content).length;
        } catch { /* ignore */ }
      }

      for (let i = 0; i < totalPages; i++) {
        const existing = await dbGet(req.db,
          'SELECT id FROM page_progress WHERE assignment_id = ? AND course_id = ? AND page_index = ?',
          [assignment.id, courseId, i]
        );

        if (!existing) {
          await dbRun(req.db,
            'INSERT INTO page_progress (assignment_id, course_id, user_id, page_index) VALUES (?, ?, ?, ?)',
            [assignment.id, courseId, userId, i]
          );
        }
      }

      // Update course_assignments
      await dbRun(req.db,
        `INSERT OR REPLACE INTO course_assignments (assignment_id, course_id, user_id, status, score, completed_at)
         VALUES (?, ?, ?, 'completed', ?, CURRENT_TIMESTAMP)`,
        [assignment.id, courseId, userId, finalScore]
      );

      // Update flow status
      await checkAndSetFlowStatus(req.dbAsync, assignment.id);
    } else {
      // Update score but keep status as in_progress
      await dbRun(req.db,
        `INSERT OR REPLACE INTO course_assignments (assignment_id, course_id, user_id, status, score)
         VALUES (?, ?, ?, 'in_progress', ?)`,
        [assignment.id, courseId, userId, finalScore]
      );
    }

    res.redirect(`/student/course/${courseId}?quizCompleted=true&score=${finalScore}`);
  } catch (err) {
    console.error('Error submitting quiz:', err);
    res.status(500).send('Error submitting quiz.');
  }
});

module.exports = router;
