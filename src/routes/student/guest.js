/**
 * Student Guest Routes
 * Handles guest access to courses and quizzes via token-based authentication
 */

const express = require('express');
const router = express.Router();
const { dbGet, dbAll, dbRun } = require('../../db/helpers');
const {
  parseCourseContent,
  checkMaxAttempts,
  getCourseAssignmentStatus,
} = require('../../helpers/studentHelpers');
const { QUIZ } = require('../../constants');

// ==================== Guest Course Access ====================
router.get('/course', async (req, res) => {
  const { assignment_id, course_id } = req.query;

  try {
    const assignment = await dbGet(req.db, 'SELECT * FROM assignments WHERE id = ?', [assignment_id]);
    if (!assignment) { return res.status(404).send('Invalid link'); }

    const course = await dbGet(req.db, 'SELECT * FROM courses WHERE id = ?', [course_id]);
    if (!course) { return res.status(404).send('Invalid link'); }

    parseCourseContent(course);

    const [quiz, pageProgress] = await Promise.all([
      dbGet(req.db, 'SELECT id FROM quizzes WHERE course_id = ?', [course_id]),
      dbAll(req.db, 'SELECT page_index FROM page_progress WHERE assignment_id = ? AND course_id = ?', [assignment_id, course_id])
    ]);

    if (quiz) {
      const { isBlocked } = await checkMaxAttempts(req.dbAsync, assignment_id, course_id, course.max_attempts);

      if (isBlocked) {
        return res.status(403).render('student/course-view', {
          user: req.session,
          course,
          assignment,
          quiz: null,
          hasQuiz: true,
          isGuest: true,
          quizCompleted: false,
          quizScore: null,
          assignmentScore: null,
          completedPages: pageProgress.map(r => r.page_index),
          maxAttemptsReached: true
        });
      }
    }

    const { score, isCompleted } = await getCourseAssignmentStatus(req.dbAsync, assignment_id, course_id);

    res.render('student/course-view', {
      user: null,
      course,
      assignment,
      quiz,
      hasQuiz: !!quiz,
      isGuest: true,
      quizCompleted: req.query.quizCompleted === 'true',
      quizScore: req.query.score ? parseInt(req.query.score) : null,
      assignmentScore: score,
      completedPages: pageProgress.map(r => r.page_index),
      isCourseCompleted: isCompleted
    });
  } catch (err) {
    console.error('Error loading guest course:', err);
    res.status(500).send('Error loading course.');
  }
});

// ==================== Guest Quiz Access ====================
router.get('/quiz', async (req, res) => {
  const { token, course_id: queryCourseId } = req.query;

  try {
    const assignment = await dbGet(req.db, 'SELECT * FROM assignments WHERE guest_token = ?', [token]);
    if (!assignment) { return res.status(404).send('Invalid link'); }

    let resolved_course_id = queryCourseId;

    if (!resolved_course_id) {
      const flowCourse = await dbGet(req.db,
        'SELECT course_id FROM flow_courses WHERE flow_id = ? LIMIT 1',
        [assignment.flow_id]
      );
      if (!flowCourse) { return res.status(404).send('No courses in this flow'); }
      resolved_course_id = flowCourse.course_id;
    }

    const course = await dbGet(req.db, 'SELECT * FROM courses WHERE id = ?', [resolved_course_id]);
    const quiz = await dbGet(req.db, 'SELECT * FROM quizzes WHERE course_id = ?', [resolved_course_id]);

    if (!course || !quiz) { return res.status(404).send('Course or quiz not found.'); }

    const { isBlocked } = await checkMaxAttempts(req.dbAsync, assignment.id, resolved_course_id, course.max_attempts);

    if (isBlocked) {
      return res.status(403).send('Max attempts reached.');
    }

    const questions = await dbAll(req.db, 'SELECT * FROM questions WHERE quiz_id = ? ORDER BY id', [quiz.id]);

    quiz.questions = await Promise.all(questions.map(async q => {
      q.answers = await dbAll(req.db, 'SELECT id, text FROM answers WHERE question_id = ?', [q.id]);
      return q;
    }));

    res.render('student/quiz-view', {
      user: null,
      course,
      quiz,
      assignment,
      assignment_id: assignment.id,
      isGuest: true
    });
  } catch (err) {
    console.error('Error loading guest quiz:', err);
    res.status(500).send('Error loading quiz.');
  }
});

// ==================== Guest Quiz Submission ====================
router.post('/quiz/submit', async (req, res) => {
  const { course_id, assignment_id, answers: studentAnswers } = req.body;

  try {
    const course = await dbGet(req.db, 'SELECT max_attempts FROM courses WHERE id = ?', [course_id]);
    if (!course) { return res.status(404).send('Course not found'); }

    const { isBlocked, currentAttempts } = await checkMaxAttempts(req.dbAsync, assignment_id, course_id, course.max_attempts);

    if (isBlocked) {
      return res.status(403).send('Max attempts reached.');
    }

    const finalScore = await require('../helpers/studentHelpers').calculateQuizScore(req.dbAsync, course_id, studentAnswers);
    const assignment = await dbGet(req.db, 'SELECT * FROM assignments WHERE id = ?', [assignment_id]);

    const nextAttemptNumber = currentAttempts + 1;
    await dbRun(req.db,
      'INSERT INTO course_attempts (assignment_id, course_id, user_id, attempt_number, score) VALUES (?, ?, ?, ?, ?)',
      [assignment_id, course_id, assignment.user_id, nextAttemptNumber, finalScore]
    );

    if (finalScore >= QUIZ.PASSING_SCORE) {
      const courseDetails = await dbGet(req.db, 'SELECT * FROM courses WHERE id = ?', [course_id]);
      let totalPages = 0;

      try {
        const content = JSON.parse(courseDetails.content);
        totalPages = (content.pages || content).length;
      } catch {
        console.warn('Failed to parse course content:');
      }

      for (let i = 0; i < totalPages; i++) {
        try {
          await dbRun(req.db,
            'INSERT INTO page_progress (assignment_id, course_id, user_id, page_index) VALUES (?, ?, ?, ?)',
            [assignment_id, course_id, assignment.user_id, i]
          );
        } catch {
          // Ignore duplicate page progress entries
        }
      }

      await dbRun(req.db,
        `INSERT OR REPLACE INTO course_assignments (assignment_id, course_id, user_id, status, score, completed_at)
         VALUES (?, ?, ?, 'completed', ?, CURRENT_TIMESTAMP)`,
        [assignment_id, course_id, assignment.user_id, finalScore]
      );

      const { checkAndSetFlowStatus } = require('../helpers/studentHelpers');
      await checkAndSetFlowStatus(req.dbAsync, assignment_id);
    } else {
      await dbRun(req.db,
        `INSERT OR REPLACE INTO course_assignments (assignment_id, course_id, user_id, status, score)
         VALUES (?, ?, ?, 'in_progress', ?)`,
        [assignment_id, course_id, assignment.user_id, finalScore]
      );
    }

    res.redirect(`/student/guest/course?assignment_id=${assignment_id}&course_id=${course_id}&quizCompleted=true&score=${finalScore}`);
  } catch (err) {
    console.error('Error submitting guest quiz:', err);
    res.status(500).send('Error submitting quiz.');
  }
});

// ==================== Guest Page Progress ====================
router.post('/course/:id/page/:pageIndex/complete', async (req, res) => {
  const { id: courseId, pageIndex } = req.params;
  const { assignment_id } = req.body;

  try {
    const assignment = await dbGet(req.db, 'SELECT * FROM assignments WHERE id = ?', [assignment_id]);
    if (!assignment) { return res.status(404).send('Invalid assignment'); }

    const existingProgress = await dbGet(req.db,
      'SELECT id FROM page_progress WHERE assignment_id = ? AND course_id = ? AND page_index = ?',
      [assignment_id, courseId, pageIndex]
    );

    if (!existingProgress) {
      await dbRun(req.db,
        'INSERT INTO page_progress (assignment_id, course_id, user_id, page_index) VALUES (?, ?, ?, ?)',
        [assignment_id, courseId, assignment.user_id, pageIndex]
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Error marking guest page as complete:', err);
    res.json({ success: false });
  }
});

module.exports = router;
