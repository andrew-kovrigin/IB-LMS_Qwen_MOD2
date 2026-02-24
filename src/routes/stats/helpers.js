/**
 * Helper functions for stats module
 * Common utilities used across all stats submodules
 */

/**
 * Generate SQL WHERE clause for date filtering
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @param {string} dateColumn - Column name to filter
 * @param {string} prefix - SQL prefix (WHERE or AND)
 * @returns {{sqlClause: string, params: Array}} SQL clause and parameters
 */
const generateDateFilterClause = (startDate, endDate, dateColumn, prefix = 'WHERE') => {
  let sqlClause = '';
  const params = [];

  if (startDate && endDate) {
    sqlClause = `${prefix} ${dateColumn} BETWEEN ? AND ?`;
    params.push(startDate, endDate + ' 23:59:59');
  } else if (startDate) {
    sqlClause = `${prefix} ${dateColumn} >= ?`;
    params.push(startDate);
  } else if (endDate) {
    sqlClause = `${prefix} ${dateColumn} <= ?`;
    params.push(endDate + ' 23:59:59');
  }

  return { sqlClause, params };
};

/**
 * Get course page count from JSON content
 * @param {string} courseContent - JSON course content
 * @returns {number} Number of pages
 */
const getCoursePageCount = (courseContent) => {
  try {
    const content = JSON.parse(courseContent);
    return Array.isArray(content)
      ? content.length
      : (content.pages && Array.isArray(content.pages) ? content.pages.length : 0);
  } catch {
    return 0;
  }
};

/**
 * Build SQL query from components
 * @param {Object} options - Query options
 * @param {string[]} options.select - Columns to select
 * @param {string} options.from - Table name
 * @param {string[]} options.joins - JOIN clauses
 * @param {{sqlClause: string, params: Array}} options.where - WHERE clause
 * @param {string[]} options.groupBy - GROUP BY columns
 * @param {string[]} options.orderBy - ORDER BY columns
 * @param {number} options.limit - LIMIT value
 * @returns {{query: string, params: Array}} Complete query and parameters
 */
const buildStatsQuery = ({
  select = [],
  from,
  joins = [],
  where = { sqlClause: '', params: [] },
  groupBy = [],
  orderBy = [],
  limit = 0
}) => {
  const selectClause = select.length > 0 ? `SELECT ${select.join(', ')}` : 'SELECT *';
  const fromClause = `FROM ${from}`;
  const joinClauses = joins.join(' ');
  const whereClause = where.sqlClause;
  const groupByClause = groupBy.length > 0 ? `GROUP BY ${groupBy.join(', ')}` : '';
  const orderByClause = orderBy.length > 0 ? `ORDER BY ${orderBy.join(', ')}` : '';
  const limitClause = limit > 0 ? `LIMIT ${limit}` : '';

  const query = [
    selectClause,
    fromClause,
    joinClauses,
    whereClause,
    groupByClause,
    orderByClause,
    limitClause
  ].filter(Boolean).join('\n');

  return { query, params: where.params };
};

module.exports = {
  generateDateFilterClause,
  getCoursePageCount,
  buildStatsQuery
};
