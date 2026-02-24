/**
 * CourseController - Handle course-related HTTP requests
 */

const CourseService = require('../services/CourseService');

class CourseController {
  /**
   * Get dashboard data
   */
  static async dashboard(req, res) {
    try {
      // Note: getDetailedStats should be updated for new DB schema
      const { getDetailedStats } = require('../routes/stats');
      const stats = await getDetailedStats(req.dbAsync);

      res.render('admin/dashboard', {
        user: req.session,
        stats,
        latestUsers: stats.latestUsers,
        courses: stats.latestCourses
      });
    } catch (err) {
      console.error('Dashboard Error:', err);
      res.status(500).send('Error loading dashboard data.');
    }
  }

  /**
   * Show create course form
   */
  static showCreateForm(req, res) {
    res.render('admin/create-course', { user: req.session });
  }

  /**
   * Create a new course
   */
  static async create(req, res) {
    try {
      const { title, description, content, max_attempts } = req.body;

      await CourseService.create(req.dbAsync, {
        title,
        description,
        content,
        max_attempts
      });

      res.redirect('/admin');
    } catch (err) {
      console.error('Course creation error:', err);
      res.status(500).send('Error creating course.');
    }
  }

  /**
   * Show edit course form
   */
  static async showEditForm(req, res) {
    try {
      const courseId = req.params.id;
      const course = await CourseService.getWithQuiz(req.dbAsync, courseId);

      if (!course) {
        return res.status(404).send('Курс не найден');
      }

      res.render('admin/edit-course', {
        course,
        quiz: course.quiz,
        user: req.session
      });
    } catch (err) {
      console.error('Error loading course for editing:', err);
      res.status(500).send('Ошибка при загрузке данных курса.');
    }
  }

  /**
   * Update course
   */
  static async update(req, res) {
    try {
      const courseId = req.params.id;
      const { title, description, content, is_active, quiz_data, max_attempts } = req.body;

      await CourseService.update(req.dbAsync, courseId, {
        title,
        description,
        content,
        is_active,
        max_attempts
      });

      // Handle quiz update if provided
      if (quiz_data) {
        const quiz = JSON.parse(quiz_data);
        await CourseService.updateQuiz(req.dbAsync, quiz);
      }

      res.redirect(`/admin/courses/edit/${courseId}`);
    } catch (err) {
      console.error('Course/Quiz Update Error:', err);
      res.status(500).send('Error updating course or quiz.');
    }
  }

  /**
   * Delete course
   */
  static async delete(req, res) {
    try {
      const courseId = req.params.id;
      await CourseService.delete(req.dbAsync, courseId);
      res.redirect('/admin');
    } catch (err) {
      console.error('Course deletion error:', err);
      res.status(500).send('Ошибка при удалении курса.');
    }
  }

  /**
   * Get course report
   */
  static async getReport(req, res) {
    try {
      const courseId = req.params.id;
      const reportData = await CourseService.getReport(req.dbAsync, courseId);

      if (!reportData) {
        return res.status(404).send('Курс не найден');
      }

      res.render('admin/course-report', {
        user: req.session,
        course: reportData.course,
        assignments: reportData.assignments,
        stats: reportData.stats
      });
    } catch (err) {
      console.error('Error loading course report:', err);
      res.status(500).send('Error loading report.');
    }
  }

  /**
   * Export courses to JSON
   */
  static async export(req, res) {
    try {
      const courses = await CourseService.exportAll(req.dbAsync);

      res.setHeader('Content-disposition', 'attachment; filename=courses-export.json');
      res.setHeader('Content-type', 'application/json');
      res.send(JSON.stringify({
        export_date: new Date().toISOString(),
        courses
      }, null, 2));
    } catch (err) {
      console.error('Course export error:', err);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Import courses from JSON
   */
  static async import(req, res) {
    try {
      if (!req.file) {
        return res.status(400).send('Файл не был загружен');
      }

      const fs = require('fs');
      const content = await fs.promises.readFile(req.file.path, 'utf8');
      const importData = JSON.parse(content);

      await CourseService.import(req.dbAsync, importData);

      // Clean up temp file
      await fs.promises.unlink(req.file.path).catch(() => {});

      res.redirect('/admin');
    } catch (err) {
      console.error('Course import error:', err);

      // Clean up temp file on error
      const fs = require('fs');
      await fs.promises.unlink(req.file.path).catch(() => {});

      res.status(500).send(`Error during import: ${err.message}`);
    }
  }

  /**
   * Create quiz for course
   */
  static async createQuiz(req, res) {
    try {
      await req.dbAsync.run(
        'INSERT INTO quizzes (course_id, title) VALUES (?, ?)',
        [req.params.id, 'New Quiz']
      );
      res.redirect(`/admin/courses/edit/${req.params.id}`);
    } catch (err) {
      console.error(err);
      res.status(500).send('Failed to create quiz.');
    }
  }
}

module.exports = CourseController;
