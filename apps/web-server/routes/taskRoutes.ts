import express from 'express';
import * as taskController from '../controllers/taskController.js';
import * as calendarController from '../controllers/calendarController.js';
import * as notionController from '../controllers/notionController.js';
import { adminOperation } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import { createTaskSchema, updateTaskSchema } from '@crystaltides/shared';

const router = express.Router();

// Shared by the whole staff
router.use(...adminOperation('panel.access'));

// --- Calendar & External Integrations (Specific paths first) ---

// Subscribe Link (GET /api/staff/tasks/calendar/subscribe)
router.get('/calendar/subscribe', calendarController.getCalendarSubscribeLink);

// GET /api/staff/tasks/calendar
router.get('/calendar', calendarController.getCalendarEvents);

// POST /api/staff/tasks/calendar/sync
router.post('/calendar/sync', calendarController.syncTaskToCalendar);

// Notion Integration
router.get('/notion', notionController.getTasks);
router.post('/notion/sync', notionController.syncTask);

// --- Standard CRUD (Generic paths last) ---

// GET /api/staff/tasks
router.get('/', taskController.getTasks);

// POST /api/staff/tasks
router.post('/', validate(createTaskSchema), taskController.createTask);

// PUT /api/staff/tasks/:id
router.put('/:id', validate(updateTaskSchema), taskController.updateTask);

// DELETE /api/staff/tasks/:id
router.delete('/:id', taskController.deleteTask);

export default router;
