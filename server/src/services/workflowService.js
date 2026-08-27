const workflowModel = require('../models/workflowModel');
const { notFound } = require('../utils/httpError');

const workflowService = {
  async list(ownerId, options) {
    return await workflowModel.findMany(ownerId, options);
  },

  async getById(id, ownerId) {
    const workflow = await workflowModel.findById(id, ownerId);
    if (!workflow) {
      throw notFound('Workflow not found');
    }
    return workflow;
  },

  async create(ownerId, data) {
    return await workflowModel.create(ownerId, data);
  },

  async update(id, ownerId, data) {
    const existing = await this.getById(id, ownerId);
    
    // Spec requires incrementing version on update.
    const updates = {
      ...data,
      version: existing.version + 1,
    };
    
    const updated = await workflowModel.update(id, ownerId, updates);
    if (!updated) {
      throw notFound('Workflow not found');
    }
    return updated;
  },

  async duplicate(id, ownerId) {
    const existing = await this.getById(id, ownerId);
    
    // Deep copy nodes and edges to avoid mutation by reference in memory mode
    const nodes = JSON.parse(JSON.stringify(existing.nodes || []));
    const edges = JSON.parse(JSON.stringify(existing.edges || []));
    const trigger_config = JSON.parse(JSON.stringify(existing.trigger_config || {}));
    const tags = JSON.parse(JSON.stringify(existing.tags || []));

    const newWorkflow = await workflowModel.create(ownerId, {
      name: `Copy of ${existing.name}`,
      description: existing.description,
      status: 'draft',
      trigger_config,
      nodes,
      edges,
      tags,
    });
    return newWorkflow;
  },

  async delete(id, ownerId) {
    // getById throws notFound if it doesn't exist
    await this.getById(id, ownerId);
    await workflowModel.delete(id, ownerId);
  },

  async getDashboardStats(ownerId) {
    return await workflowModel.getDashboardStats(ownerId);
  }
};

module.exports = workflowService;
