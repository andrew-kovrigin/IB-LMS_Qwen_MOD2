/**
 * UserController - Handle user-related HTTP requests
 */

const UserService = require('../services/UserService');

class UserController {
  /**
   * Get all users grouped by role
   */
  static async getAll(req, res) {
    try {
      const groupedUsers = await UserService.getAllGroupedByRole(req.dbAsync);
      res.render('admin/users', {
        users: groupedUsers,
        user: req.session
      });
    } catch (err) {
      console.error('Error fetching users:', err);
      res.status(500).send('Error fetching users.');
    }
  }

  /**
   * Show create user form
   */
  static showCreateForm(req, res) {
    res.render('admin/create-user', { user: req.session });
  }

  /**
   * Create a new user
   */
  static async create(req, res) {
    try {
      const { email, full_name, password, role } = req.body;

      if (!email || !full_name || !password || !role) {
        return res.status(400).send('Все поля обязательны для заполнения');
      }

      await UserService.create(req.dbAsync, { email, full_name, password, role });
      res.redirect('/admin/users');
    } catch (err) {
      console.error('User creation error:', err);

      if (err.message.includes('UNIQUE constraint failed')) {
        return res.status(409).send('Пользователь с таким email уже существует');
      }

      res.status(500).send('Ошибка при создании пользователя.');
    }
  }

  /**
   * Show edit user form
   */
  static async showEditForm(req, res) {
    try {
      const editedUser = await UserService.getById(req.dbAsync, req.params.id);

      if (!editedUser) {
        return res.status(404).send('Пользователь не найден');
      }

      res.render('admin/edit-user', { editedUser, user: req.session });
    } catch (err) {
      console.error('Error fetching user for edit:', err);
      res.status(500).send('Ошибка при загрузке данных пользователя.');
    }
  }

  /**
   * Update user
   */
  static async update(req, res) {
    try {
      const userId = req.params.id;
      const { email, full_name, role, password } = req.body;

      await UserService.update(req.dbAsync, userId, { email, full_name, role, password });
      res.redirect('/admin/users');
    } catch (err) {
      console.error('User update error:', err);
      res.status(500).send('Ошибка при обновлении пользователя.');
    }
  }

  /**
   * Delete user
   */
  static async delete(req, res) {
    try {
      const currentUserId = req.session.userId;
      const targetUserId = req.params.id;

      if (currentUserId === targetUserId) {
        return res.status(400).send('Вы не можете удалить свою собственную учетную запись');
      }

      await UserService.delete(req.dbAsync, targetUserId);
      res.redirect('/admin/users');
    } catch (err) {
      console.error('User deletion error:', err);
      res.status(500).send('Ошибка при удалении пользователя.');
    }
  }

  /**
   * Set user as training sender
   */
  static async setTrainingSender(req, res) {
    try {
      await UserService.setTrainingSender(req.dbAsync, req.params.id);
      res.redirect('/admin/users');
    } catch (err) {
      console.error('Error setting training sender:', err);
      res.status(500).send('Ошибка при установке отправителя обучения.');
    }
  }
}

module.exports = UserController;
