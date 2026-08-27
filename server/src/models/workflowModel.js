const { store, isSupabaseEnabled } = require('../config/db');
const { randomUUID } = require('crypto');
const { notFound } = require('../utils/httpError');

const TABLE = 'workflows';

/**
 * Workflow repository. Talks to Supabase (Postgres) when configured,
 * otherwise falls back to an in-memory array so local dev works.
 * ALL queries must be scoped by owner_id.
 */
const workflowModel = {
  async findMany(ownerId, { limit = 50, offset = 0, status, search, tags } = {}) {
    if (isSupabaseEnabled()) {
      let query = store.client
        .from(TABLE)
        .select('*', { count: 'exact' })
        .eq('owner_id', ownerId)
        .order('updated_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) query = query.eq('status', status);
      if (search) query = query.ilike('name', `%${search}%`);
      if (tags && tags.length > 0) query = query.contains('tags', tags);

      const { data, count, error } = await query;
      if (error) throw error;
      return { data, total: count || 0 };
    }

    // In-memory fallback
    const table = store.getTable(TABLE);
    let filtered = table.filter((w) => w.owner_id === ownerId);

    if (status) {
      filtered = filtered.filter((w) => w.status === status);
    }
    if (search) {
      const s = search.toLowerCase();
      filtered = filtered.filter((w) => w.name.toLowerCase().includes(s));
    }
    if (tags && tags.length > 0) {
      filtered = filtered.filter((w) => tags.every((t) => w.tags.includes(t)));
    }

    filtered.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

    const total = filtered.length;
    const data = filtered.slice(offset, offset + limit);
    return { data, total };
  },

  async findById(id, ownerId) {
    if (isSupabaseEnabled()) {
      const { data, error } = await store.client
        .from(TABLE)
        .select('*')
        .eq('id', id)
        .eq('owner_id', ownerId)
        .maybeSingle();
      if (error) throw error;
      return data;
    }

    return store.getTable(TABLE).find((w) => w.id === id && w.owner_id === ownerId) || null;
  },

  async create(ownerId, { name, description = '', status = 'draft', trigger_config = {}, nodes = [], edges = [], tags = [] }) {
    if (isSupabaseEnabled()) {
      const { data, error } = await store.client
        .from(TABLE)
        .insert({
          owner_id: ownerId,
          name,
          description,
          status,
          trigger_config,
          nodes,
          edges,
          tags,
          version: 1,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const workflow = {
      id: randomUUID(),
      owner_id: ownerId,
      name,
      description,
      status,
      trigger_config,
      nodes,
      edges,
      version: 1,
      tags,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.getTable(TABLE).push(workflow);
    return workflow;
  },

  async update(id, ownerId, updates) {
    const now = new Date().toISOString();
    if (isSupabaseEnabled()) {
      // Postgres trigger handles updated_at
      const { data, error } = await store.client
        .from(TABLE)
        .update(updates)
        .eq('id', id)
        .eq('owner_id', ownerId)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const table = store.getTable(TABLE);
    const index = table.findIndex((w) => w.id === id && w.owner_id === ownerId);
    if (index === -1) return null;

    table[index] = { ...table[index], ...updates, updated_at: now };
    return table[index];
  },

  async delete(id, ownerId) {
    if (isSupabaseEnabled()) {
      const { error } = await store.client
        .from(TABLE)
        .delete()
        .eq('id', id)
        .eq('owner_id', ownerId);
      if (error) throw error;
      return;
    }

    const table = store.getTable(TABLE);
    const index = table.findIndex((w) => w.id === id && w.owner_id === ownerId);
    if (index !== -1) {
      table.splice(index, 1);
    }
  },

  async getDashboardStats(ownerId) {
    if (isSupabaseEnabled()) {
      // 1. Total workflows
      const { count: totalWorkflows, error: e1 } = await store.client
        .from(TABLE)
        .select('*', { head: true, count: 'exact' })
        .eq('owner_id', ownerId);
      if (e1) throw e1;

      // 2. Active workflows
      const { count: activeWorkflows, error: e2 } = await store.client
        .from(TABLE)
        .select('*', { head: true, count: 'exact' })
        .eq('owner_id', ownerId)
        .eq('status', 'active');
      if (e2) throw e2;

      return { totalWorkflows: totalWorkflows || 0, activeWorkflows: activeWorkflows || 0 };
    }

    const table = store.getTable(TABLE);
    const ownerWorkflows = table.filter((w) => w.owner_id === ownerId);
    const active = ownerWorkflows.filter((w) => w.status === 'active');

    return {
      totalWorkflows: ownerWorkflows.length,
      activeWorkflows: active.length,
    };
  }
};

module.exports = workflowModel;
