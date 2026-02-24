const express = require('express');
const router = express.Router();
const { dbGet, dbRun } = require('../db/helpers');

// 1. User clicks a phishing link (GET)
router.get('/track', async (req, res) => {
  const { c, u } = req.query;

  if (!c || !u) {return res.status(400).send('Bad Request');}

  try {
    await dbRun(req.db, 'UPDATE phishing_logs SET clicked_link = 1, clicked_at = CURRENT_TIMESTAMP WHERE campaign_id = ? AND user_id = ?', [c, u]);

    const campaign = await dbGet(req.db, 'SELECT page_template_id FROM phishing_campaigns WHERE id = ?', [c]);
    if (!campaign) {return res.status(404).send('Campaign not found');}

    const pageTemplate = await dbGet(req.db, 'SELECT html FROM page_templates WHERE id = ?', [campaign.page_template_id]);
    if (!pageTemplate) {return res.status(500).send('Landing page template not found');}

    // --- CSRF TOKEN GENERATION ---
    const csrfToken = req.csrfToken();
    // ---------------------------

    // Заменяем плейсхолдеры в HTML на реальные ID
    let html = pageTemplate.html;
    html = html.replace(/{{CAMPAIGN_ID}}/g, c);
    html = html.replace(/{{USER_ID}}/g, u);

    // Убеждаемся, что в форме есть место для CSRF токена, если его забыли в шаблоне
    if (!html.includes('name="_csrf"')) {
      html = html.replace('</form>', '<input type="hidden" name="_csrf" value="{{CSRF_TOKEN}}"></form>');
    }
    html = html.replace(/{{CSRF_TOKEN}}/g, csrfToken);

    res.send(html);

  } catch (err) {
    console.error('Phishing track error:', err);
    res.status(500).send('An error occurred.');
  }
});

// 2. User submits data (POST)
router.post('/submit', async (req, res) => {
  const { c, u, username, password } = req.body;

  try {
    await dbRun(req.db, 'UPDATE phishing_logs SET submitted_data = 1, submitted_at = CURRENT_TIMESTAMP, submitted_username = ?, submitted_password = ? WHERE campaign_id = ? AND user_id = ?', [username, password, c, u]);
    res.redirect('/phishing-caught');
  } catch (err) {
    console.error('Phishing submission error:', err);
    res.redirect('/phishing-caught');
  }
});

// 3. Email open tracking (GET) - DEPRECATED
// NOTE: This route is kept for backward compatibility but not used with pure base64 images
router.get('/tracker', async (req, res) => {
  const { c, u } = req.query;

  if (!c || !u) {
    const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Content-Length': pixel.length,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    res.end(pixel);
    return;
  }

  try {
    await dbRun(req.db, 'UPDATE phishing_logs SET opened_email = 1, opened_at = CURRENT_TIMESTAMP WHERE campaign_id = ? AND user_id = ?', [c, u]);

    const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Content-Length': pixel.length,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    res.end(pixel);

  } catch (err) {
    console.error('Phishing email open tracking error:', err);

    const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Content-Length': pixel.length,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    res.end(pixel);
  }
});

module.exports = router;
