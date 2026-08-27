const workflowService = require('../services/workflowService');
const aiService = require('../services/aiService');
const { asyncHandler } = require('../utils/asyncHandler');

// GET /api/workflows/dashboard
const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await workflowService.getDashboardStats(req.user.id);
  res.json({ success: true, data: stats });
});

// GET /api/workflows
const list = asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 50;
  const offset = parseInt(req.query.offset, 10) || 0;
  const status = req.query.status;
  const search = req.query.search;
  const tags = req.query.tags ? req.query.tags.split(',') : undefined;

  const result = await workflowService.list(req.user.id, { limit, offset, status, search, tags });
  res.json({ success: true, data: result });
});

// GET /api/workflows/:id
const getById = asyncHandler(async (req, res) => {
  const workflow = await workflowService.getById(req.params.id, req.user.id);
  res.json({ success: true, data: workflow });
});

// POST /api/workflows
const create = asyncHandler(async (req, res) => {
  const workflow = await workflowService.create(req.user.id, req.body);
  res.status(201).json({ success: true, data: workflow });
});

// PUT /api/workflows/:id
const update = asyncHandler(async (req, res) => {
  const workflow = await workflowService.update(req.params.id, req.user.id, req.body);
  res.json({ success: true, data: workflow });
});

// POST /api/workflows/:id/duplicate
const duplicate = asyncHandler(async (req, res) => {
  const workflow = await workflowService.duplicate(req.params.id, req.user.id);
  res.status(201).json({ success: true, data: workflow });
});

// DELETE /api/workflows/:id
const remove = asyncHandler(async (req, res) => {
  await workflowService.delete(req.params.id, req.user.id);
  res.json({ success: true, data: null });
});

// POST /api/workflows/generate
const generate = asyncHandler(async (req, res) => {
  const { prompt } = req.body;
  const result = await aiService.generate(prompt);
  res.json({ success: true, data: result });
});

module.exports = {
  getDashboardStats,
  list,
  getById,
  create,
  update,
  duplicate,
  remove,
  generate,
};
