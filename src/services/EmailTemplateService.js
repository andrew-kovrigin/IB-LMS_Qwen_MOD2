/**
 * EmailTemplateService - Business logic for email template operations
 */

class EmailTemplateService {
  /**
   * Create email template
   * @param {Object} dbAsync - Async database client
   * @param {Object} templateData - Template data
   * @returns {Promise<Object>} Created template
   */
  static async create(dbAsync, { name, subject, body_html, sender_domain, sender_email, sender_name }) {
    const result = await dbAsync.run(
      'INSERT INTO email_templates (name, subject, body_html, sender_domain, sender_email, sender_name) VALUES (?, ?, ?, ?, ?, ?)',
      [name, subject, body_html, sender_domain, sender_email, sender_name]
    );

    return { id: result.lastID, name, subject };
  }

  /**
   * Update email template
   * @param {Object} dbAsync - Async database client
   * @param {number} templateId - Template ID
   * @param {Object} templateData - Template data to update
   * @returns {Promise<Object>} Update result
   */
  static async update(dbAsync, templateId, { name, subject, body_html, sender_domain, sender_email, sender_name }) {
    return await dbAsync.run(
      'UPDATE email_templates SET name = ?, subject = ?, body_html = ?, sender_domain = ?, sender_email = ?, sender_name = ? WHERE id = ?',
      [name, subject, body_html, sender_domain, sender_email, sender_name, templateId]
    );
  }

  /**
   * Delete email template
   * @param {Object} dbAsync - Async database client
   * @param {number} templateId - Template ID
   * @returns {Promise<Object>} Delete result
   */
  static async delete(dbAsync, templateId) {
    return await dbAsync.run('DELETE FROM email_templates WHERE id = ?', [templateId]);
  }

  /**
   * Get template by ID
   * @param {Object} dbAsync - Async database client
   * @param {number} templateId - Template ID
   * @returns {Promise<Object|null>} Template or null
   */
  static async getById(dbAsync, templateId) {
    return await dbAsync.get('SELECT * FROM email_templates WHERE id = ?', [templateId]);
  }

  /**
   * Get all templates
   * @param {Object} dbAsync - Async database client
   * @returns {Promise<Array>} List of templates
   */
  static async getAll(dbAsync) {
    return await dbAsync.all('SELECT * FROM email_templates ORDER BY id DESC');
  }
}

module.exports = EmailTemplateService;
