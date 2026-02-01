const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const {
  getAllNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
  getCategories,
  getTags,
  getStats
} = require('../controllers/notesController');

// All routes require authentication
router.use(authenticateToken);

// Validation rules
const noteValidation = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Title must be between 1 and 255 characters'),
  body('content').optional().isString(),
  body('rich_content').optional().custom((value) => {
    // Accept string (HTML) or object (JSON)
    return typeof value === 'string' || typeof value === 'object' || value === null;
  }).withMessage('rich_content must be a string or object'),
  body('category').optional().isString().isLength({ max: 50 }),
  body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
  body('status').optional().isIn(['active', 'completed', 'on-hold']),
  body('color').optional().custom((value) => {
    if (!value) return true;
    // Accept hex color with or without #
    return /^#?[0-9A-Fa-f]{6}$/.test(value);
  }).withMessage('color must be a valid hex color code'),
  body('due_date').optional().custom((value) => {
    if (!value) return true;
    // Accept ISO8601 or datetime-local format
    return !isNaN(Date.parse(value));
  }).withMessage('due_date must be a valid date'),
  body('tags').optional().isArray(),
  body('is_pinned').optional().isBoolean()
];

router.get('/', getAllNotes);
router.get('/stats', getStats);
router.get('/categories', getCategories);
router.get('/tags', getTags);
router.get('/:id', getNoteById);
router.post('/', noteValidation, createNote);
router.put('/:id', noteValidation, updateNote);
router.delete('/:id', deleteNote);

module.exports = router;

