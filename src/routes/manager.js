const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { dbGet, dbAll, dbRun } = require('../db/helpers');

// Dashboard
router.get('/', async (req, res) => {
  try {
    const [flows, campaigns, courses, emailTemplates, pageTemplates, students] = await Promise.all([
      dbAll('SELECT * FROM flows'),
      dbAll('SELECT c.*, et.name as email_template_name, pt.name as page_template_name FROM phishing_campaigns c LEFT JOIN email_templates et ON et.id = c.email_template_id LEFT JOIN page_templates pt ON pt.id = c.page_template_id'),
      dbAll('SELECT id, title FROM courses WHERE is_active = 1'),
      dbAll('SELECT id, name, sender_domain, sender_email, sender_name FROM email_templates'),
      dbAll('SELECT * FROM page_templates'),
      dbAll(req.db, "SELECT id, full_name, email FROM users WHERE role = 'student'"),
    ]);

    res.render('manager/dashboard', {
      user: req.session,
      flows: flows || [],
      campaigns: campaigns || [],
      courses: courses || [],
      emailTemplates: emailTemplates || [],
      pageTemplates: pageTemplates || [],
      students: students || []
    });
  } catch (err) {
    console.error('Error loading manager dashboard:', err);
    res.status(500).send('Error loading data.');
  }
});

// Create Flow
router.post('/flows/create', async (req, res) => {
  const { name, course_id } = req.body;
  try {
    const result = await dbRun(req.db, 'INSERT INTO flows (name) VALUES (?)', [name]);
    const flowId = result.lastID;
    if (course_id) {
      await dbRun(req.db, 'INSERT INTO flow_courses (flow_id, course_id) VALUES (?, ?)', [flowId, course_id]);
    }
    res.redirect('/manager');
  } catch (err) {
    console.error('Error creating flow:', err);
    res.status(500).send('Error creating flow.');
  }
});

// Mass Create Flows
router.post('/flows/mass-create', async (req, res) => {
  const { flow_name, students, courses } = req.body;
  
  if (!flow_name || !students || !courses) {
    return res.status(400).send('Flow name, students and courses must be provided.');
  }

  const studentIds = Array.isArray(students) ? students : [students];
  const courseIds = Array.isArray(courses) ? courses : [courses];
  const mailer = require('./../mailer');

  try {
    await dbRun(req.db, 'BEGIN TRANSACTION');

    // Create one flow with the given name
    const flowResult = await dbRun(req.db, 'INSERT INTO flows (name) VALUES (?)', [flow_name]);
    const flowId = flowResult.lastID;

    // Assign courses to the flow
    for (const courseId of courseIds) {
      await dbRun(req.db, 'INSERT INTO flow_courses (flow_id, course_id) VALUES (?, ?)', [flowId, courseId]);
    }

    // Assign students to the flow
    const assignments = [];
    for (const studentId of studentIds) {
      const guestToken = uuidv4();
      const assignmentResult = await dbRun(req.db, 'INSERT INTO assignments (flow_id, user_id, guest_token) VALUES (?, ?, ?)', [flowId, studentId, guestToken]);
      assignments.push({
        studentId,
        assignmentId: assignmentResult.lastID
      });
    }

    // Get courses info for email
    const placeholders = courseIds.map(() => '?').join(',');
    const coursesInfo = await dbAll(req.db, `SELECT id, title FROM courses WHERE id IN (${placeholders}) ORDER BY title`, courseIds);

    // Send emails to students
    for (const assignment of assignments) {
      const user = await dbGet(req.db, 'SELECT email, full_name FROM users WHERE id = ?', [assignment.studentId]);
      if (user) {
        const coursesWithAssignment = coursesInfo.map(course => ({...course, assignment_id: assignment.assignmentId}));
        const assignmentDetails = await dbGet(req.db, 'SELECT guest_token FROM assignments WHERE id = ?', [assignment.assignmentId]);
        coursesWithAssignment.forEach(course => {
          course.guest_token = assignmentDetails.guest_token;
        });
        mailer.sendMassCourseAssignmentEmail(user.email, user.full_name, coursesWithAssignment);
      }
    }

    await dbRun(req.db, 'COMMIT');
    res.redirect('/manager');

  } catch (err) {
    console.error('Error during mass flow creation:', err);
    await dbRun(req.db, 'ROLLBACK');
    res.status(500).send('An error occurred during the flow creation process.');
  }
});

// --- Flow Management ---
router.get('/flows/edit/:id', async (req, res) => {
  const flowId = req.params.id;

  try {
    const [flow, flowUsers, otherUsers, courses] = await Promise.all([
      dbGet(req.db, 'SELECT * FROM flows WHERE id = ?', [flowId]),
      dbAll(req.db, `
                SELECT a.user_id, a.guest_token, u.full_name, u.email
                FROM assignments a JOIN users u ON u.id = a.user_id
                WHERE a.flow_id = ?`, [flowId]),
      dbAll(req.db, `
                SELECT id, full_name, email FROM users
                WHERE role = 'student' AND id NOT IN (SELECT user_id FROM assignments WHERE flow_id = ?)`, [flowId]),
      dbAll(req.db, `
                SELECT c.id, c.title, c.access_token
                FROM courses c
                JOIN flow_courses fc ON c.id = fc.course_id
                WHERE fc.flow_id = ?`, [flowId])
    ]);

    if (!flow) {return res.status(404).send('Flow not found');}

    res.render('manager/edit-flow', {
      user: req.session,
      flow,
      courses: courses || [],
      flowUsers,
      otherUsers,
      BASE_URL: process.env.BASE_URL || `https://${process.env.HOSTNAME || 'localhost'}:${process.env.HTTPSPORT || 443}`
    });
  } catch (err) {
    console.error('Error loading flow data:', err);
    res.status(500).send('Error loading flow data.');
  }
});

// Mass Assign Courses to Students
router.get('/assign-courses', async (req, res) => {
  try {
    const [students, courses] = await Promise.all([
      dbAll(req.db, "SELECT id, full_name, email FROM users WHERE role = 'student'"),
      dbAll(req.db, 'SELECT id, title FROM courses WHERE is_active = 1')
    ]);

    res.render('manager/assign-courses', {
      user: req.session,
      students: students || [],
      courses: courses || []
    });
  } catch (err) {
    console.error('Error loading data for course assignment:', err);
    res.status(500).send('Error loading data.');
  }
});

// Assign multiple courses to multiple students
router.post('/assign-courses', async (req, res) => {
  const { students, courses } = req.body;
  if (!students || !courses) {
    return res.status(400).send('Students and courses must be selected.');
  }

  const studentIds = Array.isArray(students) ? students : [students];
  const courseIds = Array.isArray(courses) ? courses : [courses];
  const mailer = require('./../mailer');

  try {
    await dbRun(req.db, 'BEGIN TRANSACTION');

    const flowName = `Mass_Assignment_${new Date().getTime()}`;
    const flowResult = await dbRun(req.db, 'INSERT INTO flows (name) VALUES (?)', [flowName]);
    const flowId = flowResult.lastID;

    for (const courseId of courseIds) {
      await dbRun(req.db, 'INSERT INTO flow_courses (flow_id, course_id) VALUES (?, ?)', [flowId, courseId]);
    }

    const assignments = [];
    for (const studentId of studentIds) {
      const guestToken = uuidv4();
      const assignmentResult = await dbRun(req.db, 'INSERT INTO assignments (flow_id, user_id, guest_token) VALUES (?, ?, ?)', [flowId, studentId, guestToken]);
      assignments.push({
        studentId,
        assignmentId: assignmentResult.lastID
      });
    }

    const placeholders = courseIds.map(() => '?').join(',');
    const coursesInfo = await dbAll(req.db, `SELECT id, title FROM courses WHERE id IN (${placeholders}) ORDER BY title`, courseIds);

    for (const assignment of assignments) {
      const user = await dbGet(req.db, 'SELECT email, full_name FROM users WHERE id = ?', [assignment.studentId]);
      if (user) {
        const coursesWithAssignment = coursesInfo.map(course => ({...course, assignment_id: assignment.assignmentId}));
        const assignmentDetails = await dbGet(req.db, 'SELECT guest_token FROM assignments WHERE id = ?', [assignment.assignmentId]);
        coursesWithAssignment.forEach(course => {
          course.guest_token = assignmentDetails.guest_token;
        });
        mailer.sendMassCourseAssignmentEmail(user.email, user.full_name, coursesWithAssignment);
      }
    }

    await dbRun(req.db, 'COMMIT');
    res.redirect('/manager');

  } catch (err) {
    console.error('Error during mass assignment:', err);
    await dbRun(req.db, 'ROLLBACK');
    res.status(500).send('An error occurred during the assignment process.');
  }
});

// Add users to flow
router.post('/flows/edit/:id/add-users', async (req, res) => {
  const flowId = req.params.id;
  let { users } = req.body;

  if (!users) {return res.redirect('/manager/flows/edit/' + flowId);}
  if (!Array.isArray(users)) {users = [users];}

  try {
    await dbRun(req.db, 'BEGIN TRANSACTION');
    for (const userId of users) {
      const guestToken = uuidv4();
      await dbRun(req.db, 'INSERT INTO assignments (flow_id, user_id, guest_token) VALUES (?, ?, ?)', [flowId, userId, guestToken]);
    }
    await dbRun(req.db, 'COMMIT');
    res.redirect('/manager/flows/edit/' + flowId);
  } catch (err) {
    console.error(`Could not assign users to flow ${flowId}:`, err);
    await dbRun(req.db, 'ROLLBACK');
    res.status(500).send('Error assigning users to flow.');
  }
});

// Remove user from flow
router.post('/flows/edit/:id/remove-user/:userId', async (req, res) => {
  const { id: flowId, userId } = req.params;
  try {
    await dbRun(req.db, 'DELETE FROM assignments WHERE flow_id = ? AND user_id = ?', [flowId, userId]);
    res.redirect('/manager/flows/edit/' + flowId);
  } catch (err) {
    console.error(`Error removing user ${userId} from flow ${flowId}:`, err);
    res.status(500).send('Error removing user from flow.');
  }
});


// Create Campaign
router.post('/phishing/create', async (req, res) => {
  const { name, flow_id, email_template_id, page_template_id } = req.body;

  try {
    await dbRun(req.db,
      "INSERT INTO phishing_campaigns (name, flow_id, email_template_id, page_template_id, status) VALUES (?, ?, ?, ?, 'draft')",
      [name, flow_id, email_template_id, page_template_id]
    );
    res.redirect('/manager');
  } catch (err) {
    console.error('Error creating campaign:', err);
    res.status(500).send('Error creating campaign.');
  }
});

// Launch Campaign (schedule)
router.post('/phishing/launch/:id', async (req, res) => {
  const campaignId = req.params.id;
  const scheduledTime = new Date(new Date().getTime() + 60000).toISOString();

  try {
    await dbRun(req.db, "UPDATE phishing_campaigns SET status = 'scheduled', scheduled_at = ? WHERE id = ?", [scheduledTime, campaignId]);
    res.redirect('/manager');
  } catch (err) {
    console.error('Error launching campaign:', err);
    res.status(500).send('Error launching campaign.');
  }
});

// Campaign Report
router.get('/campaigns/:id/report', async (req, res) => {
  const campaignId = req.params.id;

  try {
    const [campaign, logs] = await Promise.all([
      dbGet(req.db, 'SELECT * FROM phishing_campaigns WHERE id = ?', [campaignId]),
      dbAll(req.db, 'SELECT * FROM phishing_logs WHERE campaign_id = ?', [campaignId]),
    ]);

    if (!campaign) {return res.status(404).send('Campaign not found');}

    const total = logs.length;
    const clicked = logs.filter(l => l.clicked_link).length;
    const submitted = logs.filter(l => l.submitted_data).length;

    const stats = {
      total,
      clicked,
      submitted,
      clicked_percent: total > 0 ? ((clicked / total) * 100).toFixed(1) : 0,
      submitted_percent: total > 0 ? ((submitted / total) * 100).toFixed(1) : 0,
    };

    res.render('manager/campaign-report', {
      user: req.session,
      campaign,
      logs,
      stats
    });
  } catch (err) {
    console.error('Error loading campaign report:', err);
    res.status(500).send('Error loading report.');
  }
});

// Delete Flow
router.post('/flows/delete/:id', async (req, res) => {
  const flowId = req.params.id;

  try {
    await dbRun(req.db, 'BEGIN TRANSACTION');
    await dbRun(req.db, 'DELETE FROM flow_courses WHERE flow_id = ?', [flowId]);
    await dbRun(req.db, 'DELETE FROM assignments WHERE flow_id = ?', [flowId]);
    await dbRun(req.db, 'DELETE FROM flows WHERE id = ?', [flowId]);
    await dbRun(req.db, 'COMMIT');
    res.redirect('/manager');
  } catch (err) {
    await dbRun(req.db, 'ROLLBACK');
    console.error('Error deleting flow:', err);
    res.status(500).send('Error deleting flow.');
  }
});

// Delete Campaign
router.post('/campaigns/delete/:id', async (req, res) => {
  const campaignId = req.params.id;

  try {
    await dbRun(req.db, 'BEGIN TRANSACTION');
    await dbRun(req.db, 'DELETE FROM phishing_logs WHERE campaign_id = ?', [campaignId]);
    await dbRun(req.db, 'DELETE FROM phishing_campaigns WHERE id = ?', [campaignId]);
    await dbRun(req.db, 'COMMIT');
    res.redirect('/manager');
  } catch (err) {
    await dbRun(req.db, 'ROLLBACK');
    console.error('Error deleting campaign:', err);
    res.status(500).send('Error deleting campaign.');
  }
});

module.exports = router;
