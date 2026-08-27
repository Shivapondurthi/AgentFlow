const { Router } = require('express');
const { body, query } = require('express-validator');
const workflowController = require('../controllers/workflowController');
const { auth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createLimiter } = require('../middleware/rateLimit');

const router = Router();
router.use(auth); // All workflow routes require authentication

// Generation rate-limit: 20 per 10 minutes (LLM calls are expensive)
const generateLimiter = createLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  message: 'Too many generation requests. Please wait 10 minutes.',
});

router.get('/dashboard', workflowController.getDashboardStats);

router.post(
  '/generate',
  generateLimiter,
  [body('prompt').trim().notEmpty().withMessage('Prompt is required').isLength({ max: 2000 })],
  validate,
  workflowController.generate
);

router.get(
  '/',
  [
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be a non-negative integer'),
    query('status').optional().isIn(['draft', 'active', 'paused', 'archived']).withMessage('Invalid status'),
    query('tags').optional().isString(),
  ],
  validate,
  workflowController.list
);

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 255 }),
    body('description').optional().isString(),
    body('status').optional().isIn(['draft', 'active', 'paused', 'archived']),
    body('trigger_config').optional().isObject(),
    body('nodes').optional().isArray(),
    body('edges').optional().isArray(),
    body('tags').optional().isArray(),
  ],
  validate,
  workflowController.create
);

router.get('/:id', workflowController.getById);

router.put(
  '/:id',
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 255 }),
    body('description').optional().isString(),
    body('status').optional().isIn(['draft', 'active', 'paused', 'archived']),
    body('trigger_config').optional().isObject(),
    body('nodes').optional().isArray(),
    body('edges').optional().isArray(),
    body('tags').optional().isArray(),
  ],
  validate,
  workflowController.update
);

router.post('/:id/duplicate', workflowController.duplicate);

router.delete('/:id', workflowController.remove);

module.exports = router;
