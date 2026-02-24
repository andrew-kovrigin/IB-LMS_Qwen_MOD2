/**
 * PageTemplateController - Handle page template HTTP requests
 */

const PageTemplateService = require('../services/PageTemplateService');

class PageTemplateController {
  /**
   * Get all templates
   */
  static async getAll(req, res) {
    try {
      const templates = await PageTemplateService.getAll(req.dbAsync);
      res.render('admin/page-templates', {
        templates,
        user: req.session
      });
    } catch (err) {
      console.error('Error fetching page templates:', err);
      res.status(500).send('Error fetching page templates.');
    }
  }

  /**
   * Create page template
   */
  static async create(req, res) {
    try {
      const { name, html } = req.body;

      await PageTemplateService.create(req.dbAsync, { name, html });
      res.redirect('/admin/page-templates');
    } catch (err) {
      console.error('Page template creation error:', err);
      res.status(500).send('Error creating page template.');
    }
  }

  /**
   * Show edit template form
   */
  static async showEditForm(req, res) {
    try {
      const template = await PageTemplateService.getById(req.dbAsync, req.params.id);

      if (!template) {
        return res.status(404).send('Template not found');
      }

      res.render('admin/edit-page-template', { template, user: req.session });
    } catch (err) {
      console.error('Error fetching page template:', err);
      res.status(500).send('Error fetching page template.');
    }
  }

  /**
   * Update page template
   */
  static async update(req, res) {
    try {
      const { name, html } = req.body;

      await PageTemplateService.update(req.dbAsync, req.params.id, { name, html });
      res.redirect('/admin/page-templates');
    } catch (err) {
      console.error('Page template update error:', err);
      res.status(500).send('Error updating page template.');
    }
  }

  /**
   * Delete page template
   */
  static async delete(req, res) {
    try {
      await PageTemplateService.delete(req.dbAsync, req.params.id);
      res.redirect('/admin/page-templates');
    } catch (err) {
      console.error('Page template deletion error:', err);
      res.status(500).send('Error deleting page template.');
    }
  }
}

module.exports = PageTemplateController;
