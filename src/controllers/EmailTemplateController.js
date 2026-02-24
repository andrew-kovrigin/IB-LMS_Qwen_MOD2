/**
 * EmailTemplateController - Handle email template HTTP requests
 */

const EmailTemplateService = require('../services/EmailTemplateService');

class EmailTemplateController {
  /**
   * Get all templates
   */
  static async getAll(req, res) {
    try {
      const templates = await EmailTemplateService.getAll(req.dbAsync);
      res.render('admin/email-templates', {
        templates,
        user: req.session
      });
    } catch (err) {
      console.error('Error fetching email templates:', err);
      res.status(500).send('Error fetching email templates.');
    }
  }

  /**
   * Show create template form
   */
  static showCreateForm(req, res) {
    res.render('admin/create-email-template', { user: req.session });
  }

  /**
   * Create email template
   */
  static async create(req, res) {
    try {
      const { name, subject, body_html, sender_domain, sender_email, sender_name } = req.body;

      await EmailTemplateService.create(req.dbAsync, {
        name,
        subject,
        body_html,
        sender_domain,
        sender_email,
        sender_name
      });

      res.redirect('/admin/email-templates');
    } catch (err) {
      console.error('Email template creation error:', err);
      res.status(500).send('Error creating email template.');
    }
  }

  /**
   * Show edit template form
   */
  static async showEditForm(req, res) {
    try {
      const template = await EmailTemplateService.getById(req.dbAsync, req.params.id);

      if (!template) {
        return res.status(404).send('Template not found');
      }

      res.render('admin/edit-email-template', { template, user: req.session });
    } catch (err) {
      console.error('Error fetching email template:', err);
      res.status(500).send('Error fetching email template.');
    }
  }

  /**
   * Update email template
   */
  static async update(req, res) {
    try {
      const { name, subject, body_html, sender_domain, sender_email, sender_name } = req.body;

      await EmailTemplateService.update(req.dbAsync, req.params.id, {
        name,
        subject,
        body_html,
        sender_domain,
        sender_email,
        sender_name
      });

      res.redirect('/admin/email-templates');
    } catch (err) {
      console.error('Email template update error:', err);
      res.status(500).send('Error updating email template.');
    }
  }

  /**
   * Delete email template
   */
  static async delete(req, res) {
    try {
      await EmailTemplateService.delete(req.dbAsync, req.params.id);
      res.redirect('/admin/email-templates');
    } catch (err) {
      console.error('Email template deletion error:', err);
      res.status(500).send('Error deleting email template.');
    }
  }
}

module.exports = EmailTemplateController;
