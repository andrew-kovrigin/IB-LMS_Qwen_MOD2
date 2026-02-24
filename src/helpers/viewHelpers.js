/**
 * View Helpers for EJS templates
 * Common formatting and utility functions to reduce logic in views
 */

/**
 * Truncate string to specified length
 * @param {string} str - String to truncate
 * @param {number} len - Maximum length
 * @returns {string} Truncated string
 */
function truncate(str, len = 25) {
  if (!str) {return '';}
  return str.length > len ? str.substring(0, len) + '...' : str;
}

/**
 * Format percentage value
 * @param {number|null} value - Percentage value
 * @returns {string} Formatted percentage
 */
function formatPercent(value) {
  if (value === null || value === undefined || isNaN(value)) {return 'N/A';}
  return `${Math.round(value)}%`;
}

/**
 * Safe get nested property
 * @param {Object} obj - Object to query
 * @param {string} path - Dot-separated path
 * @param {*} defaultValue - Default value if not found
 * @returns {*} Value or default
 */
function safeGet(obj, path, defaultValue = 'N/A') {
  if (!obj) {return defaultValue;}
  const value = path.split('.').reduce((current, key) => current?.[key], obj);
  return value !== undefined && value !== null ? value : defaultValue;
}

/**
 * Calculate average from array
 * @param {Array} arr - Array of numbers
 * @returns {number} Average value
 */
function average(arr) {
  if (!arr || arr.length === 0) {return 0;}
  const sum = arr.reduce((acc, val) => acc + val, 0);
  return sum / arr.length;
}

/**
 * Get progress bar color class
 * @param {number} percent - Percentage value
 * @returns {string} Color class name
 */
function getProgressColor(percent) {
  if (percent >= 75) {return 'safe';}
  if (percent >= 50) {return 'warning';}
  return 'danger';
}

/**
 * Get text color class for percentage
 * @param {number} percent - Percentage value
 * @returns {string} Text color class
 */
function getPercentTextColor(percent) {
  if (percent >= 75) {return 'text-security-safe';}
  if (percent >= 50) {return 'text-security-warning';}
  return 'text-security-danger';
}

/**
 * Get role badge class
 * @param {string} role - User role
 * @returns {string} Badge class
 */
function getRoleBadgeClass(role) {
  const map = {
    admin: 'info',
    manager: 'warning',
    student: 'safe'
  };
  return map[role] || 'info';
}

/**
 * Get status badge class
 * @param {string} status - Status value
 * @returns {string} Badge class
 */
function getStatusBadgeClass(status) {
  const map = {
    completed: 'safe',
    in_progress: 'info',
    not_started: 'warning',
    sent: 'safe',
    scheduled: 'warning',
    draft: 'info',
    active: 'safe',
    inactive: 'warning'
  };
  return map[status] || 'info';
}

/**
 * Format date to locale string
 * @param {Date|string} date - Date to format
 * @param {string} locale - Locale string
 * @returns {string} Formatted date
 */
function formatDate(date, locale = 'ru-RU') {
  if (!date) {return 'N/A';}
  try {
    return new Date(date).toLocaleDateString(locale);
  } catch {
    return 'N/A';
  }
}

/**
 * Check if value is empty
 * @param {*} value - Value to check
 * @returns {boolean} True if empty
 */
function isEmpty(value) {
  return value === null || value === undefined || value === '' ||
         (Array.isArray(value) && value.length === 0) ||
         (typeof value === 'object' && Object.keys(value).length === 0);
}

/**
 * Get initials from name
 * @param {string} name - Full name
 * @returns {string} Initials
 */
function getInitials(name) {
  if (!name) {return '?';}
  const parts = name.trim().split(' ');
  if (parts.length === 1) {return parts[0].charAt(0).toUpperCase();}
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

module.exports = {
  truncate,
  formatPercent,
  safeGet,
  average,
  getProgressColor,
  getPercentTextColor,
  getRoleBadgeClass,
  getStatusBadgeClass,
  formatDate,
  isEmpty,
  getInitials
};
