/**
 * Compliance statistics module
 * Handles phishing campaign compliance reports
 */

const { generateDateFilterClause, buildStatsQuery } = require('./helpers');

/**
 * Get phishing campaign statistics
 * @param {Object} dbAsync - Async database client
 * @param {string} startDate - Start date filter
 * @param {string} endDate - End date filter
 * @returns {Promise<Object>} Phishing statistics
 */
async function getPhishingStats(dbAsync, startDate, endDate) {
  const campaignFilter = generateDateFilterClause(startDate, endDate, 'pc.scheduled_at');
  const andCampaignFilter = generateDateFilterClause(startDate, endDate, 'pc.scheduled_at', 'AND');

  const [
    campaignStats,
    campaignStatus,
    campaignPerformance,
    phishingTrend,
    userPhishingResults,
    templateUsage
  ] = await Promise.all([
    dbAsync.get(buildStatsQuery({
      select: [
        'COUNT(*) as total',
        "SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent",
        "SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) as scheduled",
        "SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft"
      ],
      from: 'phishing_campaigns pc',
      where: campaignFilter
    }).query, campaignFilter.params),

    dbAsync.all(buildStatsQuery({
      select: ['status', 'COUNT(*) as count'],
      from: 'phishing_campaigns pc',
      where: campaignFilter,
      groupBy: ['status']
    }).query, campaignFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'pc.id', 'pc.name', 'pc.status', 'pc.scheduled_at',
        'COUNT(pl.id) as sent_count',
        'COUNT(CASE WHEN pl.clicked_link = 1 THEN 1 END) as clicked_count',
        'COUNT(CASE WHEN pl.submitted_data = 1 THEN 1 END) as submitted_count',
        'COUNT(CASE WHEN pl.opened_email = 1 THEN 1 END) as opened_count',
        'ROUND(CASE WHEN COUNT(pl.id) > 0 THEN COUNT(CASE WHEN pl.clicked_link = 1 THEN 1 END) * 100.0 / COUNT(pl.id) ELSE 0 END, 2) as click_rate',
        'ROUND(CASE WHEN COUNT(pl.id) > 0 THEN COUNT(CASE WHEN pl.submitted_data = 1 THEN 1 END) * 100.0 / COUNT(pl.id) ELSE 0 END, 2) as submission_rate',
        '0 as open_rate',
        'GROUP_CONCAT(CASE WHEN pl.submitted_data = 1 THEN pl.submitted_username END, \', \') as usernames_submitted',
        'GROUP_CONCAT(CASE WHEN pl.submitted_data = 1 THEN pl.submitted_password END, \', \') as passwords_submitted'
      ],
      from: 'phishing_campaigns pc',
      joins: ['LEFT JOIN phishing_logs pl ON pc.id = pl.campaign_id'],
      where: campaignFilter,
      groupBy: ['pc.id', 'pc.name', 'pc.status', 'pc.scheduled_at'],
      orderBy: ['sent_count DESC']
    }).query, campaignFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'DATE(pc.scheduled_at) as date',
        'COUNT(*) as new_campaigns',
        'SUM(CASE WHEN pc.status = \'sent\' THEN 1 ELSE 0 END) as sent_count'
      ],
      from: 'phishing_campaigns pc',
      where: {
        sqlClause: `WHERE pc.scheduled_at IS NOT NULL ${andCampaignFilter.sqlClause}`,
        params: andCampaignFilter.params
      },
      groupBy: ['DATE(pc.scheduled_at)'],
      orderBy: ['date DESC'],
      limit: 30
    }).query, andCampaignFilter.params),

    dbAsync.all(`
      SELECT
        u.id, u.full_name, u.email,
        COUNT(pl.id) as campaigns_participated,
        COUNT(CASE WHEN pl.opened_email = 1 THEN 1 END) as opened_count,
        COUNT(CASE WHEN pl.clicked_link = 1 THEN 1 END) as clicked_count,
        COUNT(CASE WHEN pl.submitted_data = 1 THEN 1 END) as submitted_count,
        0 as open_rate,
        ROUND(CASE WHEN COUNT(pl.id) > 0 THEN COUNT(CASE WHEN pl.clicked_link = 1 THEN 1 END) * 100.0 / COUNT(pl.id) ELSE 0 END, 2) as click_rate,
        ROUND(CASE WHEN COUNT(pl.id) > 0 THEN COUNT(CASE WHEN pl.submitted_data = 1 THEN 1 END) * 100.0 / COUNT(pl.id) ELSE 0 END, 2) as submission_rate,
        GROUP_CONCAT(CASE WHEN pl.submitted_data = 1 THEN pl.submitted_username END, ', ') as usernames_submitted,
        GROUP_CONCAT(CASE WHEN pl.submitted_data = 1 THEN pl.submitted_password END, ', ') as passwords_submitted
      FROM users u
      LEFT JOIN phishing_logs pl ON u.id = pl.user_id
      LEFT JOIN phishing_campaigns pc ON pl.campaign_id = pc.id
      WHERE pc.id IS NOT NULL ${andCampaignFilter.sqlClause}
      GROUP BY u.id, u.full_name, u.email
      HAVING campaigns_participated > 0
      ORDER BY submitted_count DESC
    `, andCampaignFilter.params),

    dbAsync.all(buildStatsQuery({
      select: [
        'et.name as email_template_name',
        'pt.name as page_template_name',
        'COUNT(pc.id) as usage_count'
      ],
      from: 'phishing_campaigns pc',
      joins: [
        'LEFT JOIN email_templates et ON pc.email_template_id = et.id',
        'LEFT JOIN page_templates pt ON pc.page_template_id = pt.id'
      ],
      where: campaignFilter,
      groupBy: ['et.name', 'pt.name'],
      orderBy: ['usage_count DESC']
    }).query, campaignFilter.params)
  ]);

  return {
    campaignStats,
    campaignStatus,
    campaignPerformance,
    phishingTrend,
    userPhishingResults,
    templateUsage
  };
}

module.exports = {
  getPhishingStats
};
