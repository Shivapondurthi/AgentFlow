const { store, isSupabaseEnabled } = require('../config/db');
const { randomUUID } = require('crypto');

const TABLE = 'users';

const toPublic = (row) => {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return rest;
};

/**
 * User repository. Talks to Supabase (Postgres) when configured,
 * otherwise falls back to an in-memory array so local dev works.
 */
const userModel = {
  async create({ name, email, passwordHash, role = 'operator' }) {
    const normalizedEmail = email.toLowerCase().trim();
    if (isSupabaseEnabled()) {
      const { data, error } = await store.client
        .from(TABLE)
        .insert({ name, email: normalizedEmail, password_hash: passwordHash, role })
        .select()
        .single();
      if (error) {
        if (error.code === '23505') {
          const conflict = new Error('Email already registered');
          conflict.status = 409;
          throw conflict;
        }
        throw error;
      }
      return toPublic(data);
    }
    const table = store.getTable(TABLE);
    if (table.some((u) => u.email === normalizedEmail)) {
      const conflict = new Error('Email already registered');
      conflict.status = 409;
      throw conflict;
    }
    const user = {
      id: randomUUID(),
      name,
      email: normalizedEmail,
      password_hash: passwordHash,
      role,
      last_login: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    table.push(user);
    return toPublic(user);
  },

  /**
   * Returns the raw row including password_hash for credential checks.
   */
  async findRawByEmail(email) {
    const normalizedEmail = email.toLowerCase().trim();
    if (isSupabaseEnabled()) {
      const { data, error } = await store.client
        .from(TABLE)
        .select('*')
        .eq('email', normalizedEmail)
        .maybeSingle();
      if (error) throw error;
      return data;
    }
    return store.getTable(TABLE).find((u) => u.email === normalizedEmail) || null;
  },

  async findById(id) {
    if (isSupabaseEnabled()) {
      const { data, error } = await store.client.from(TABLE).select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return toPublic(data);
    }
    return toPublic(store.getTable(TABLE).find((u) => u.id === id)) || null;
  },

  async updateLastLogin(id) {
    const now = new Date().toISOString();
    if (isSupabaseEnabled()) {
      const { error } = await store.client.from(TABLE).update({ last_login: now }).eq('id', id);
      if (error) throw error;
      return;
    }
    const user = store.getTable(TABLE).find((u) => u.id === id);
    if (user) user.last_login = now;
  },
};

module.exports = userModel;
