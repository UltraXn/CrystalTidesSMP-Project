import express from 'express';
import * as noteController from '../controllers/noteController.js';
import { adminOperation } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateResource.js';
import { createNoteSchema } from '@crystaltides/shared';

const router = express.Router();

// Shared by the whole staff
router.use(...adminOperation('panel.access'));

// GET /api/staff/notes
router.get('/', noteController.getNotes);

// POST /api/staff/notes
router.post('/', validate(createNoteSchema), noteController.createNote);

// DELETE /api/staff/notes/:id
router.delete('/:id', noteController.deleteNote);

export default router;
