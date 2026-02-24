/**
 * PageTemplateService - Business logic for page template operations
 */

class PageTemplateService {
  /**
   * Create page template
   * @param {Object} dbAsync - Async database client
   * @param {Object} templateData - Template data { name, html }
   * @returns {Promise<Object>} Created template
   */
  static async create(dbAsync, { name, html }) {
    const result = await dbAsync.run(
      'INSERT INTO page_templates (name, html) VALUES (?, ?)',
      [name, html]
    );

    return { id: result.lastID, name };
  }

  /**
   * Update page template
   * @param {Object} dbAsync - Async database client
   * @param {number} templateId - Template ID
   * @param {Object} templateData - Template data to update
   * @returns {Promise<Object>} Update result
   */
  static async update(dbAsync, templateId, { name, html }) {
    return await dbAsync.run(
      'UPDATE page_templates SET name = ?, html = ? WHERE id = ?',
      [name, html, templateId]
    );
  }

  /**
   * Delete page template
   * @param {Object} dbAsync - Async database client
   * @param {number} templateId - Template ID
   * @returns {Promise<Object>} Delete result
   */
  static async delete(dbAsync, templateId) {
    return await dbAsync.run('DELETE FROM page_templates WHERE id = ?', [templateId]);
  }

  /**
   * Get template by ID
   * @param {Object} dbAsync - Async database client
   * @param {number} templateId - Template ID
   * @returns {Promise<Object|null>} Template or null
   */
  static async getById(dbAsync, templateId) {
    return await dbAsync.get('SELECT * FROM page_templates WHERE id = ?', [templateId]);
  }

  /**
   * Get all templates
   * @param {Object} dbAsync - Async database client
   * @returns {Promise<Array>} List of templates
   */
  static async getAll(dbAsync) {
    return await dbAsync.all('SELECT * FROM page_templates ORDER BY id DESC');
  }
}

module.exports = PageTemplateService;
