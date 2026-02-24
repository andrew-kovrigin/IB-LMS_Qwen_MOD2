/**
 * Admin routes
 * Refactored to use controllers and services
 */

const express = require('express');
const router = express.Router();

// Controllers
const CourseController = require('../controllers/CourseController');
const UserController = require('../controllers/UserController');
const EmailTemplateController = require('../controllers/EmailTemplateController');
const PageTemplateController = require('../controllers/PageTemplateController');
const ImportController = require('../controllers/ImportController');

// ==================== Dashboard ====================
router.get('/', CourseController.dashboard);

// ==================== Course Import/Export ====================
router.get('/export/courses', CourseController.export);
router.post('/import/courses', CourseController.import);
router.post('/import/users', ImportController.importUsers);

// ==================== Course Management ====================
router.get('/courses/create', CourseController.showCreateForm);
router.post('/courses', CourseController.create);
router.get('/courses/edit/:id', CourseController.showEditForm);
router.post('/courses/edit/:id', CourseController.update);
router.post('/courses/:id/quiz/create', CourseController.createQuiz);
router.post('/courses/delete/:id', CourseController.delete);
router.get('/courses/:id/report', CourseController.getReport);

// ==================== User Management ====================
router.get('/users', UserController.getAll);
router.post('/users/create', UserController.create);
router.get('/users/edit/:id', UserController.showEditForm);
router.post('/users/edit/:id', UserController.update);
router.post('/users/set-training-sender/:id', UserController.setTrainingSender);
router.post('/users/delete/:id', UserController.delete);

// ==================== Email Template Management ====================
router.get('/email-templates', EmailTemplateController.getAll);
router.get('/email-templates/create', EmailTemplateController.showCreateForm);
router.post('/email-templates/create', EmailTemplateController.create);
router.get('/email-templates/edit/:id', EmailTemplateController.showEditForm);
router.post('/email-templates/edit/:id', EmailTemplateController.update);
router.post('/email-templates/delete/:id', EmailTemplateController.delete);

// ==================== Page Template Management ====================
router.get('/page-templates', PageTemplateController.getAll);
router.post('/page-templates/create', PageTemplateController.create);
router.get('/page-templates/edit/:id', PageTemplateController.showEditForm);
router.post('/page-templates/edit/:id', PageTemplateController.update);
router.post('/page-templates/delete/:id', PageTemplateController.delete);

module.exports = router;
