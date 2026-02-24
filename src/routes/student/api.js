/**
 * Student API Routes
 * JSON API endpoints for course and assignment data
 */

const express = require('express');
const router = express.Router();
const { dbGet } = require('../../db/helpers');
const { ASSIGNMENT_STATUS } = require('../../constants');

// ==================== Get Course Attempts ====================
router.get('/course/:courseId/assignment/:assignmentId/attempts', async (req, res) => {
  const { courseId, assignmentId } = req.params;
  const userId = req.session.userId;

  try {
    if (!assignmentId || isNaN(assignmentId) || !courseId || isNaN(courseId)) {
      return res.status(400).json({ error: 'Invalid IDs' });
    }

    if (userId) {
      const assignment = await dbGet(req.db,
        'SELECT * FROM assignments WHERE id = ? AND user_id = ?',
        [assignmentId, userId]
      );
      if (!assignment) { return res.status(404).json({ error: 'Assignment not found' }); }
    } else {
      const assignment = await dbGet(req.db, 'SELECT * FROM assignments WHERE id = ?', [assignmentId]);
      if (!assignment) { return res.status(404).json({ error: 'Assignment not found' }); }
    }

    const [attempts, completion] = await Promise.all([
      dbGet(req.db,
        'SELECT COUNT(*) as count FROM course_attempts WHERE assignment_id = ? AND course_id = ?',
        [assignmentId, courseId]
      ),
      dbGet(req.db,
        'SELECT status FROM course_assignments WHERE assignment_id = ? AND course_id = ?',
        [assignmentId, courseId]
      )
    ]);

    res.json({
      attempts_used: attempts?.count || 0,
      course_completed: completion && completion.status === ASSIGNMENT_STATUS.COMPLETED
    });
  } catch (err) {
    console.error('Error fetching attempts:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== Get Guest Course Attempts ====================
router.get('/guest/course/:courseId/assignment/:assignmentId/attempts', async (req, res) => {
  const { courseId, assignmentId } = req.params;

  try {
    if (!assignmentId || isNaN(assignmentId) || !courseId || isNaN(courseId)) {
      return res.status(400).json({ error: 'Invalid IDs' });
    }

    const assignment = await dbGet(req.db, 'SELECT * FROM assignments WHERE id = ?', [assignmentId]);
    if (!assignment) { return res.status(404).json({ error: 'Assignment not found' }); }

    const [attempts, completion] = await Promise.all([
      dbGet(req.db,
        'SELECT COUNT(*) as count FROM course_attempts WHERE assignment_id = ? AND course_id = ?',
        [assignmentId, courseId]
      ),
      dbGet(req.db,
        'SELECT status FROM course_assignments WHERE assignment_id = ? AND course_id = ?',
        [assignmentId, courseId]
      )
    ]);

    res.json({
      attempts_used: attempts?.count || 0,
      course_completed: completion && completion.status === ASSIGNMENT_STATUS.COMPLETED
    });
  } catch (err) {
    console.error('Error fetching guest attempts:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
