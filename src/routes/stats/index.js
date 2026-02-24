/**
 * Stats Router Module
 * Main entry point for statistics and reporting endpoints
 * Refactored from monolithic stats.js (1154 lines) into modular architecture
 */

const express = require('express');
const router = express.Router();

// Import statistics modules
const {
  getDetailedStats,
  getUserStats,
  getSingleUserStats,
  getCourseStats,
  getAllUsersDetailedStats
} = require('./academic');

const { getPhishingStats } = require('./compliance');

const {
  getEnhancedFlowStats,
  getSingleFlowStats
} = require('./activity');

const { exportToExcel } = require('./export');

/**
 * GET /stats/export
 * Export statistics to Excel file
 */
router.get('/export', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const { workbook, filename } = await exportToExcel(req.dbAsync, startDate, endDate);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Error exporting statistics:', err);
    res.status(500).send('Error exporting statistics.');
  }
});

/**
 * GET /stats
 * Main statistics dashboard (admin and manager only)
 */
router.get('/', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const stats = await getDetailedStats(req.dbAsync, startDate, endDate);

    res.render('stats/dashboard', {
      user: req.session,
      stats,
      title: 'Статистика системы',
      startDate: startDate || '',
      endDate: endDate || ''
    });
  } catch (err) {
    console.error('Error loading statistics dashboard:', err);
    res.status(500).send('Error loading statistics data.');
  }
});

/**
 * GET /stats/users
 * User statistics
 */
router.get('/users', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const stats = await getUserStats(req.dbAsync, startDate, endDate);

    res.render('stats/users', {
      user: req.session,
      stats,
      title: 'Статистика пользователей',
      startDate: startDate || '',
      endDate: endDate || ''
    });
  } catch (err) {
    console.error('Error loading user statistics:', err);
    res.status(500).send('Error loading user statistics.');
  }
});

/**
 * GET /stats/users/:id
 * Detailed statistics for a single user
 */
router.get('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;
    const stats = await getSingleUserStats(req.dbAsync, id, startDate, endDate);

    if (!stats) {
      return res.status(404).send('User not found.');
    }

    res.render('stats/user-details', {
      user: req.session,
      stats,
      title: `Детальная статистика: ${stats.user.full_name}`,
      startDate: startDate || '',
      endDate: endDate || ''
    });
  } catch (err) {
    console.error('Error loading single user statistics:', err);
    res.status(500).send('Error loading user statistics.');
  }
});

/**
 * GET /stats/courses
 * Course statistics
 */
router.get('/courses', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const stats = await getCourseStats(req.dbAsync, startDate, endDate);

    res.render('stats/courses', {
      user: req.session,
      stats,
      title: 'Статистика курсов',
      startDate: startDate || '',
      endDate: endDate || ''
    });
  } catch (err) {
    console.error('Error loading course statistics:', err);
    res.status(500).send('Error loading course statistics.');
  }
});

/**
 * GET /stats/phishing
 * Phishing campaign statistics
 */
router.get('/phishing', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const stats = await getPhishingStats(req.dbAsync, startDate, endDate);

    res.render('stats/phishing', {
      user: req.session,
      stats,
      title: 'Статистика фишинговых кампаний',
      startDate: startDate || '',
      endDate: endDate || ''
    });
  } catch (err) {
    console.error('Error loading phishing statistics:', err);
    res.status(500).send('Error loading phishing statistics.');
  }
});

/**
 * GET /stats/flows
 * Flow statistics
 */
router.get('/flows', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const stats = await getEnhancedFlowStats(req.dbAsync, startDate, endDate);

    res.render('stats/flows', {
      user: req.session,
      stats: { flowStats: stats },
      title: 'Статистика потоков',
      startDate: startDate || '',
      endDate: endDate || ''
    });
  } catch (err) {
    console.error('Error loading flow statistics:', err);
    res.status(500).send('Error loading flow statistics.');
  }
});

/**
 * GET /stats/flows/:id
 * Detailed statistics for a single flow
 */
router.get('/flows/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;
    const stats = await getSingleFlowStats(req.dbAsync, id, startDate, endDate);

    if (!stats) {
      return res.status(404).send('Flow not found.');
    }

    res.render('stats/flow-details', {
      user: req.session,
      stats,
      title: `Детальная статистика потока: ${stats.flow.name}`,
      startDate: startDate || '',
      endDate: endDate || ''
    });
  } catch (err) {
    console.error('Error loading single flow statistics:', err);
    res.status(500).send('Error loading flow statistics.');
  }
});

// Export router as default for direct use in app.js
module.exports = router;

// Also export functions for external use if needed
module.exports.getDetailedStats = getDetailedStats;
module.exports.getUserStats = getUserStats;
module.exports.getSingleUserStats = getSingleUserStats;
module.exports.getCourseStats = getCourseStats;
module.exports.getAllUsersDetailedStats = getAllUsersDetailedStats;
module.exports.getPhishingStats = getPhishingStats;
module.exports.getEnhancedFlowStats = getEnhancedFlowStats;
module.exports.getSingleFlowStats = getSingleFlowStats;
module.exports.exportToExcel = exportToExcel;
