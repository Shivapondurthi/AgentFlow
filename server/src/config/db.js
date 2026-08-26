const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

let supabase = null;

if (env.supabase.url && env.supabase.serviceRoleKey) {
  supabase = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Data layer status. When Supabase is not configured the server falls back
 * to an in-memory store so local development still works.
 */
const memoryStore = () => {
  const tables = new Map();
  return {
    mode: 'memory',
    getTable(name) {
      if (!tables.has(name)) tables.set(name, []);
      return tables.get(name);
    },
  };
};

const store = supabase ? { mode: 'supabase', client: supabase } : memoryStore();

const isSupabaseEnabled = () => store.mode === 'supabase';

module.exports = { store, supabase, isSupabaseEnabled };
